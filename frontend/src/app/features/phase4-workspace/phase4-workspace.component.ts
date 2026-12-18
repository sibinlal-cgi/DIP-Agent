import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import {
  DeveloperActivity,
  DeveloperRead,
  RecommendationFeedback,
  RecommendationRead,
} from '../../core/models/developer.model';
import { AuthService } from '../../core/services/auth.service';
import { DeveloperService } from '../../core/services/developer.service';

@Component({
  selector: 'app-phase4-workspace',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Domain Learning Adviser</h1>
    <p class="phase-intro">
      Personalized learning recommendations based on what you've actually worked on — your real Jira/Confluence
      account activity is traced through the systems it touched, matched against a curated skill map, with real
      content linked in, never invented.
    </p>

    <section class="card">
      @if (!currentDeveloperId()) {
        <div class="identity-picker">
          <label class="field">
            <span>Who are you?</span>
            <select [ngModel]="selectedExisting()" (ngModelChange)="selectedExisting.set($event)">
              <option [ngValue]="null">— pick or add below —</option>
              @for (d of developers(); track d.id) {
                <option [ngValue]="d.id">{{ d.display_name }}{{ d.email ? ' (' + d.email + ')' : '' }}</option>
              }
            </select>
          </label>
          <button type="button" class="primary" [disabled]="!selectedExisting()" (click)="pickExisting()">
            Continue
          </button>

          <div class="or">or</div>

          <label class="field">
            <span>Name</span>
            <input
              type="text"
              [ngModel]="newName()"
              (ngModelChange)="newName.set($event)"
              placeholder="e.g. Supriya"
            />
          </label>
          <label class="field">
            <span>Email (your real Jira/Confluence account — enables real work history)</span>
            <input
              type="email"
              [ngModel]="newEmail()"
              (ngModelChange)="newEmail.set($event)"
              placeholder="e.g. chorghe.supu1@gmail.com"
            />
          </label>
          <button type="button" class="primary" [disabled]="!newName().trim()" (click)="createNew()">
            Continue
          </button>
        </div>
      } @else {
        <div class="identity-bar">
          <span>
            Signed in as <strong>{{ currentUser()?.displayName }}</strong>
            @if (currentUser()?.email) {
              <span class="muted"> ({{ currentUser()?.email }})</span>
            }
          </span>
          <button type="button" (click)="switchIdentity()">Switch</button>
        </div>

        @if (!currentUser()?.email) {
          <p class="hint">
            No email on file for this identity, so recommendations are based only on stories pushed through
            this app — switch and re-enter with an email to pull in your real Jira/Confluence history.
          </p>
        }

        @if (activityLoaded() && (activity()?.jira_issues?.length || activity()?.confluence_pages?.length)) {
          <div class="activity">
            <h3>Your real work (found via Jira/Confluence search)</h3>
            @if (activity()?.jira_issues?.length) {
              <p class="section-label">Jira issues assigned to or reported by you</p>
              <ul class="activity-list">
                @for (i of activity()!.jira_issues; track i.key) {
                  <li>
                    <a [href]="i.url" target="_blank" rel="noopener">{{ i.key }}</a> — {{ i.summary }}
                    @if (i.components.length) {
                      <span class="muted"> · {{ i.components.join(', ') }}</span>
                    }
                  </li>
                }
              </ul>
            }
            @if (activity()?.confluence_pages?.length) {
              <p class="section-label">Confluence pages you created</p>
              <ul class="activity-list">
                @for (p of activity()!.confluence_pages; track p.confluence_page_id) {
                  <li>
                    @if (p.url) {
                      <a [href]="p.url" target="_blank" rel="noopener">{{ p.title }}</a>
                    } @else {
                      {{ p.title }}
                    }
                  </li>
                }
              </ul>
            }
          </div>
        } @else if (activityLoaded() && currentUser()?.email) {
          <p class="muted">No real Jira issues or Confluence pages found for this email yet.</p>
        }

        <button type="button" class="primary" [disabled]="generating()" (click)="generate()">
          {{ generating() ? 'Generating…' : 'Generate recommendations' }}
        </button>

        @if (error()) {
          <p class="error">{{ error() }}</p>
        }

        @if (recommendations().length) {
          <ul class="recs">
            @for (r of recommendations(); track r.id) {
              <li>
                <span class="badge">{{ r.skill }}</span>
                <a [href]="r.resource_url" target="_blank" rel="noopener">{{ r.resource_title }}</a>
                <p class="explanation">{{ r.explanation }}</p>
                <div class="feedback-row">
                  <button type="button" [class.active]="r.feedback === 'up'" (click)="submitFeedback(r, 'up')">
                    Helpful
                  </button>
                  <button type="button" [class.active]="r.feedback === 'down'" (click)="submitFeedback(r, 'down')">
                    Not helpful
                  </button>
                </div>
              </li>
            }
          </ul>
        } @else if (loadedOnce()) {
          <p class="muted">No recommendations yet — click Generate.</p>
        }
      }
    </section>
  `,
  styles: `
    h1 { margin: 0 0 0.5rem; font-size: 1.4rem; color: var(--dip-text, #0f172a); }
    .phase-intro { margin: 0 0 1.25rem; max-width: 62ch; color: var(--dip-muted, #64748b); line-height: 1.5; }
    .card {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      background: var(--dip-surface, #ffffff);
      border: 1px solid var(--dip-border, #e2e8f0);
      border-radius: 10px;
      padding: 1.5rem;
    }
    .identity-picker { display: flex; flex-direction: column; gap: 0.6rem; max-width: 26rem; }
    .field { display: flex; flex-direction: column; gap: 0.3rem; }
    .field span { font-size: 0.85rem; color: var(--dip-muted, #64748b); }
    input, select { padding: 0.5rem; font: inherit; }
    .or { text-align: center; font-size: 0.8rem; color: var(--dip-muted, #64748b); }
    .primary { font-weight: 600; padding: 0.5rem 1rem; align-self: flex-start; }
    .identity-bar { display: flex; align-items: center; justify-content: space-between; font-size: 0.9rem; }
    .hint { font-size: 0.85rem; color: var(--dip-muted, #64748b); margin: 0; }
    .error { color: var(--dip-error, #b91c1c); margin: 0; }
    .muted { color: var(--dip-muted, #64748b); margin: 0; }
    .activity { border: 1px solid var(--dip-border, #e2e8f0); border-radius: 8px; padding: 0.9rem 1.1rem; display: flex; flex-direction: column; gap: 0.5rem; }
    .activity h3 { margin: 0; font-size: 0.95rem; }
    .section-label { margin: 0.4rem 0 0; font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--dip-muted, #64748b); }
    .activity-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.88rem; }
    .recs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.9rem; }
    .recs li { border-bottom: 1px solid var(--dip-border, #f1f5f9); padding-bottom: 0.9rem; }
    .badge {
      display: inline-block; font-size: 0.7rem; font-weight: 600; text-transform: uppercase;
      padding: 0.15rem 0.5rem; border-radius: 4px; background: var(--dip-badge-bg, #eef2ff);
      color: var(--dip-accent, #4f46e5); margin-right: 0.5rem;
    }
    .explanation { margin: 0.4rem 0; color: var(--dip-muted, #64748b); font-size: 0.9rem; }
    .feedback-row { display: flex; gap: 0.5rem; }
    .feedback-row button { font-size: 0.8rem; padding: 0.25rem 0.6rem; }
    .feedback-row button.active { background: var(--dip-accent, #4f46e5); color: #fff; border-color: var(--dip-accent, #4f46e5); }
  `,
})
export class Phase4WorkspaceComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly developerService = inject(DeveloperService);

  readonly currentUser = this.authService.currentUser;
  readonly currentDeveloperId = computed(() => this.currentUser()?.id ?? null);

  readonly developers = signal<DeveloperRead[]>([]);
  readonly selectedExisting = signal<string | null>(null);
  readonly newName = signal('');
  readonly newEmail = signal('');

  readonly activity = signal<DeveloperActivity | null>(null);
  readonly activityLoaded = signal(false);

  readonly recommendations = signal<RecommendationRead[]>([]);
  readonly generating = signal(false);
  readonly loadedOnce = signal(false);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.developerService.list().subscribe((devs) => this.developers.set(devs));
    if (this.currentDeveloperId()) {
      this.loadExisting();
    }
  }

  pickExisting(): void {
    const id = this.selectedExisting();
    const dev = this.developers().find((d) => d.id === id);
    if (dev) {
      this.authService.setCurrentUser({ id: dev.id, displayName: dev.display_name, email: dev.email });
      this.loadExisting();
    }
  }

  createNew(): void {
    const name = this.newName().trim();
    if (!name) {
      return;
    }
    this.developerService.createOrGet(name, this.newEmail().trim()).subscribe((dev) => {
      this.authService.setCurrentUser({ id: dev.id, displayName: dev.display_name, email: dev.email });
      this.newName.set('');
      this.newEmail.set('');
      this.loadExisting();
    });
  }

  switchIdentity(): void {
    this.authService.logout();
    this.recommendations.set([]);
    this.activity.set(null);
    this.activityLoaded.set(false);
    this.loadedOnce.set(false);
  }

  generate(): void {
    const id = this.currentDeveloperId();
    if (!id) {
      return;
    }
    this.generating.set(true);
    this.error.set(null);
    this.developerService.generateRecommendations(id).subscribe({
      next: (recs) => {
        this.generating.set(false);
        this.loadedOnce.set(true);
        this.recommendations.update((current) => [...recs, ...current]);
      },
      error: (err: { error?: { detail?: string } }) => {
        this.generating.set(false);
        this.error.set(err?.error?.detail ?? 'Failed to generate recommendations.');
      },
    });
  }

  submitFeedback(rec: RecommendationRead, value: RecommendationFeedback): void {
    this.developerService.submitFeedback(rec.id, value).subscribe({
      next: (updated) => {
        this.recommendations.update((current) => current.map((r) => (r.id === updated.id ? updated : r)));
      },
      error: () => {},
    });
  }

  private loadExisting(): void {
    const id = this.currentDeveloperId();
    if (!id) {
      return;
    }
    this.developerService.getRecommendations(id).subscribe({
      next: (recs) => {
        this.recommendations.set(recs);
        this.loadedOnce.set(true);
      },
      error: () => {},
    });
    this.developerService.getActivity(id).subscribe({
      next: (activity) => {
        this.activity.set(activity);
        this.activityLoaded.set(true);
      },
      error: () => {
        this.activityLoaded.set(true);
      },
    });
  }
}
