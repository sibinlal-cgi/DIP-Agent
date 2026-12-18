import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';

import { JiraPushMode, JiraPushResponse } from '../../core/models/jira.model';
import { JiraService } from '../../core/services/jira.service';

@Component({
  selector: 'app-push-to-jira',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!pendingMode() && !results()) {
      <div class="mode-choice">
        <button type="button" class="primary" (click)="pendingMode.set('separate')">Push as separate issues</button>
        <button type="button" class="primary" (click)="pendingMode.set('single')">Push as single issue</button>
      </div>
    }
    @if (pendingMode(); as mode) {
      <div class="confirm">
        <p>
          @if (mode === 'separate') {
            Push all {{ storyCount() }} user stories to Jira as separate issues?
          } @else {
            Push all {{ storyCount() }} user stories to Jira as a single combined issue?
          }
        </p>
        <div class="confirm-actions">
          <button type="button" (click)="pendingMode.set(null)">Cancel</button>
          <button type="button" class="primary" [disabled]="loading()" (click)="doPush(mode)">
            {{ loading() ? 'Pushing…' : 'Confirm' }}
          </button>
        </div>
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      </div>
    }
    @if (results(); as rs) {
      @if (lastMode() === 'single') {
        <p class="result">
          {{ rs[0].already_existed ? 'Already pushed as a single issue:' : 'Pushed as a single issue:' }}
          <a [href]="rs[0].issue_url" target="_blank" rel="noopener">{{ rs[0].issue_key }}</a>
        </p>
      } @else {
        <ul class="results">
          @for (r of rs; track r.story_id) {
            <li>
              <strong>{{ r.story_id }}</strong>:
              {{ r.already_existed ? 'already pushed' : 'pushed' }} —
              <a [href]="r.issue_url" target="_blank" rel="noopener">{{ r.issue_key }}</a>
            </li>
          }
        </ul>
      }
      <button type="button" (click)="reset()">Push again</button>
    }
  `,
  styles: `
    .mode-choice { display: flex; gap: 0.5rem; }
    .confirm { display: flex; flex-direction: column; gap: 0.5rem; align-items: flex-start; }
    .confirm-actions { display: flex; gap: 0.5rem; }
    .primary { font-weight: 600; }
    .error { color: var(--dip-error, #b91c1c); }
    .results { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.25rem; }
    .result { font-weight: 600; }
  `,
})
export class PushToJiraComponent {
  private readonly jiraService = inject(JiraService);

  readonly artifactId = input.required<string>();
  readonly storyCount = input<number>(0);
  readonly pushed = output<JiraPushResponse[]>();

  readonly pendingMode = signal<JiraPushMode | null>(null);
  readonly lastMode = signal<JiraPushMode | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly results = signal<JiraPushResponse[] | null>(null);

  doPush(mode: JiraPushMode): void {
    this.loading.set(true);
    this.error.set(null);
    this.jiraService.pushToJira(this.artifactId(), mode).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.pendingMode.set(null);
        this.lastMode.set(mode);
        this.results.set(res);
        this.pushed.emit(res);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Failed to push to Jira. Please try again.');
      },
    });
  }

  reset(): void {
    this.results.set(null);
    this.lastMode.set(null);
    this.pendingMode.set(null);
    this.error.set(null);
  }
}
