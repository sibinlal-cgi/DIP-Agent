import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

import {
  AcceptanceCriteriaContent,
  ArtifactRead,
  ArtifactType,
  PlainSummaryContent,
  TestScenariosContent,
  UserStoryContent,
} from '../../core/models/artifact.model';
import { JiraPushResponse } from '../../core/models/jira.model';
import { WorkflowDiagram } from '../../core/models/workflow-step.model';
import { BoxArrowDiagramComponent } from '../diagram/box-arrow-diagram.component';
import { EditArtifactComponent } from '../edit-before-push/edit-artifact.component';
import { PushToJiraComponent } from '../push-to-jira/push-to-jira.component';

type TabId = 'summary' | 'user-stories' | 'acceptance-criteria' | 'test-scenarios' | 'diagram';

@Component({
  selector: 'app-result-tabs',
  standalone: true,
  imports: [BoxArrowDiagramComponent, EditArtifactComponent, PushToJiraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tabs">
      @for (tab of tabs; track tab.id) {
        <button type="button" [class.active]="activeTab() === tab.id" (click)="activeTab.set(tab.id)">
          {{ tab.label }}
        </button>
      }
    </div>

    <div class="tab-content">
      @switch (activeTab()) {
        @case ('summary') {
          @if (summary(); as s) {
            <p>{{ s.summary }}</p>
            @if (s.key_points.length) {
              <ul>
                @for (point of s.key_points; track point) {
                  <li>{{ point }}</li>
                }
              </ul>
            }
          } @else {
            <p class="muted">No summary generated yet.</p>
          }
        }
        @case ('user-stories') {
          @if (userStoryArtifact(); as artifact) {
            @if (editing()) {
              <app-edit-artifact
                [userStories]="userStoryContent()?.user_stories ?? []"
                (save)="onSaveEdit(artifact.id, $event)"
                (cancel)="editing.set(false)"
              />
            } @else {
              @for (story of userStoryContent()?.user_stories ?? []; track story.id; let i = $index) {
                <div class="story">
                  <span class="story-number">{{ i + 1 }}.</span>
                  <span class="badge">{{ formatStoryLabel(story) }}</span>
                  <p>{{ story.statement }}</p>
                </div>
              }
              <div class="story-actions">
                <button type="button" class="primary" (click)="editing.set(true)">Edit before push</button>
                <app-push-to-jira
                  [artifactId]="artifact.id"
                  [storyCount]="userStoryContent()?.user_stories?.length ?? 0"
                  (pushed)="jiraPushed.emit($event)"
                />
              </div>
            }
          } @else {
            <p class="muted">No user stories generated yet.</p>
          }
        }
        @case ('acceptance-criteria') {
          @for (ac of acceptanceCriteria(); track ac.id; let i = $index) {
            <div class="ac">
              <span class="story-number">{{ i + 1 }}.</span>
              <strong>{{ ac.id }}</strong>
              <div class="ac-clauses">
                <p class="ac-clause"><strong>Given</strong> {{ ac.given }}</p>
                <p class="ac-clause"><strong>When</strong> {{ ac.when }}</p>
                <p class="ac-clause"><strong>Then</strong> {{ ac.then }}</p>
              </div>
            </div>
          } @empty {
            <p class="muted">No acceptance criteria generated yet.</p>
          }
        }
        @case ('test-scenarios') {
          @for (ts of testScenarios(); track ts.id; let i = $index) {
            <div class="ts">
              <span class="story-number">{{ i + 1 }}.</span>
              <strong>{{ ts.title }}</strong> - {{ ts.acceptance_criterion_id }}
              <ol>
                @for (step of ts.steps; track step) {
                  <li>{{ step }}</li>
                }
              </ol>
              <p>Expected: {{ ts.expected_result }}</p>
            </div>
          } @empty {
            <p class="muted">No test scenarios generated yet.</p>
          }
        }
        @case ('diagram') {
          @if (workflow(); as w) {
            <app-box-arrow-diagram [steps]="w.steps" />
          } @else {
            <p class="muted">No workflow diagram generated yet.</p>
          }
        }
      }
    </div>
  `,
  styles: `
    .tabs { display: flex; gap: 0.25rem; border-bottom: 1px solid var(--dip-border, #e2e8f0); margin-bottom: 1rem; flex-wrap: wrap; }
    .tabs button { padding: 0.5rem 1rem; border: none; background: none; cursor: pointer; font: inherit; }
    .tabs button.active { border-bottom: 2px solid var(--dip-accent, #4f46e5); font-weight: 600; }
    .story, .ac, .ts { padding: 0.75rem 0; border-bottom: 1px solid var(--dip-border, #f1f5f9); }
    .story-number { display: inline-block; font-weight: 700; color: var(--dip-accent, #4f46e5); margin-right: 0.4rem; }
    .badge { display: inline-block; font-size: 0.7rem; text-transform: uppercase; padding: 0.1rem 0.4rem; border-radius: 4px; background: var(--dip-badge-bg, #eef2ff); margin-right: 0.5rem; }
    .story-actions { display: flex; gap: 1rem; align-items: center; margin-top: 0.5rem; }
    .muted { color: var(--dip-muted, #64748b); }
    .ac-clauses { display: flex; flex-direction: column; gap: 0.25rem; margin-top: 0.4rem; padding-left: 1.5rem; }
    .ac-clause { margin: 0; font-size: 0.95rem; color: #1e293b; line-height: 1.4; }
    .ac-clause strong { color: var(--dip-accent, #4f46e5); font-weight: 700; display: inline-block; width: 60px; }
  `,
})
export class ResultTabsComponent {
  readonly artifacts = input.required<ArtifactRead[]>();
  readonly jiraPushed = output<JiraPushResponse[]>();
  readonly saveRequested = output<{ artifactId: string; content: UserStoryContent }>();

  readonly activeTab = signal<TabId>('summary');
  readonly editing = signal(false);

  readonly tabs: { id: TabId; label: string }[] = [
    { id: 'summary', label: 'Summary' },
    { id: 'user-stories', label: 'User Stories' },
    { id: 'acceptance-criteria', label: 'Acceptance Criteria' },
    { id: 'test-scenarios', label: 'Test Scenarios' },
    { id: 'diagram', label: 'Workflow' },
  ];

  private byType(type: ArtifactType): ArtifactRead | undefined {
    return this.artifacts().find((a) => a.type === type);
  }

  readonly summary = computed<PlainSummaryContent | undefined>(
    () => this.byType('SUMMARY')?.content as PlainSummaryContent | undefined
  );
  readonly userStoryArtifact = computed(() => this.byType('USER_STORY'));
  readonly userStoryContent = computed<UserStoryContent | undefined>(
    () => this.userStoryArtifact()?.content as UserStoryContent | undefined
  );
  readonly acceptanceCriteria = computed(
    () =>
      (this.byType('ACCEPTANCE_CRITERIA')?.content as AcceptanceCriteriaContent | undefined)
        ?.acceptance_criteria ?? []
  );
  readonly testScenarios = computed(
    () => (this.byType('TEST_SCENARIOS')?.content as TestScenariosContent | undefined)?.test_scenarios ?? []
  );
  readonly workflow = computed<WorkflowDiagram | undefined>(
    () => this.byType('WORKFLOW_DIAGRAM')?.content as WorkflowDiagram | undefined
  );

  onSaveEdit(artifactId: string, content: UserStoryContent): void {
    this.editing.set(false);
    this.saveRequested.emit({ artifactId, content });
  }

  formatStoryLabel(story: { id: string; story_type: string }): string {
    const match = story.id.match(/\d+/);
    const num = match ? match[0] : '1';
    const formattedNum = num.padStart(2, '0');
    const typeLabel = story.story_type.toLowerCase() === 'frontend' ? 'FE' : 'BE';
    return `US ${formattedNum}- ${typeLabel}`;
  }
}
