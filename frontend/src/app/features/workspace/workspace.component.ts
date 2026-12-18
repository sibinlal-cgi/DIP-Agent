import { ChangeDetectionStrategy, Component, OnDestroy, inject, signal } from '@angular/core';

import { ArtifactRead, UserStoryContent } from '../../core/models/artifact.model';
import { PageRead } from '../../core/models/page.model';
import { ArtifactService, StageId } from '../../core/services/artifact.service';
import { PageService } from '../../core/services/page.service';
import { PagePickerComponent } from '../page-picker/page-picker.component';
import { ResultTabsComponent } from '../result-view/result-tabs.component';

type LoadingPhase = 'fetching' | 'generating' | null;

// After 'user_story', acceptance criteria -> test scenarios and the workflow
// diagram run concurrently (the diagram only depends on user stories, not on
// acceptance criteria or test scenarios) — so from that point on there's no
// single "next stage," just one combined label until everything's done.
const NEXT_LABEL: Partial<Record<StageId, string>> = {
  summary: 'Drafting user stories',
  user_story: 'Writing acceptance criteria, test scenarios & building the workflow diagram',
};

@Component({
  selector: 'app-workspace',
  standalone: true,
  imports: [PagePickerComponent, ResultTabsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <app-page-picker variant="assistant" (picked)="onPagePicked($event)" />

      @if (phase(); as p) {
        <div class="results-container">
          <div class="progress">
            <div class="progress-bar"><div class="progress-fill"></div></div>
            <p class="status">
              @if (p === 'fetching') {
                Fetching the Confluence page…
              } @else {
                Generating: {{ currentStageLabel() }}…
              }
              ({{ elapsedSeconds() }}s elapsed)
            </p>
          </div>
        </div>
      }
      @if (error()) {
        <div class="results-container">
          <p class="error">{{ error() }}</p>
        </div>
      }

      @if (page(); as p) {
        <div class="results-container page-info">
          <h2>{{ p.title }}</h2>
          @if (p.url) {
            <a [href]="p.url" target="_blank" rel="noopener">View in Confluence</a>
          }
        </div>
      }

      @if (artifacts().length) {
        <div class="results-container">
          <app-result-tabs
            [artifacts]="artifacts()"
            (saveRequested)="onSaveRequested($event)"
          />
        </div>
      }
    </section>
  `,
  styles: `
    .card {
      display: flex;
      flex-direction: column;
      background: var(--dip-surface, #ffffff);
      border: 1px solid var(--dip-border, #e2e8f0);
      border-radius: 10px;
      padding: 1.5rem;
    }
    .results-container {
      margin-top: 1rem;
      padding-top: 1rem;
      border-top: 1px solid var(--dip-border, #e2e8f0);
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .page-info h2 { margin: 0 0 0.25rem; font-size: 1.1rem; }
    .progress { display: flex; flex-direction: column; gap: 0.5rem; }
    .progress-bar {
      position: relative;
      height: 6px;
      border-radius: 999px;
      background: var(--dip-border, #e2e8f0);
      overflow: hidden;
    }
    .progress-fill {
      position: absolute;
      top: 0;
      bottom: 0;
      left: -40%;
      width: 40%;
      border-radius: 999px;
      background: var(--dip-accent, #4f46e5);
      animation: dip-progress-slide 1.2s ease-in-out infinite;
    }
    @keyframes dip-progress-slide {
      0% { left: -40%; }
      100% { left: 100%; }
    }
    .status { color: var(--dip-muted, #64748b); margin: 0; font-size: 0.9rem; }
    .error { color: var(--dip-error, #b91c1c); margin: 0; }
  `,
})
export class WorkspaceComponent implements OnDestroy {
  private readonly pageService = inject(PageService);
  private readonly artifactService = inject(ArtifactService);

  readonly page = signal<PageRead | null>(null);
  readonly artifacts = signal<ArtifactRead[]>([]);
  readonly phase = signal<LoadingPhase>(null);
  readonly currentStageLabel = signal<string>('Summarizing requirement');
  readonly elapsedSeconds = signal(0);
  readonly error = signal<string | null>(null);

  private timer: ReturnType<typeof setInterval> | null = null;

  reset(): void {
    this.stopTimer();
    this.phase.set(null);
    this.artifacts.set([]);
    this.page.set(null);
    this.error.set(null);
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  onPagePicked(confluencePageId: string): void {
    this.phase.set('fetching');
    this.startTimer();
    this.error.set(null);
    this.artifacts.set([]);
    this.page.set(null);

    this.pageService.fetch(confluencePageId).subscribe({
      next: (page) => {
        this.page.set(page);
        this.generate(page.id);
      },
      error: () => {
        this.stopTimer();
        this.phase.set(null);
        this.error.set('Failed to fetch the Confluence page.');
      },
    });
  }

  private generate(pageId: string): void {
    this.phase.set('generating');
    this.currentStageLabel.set('Summarizing requirement');
    this.startTimer();
    this.artifactService.generateStream(pageId).subscribe({
      next: ({ stage, artifact }) => {
        this.artifacts.update((current) => [...current.filter((a) => a.type !== artifact.type), artifact]);
        const next = NEXT_LABEL[stage];
        if (next) {
          this.currentStageLabel.set(next);
        }
      },
      complete: () => {
        this.stopTimer();
        this.phase.set(null);
      },
      error: () => {
        this.stopTimer();
        this.phase.set(null);
        this.error.set('Failed to generate artifacts for this page.');
        // artifacts already streamed in stay visible — that's the point
      },
    });
  }

  onSaveRequested(event: { artifactId: string; content: UserStoryContent }): void {
    this.artifactService.update(event.artifactId, event.content).subscribe({
      next: (updated) => {
        this.artifacts.update((current) => [...current.filter((a) => a.type !== updated.type), updated]);
      },
      error: () => this.error.set('Failed to save edits.'),
    });
  }

  private startTimer(): void {
    this.stopTimer();
    this.elapsedSeconds.set(0);
    this.timer = setInterval(() => this.elapsedSeconds.update((s) => s + 1), 1000);
  }

  private stopTimer(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
