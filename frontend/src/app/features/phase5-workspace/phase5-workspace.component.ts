import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { BusinessWorkflowRead } from '../../core/models/business-workflow.model';
import { RequirementGroupRead } from '../../core/models/requirement-group.model';
import { WorkflowStep } from '../../core/models/workflow-step.model';
import { FeatureService } from '../../core/services/feature.service';
import { RequirementGroupService } from '../../core/services/requirement-group.service';
import { BoxArrowDiagramComponent } from '../diagram/box-arrow-diagram.component';
import { PagePickerComponent } from '../page-picker/page-picker.component';

@Component({
  selector: 'app-phase5-workspace',
  standalone: true,
  imports: [FormsModule, PagePickerComponent, BoxArrowDiagramComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>End-to-End Business Process Builder</h1>
    <p class="phase-intro">
      Point at one page for a feature and get the complete picture — related requirements are discovered
      automatically (through both prior groupings and real links in the page itself) and synthesized into one
      end-to-end workflow, instead of you piecing it together from a single user story.
    </p>

    <section class="card">
      <label class="field">
        <span>Feature name</span>
        <input
          type="text"
          [ngModel]="name()"
          (ngModelChange)="name.set($event)"
          placeholder="e.g. Payment & Refund Handling"
        />
      </label>

      <app-page-picker (picked)="onSeedPicked($event)" />

      @if (seedConfluenceId()) {
        <div class="depth-row">
          <span class="muted">Seed page: <strong>{{ seedConfluenceId() }}</strong></span>
          <label class="depth-field">
            Discovery depth
            <select [ngModel]="depth()" (ngModelChange)="depth.set($event)">
              <option [ngValue]="1">1</option>
              <option [ngValue]="2">2</option>
              <option [ngValue]="3">3</option>
            </select>
          </label>
        </div>
      }

      <button
        type="button"
        class="primary"
        [disabled]="!canBuild() || building()"
        (click)="build()"
      >
        {{ building() ? 'Discovering & building…' : 'Build feature' }}
      </button>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (group(); as g) {
        <div class="discovered">
          <h2>{{ g.name }}</h2>
          <p class="muted">{{ g.pages.length }} page(s) discovered:</p>
          <ul class="pages">
            @for (p of g.pages; track p.id) {
              <li>
                {{ p.title }} <span class="muted">({{ p.confluence_page_id }})</span>
                @if (p.url) {
                  — <a [href]="p.url" target="_blank" rel="noopener">open in Confluence ↗</a>
                }
              </li>
            }
          </ul>
          <button type="button" class="primary" [disabled]="generating()" (click)="generateWorkflow()">
            {{ generating() ? 'Generating…' : 'Generate end-to-end workflow' }}
          </button>
        </div>
      }

      @if (workflow(); as w) {
        <div class="panel">
          <h3>End-to-end workflow ({{ w.content.steps.length }} steps)</h3>
          <app-box-arrow-diagram [steps]="diagramSteps()" />
        </div>
      }
    </section>
  `,
  styles: `
    h1 { margin: 0 0 0.5rem; font-size: 1.4rem; color: var(--dip-text, #0f172a); }
    .phase-intro { margin: 0 0 1.25rem; max-width: 64ch; color: var(--dip-muted, #64748b); line-height: 1.5; }
    .card {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      background: var(--dip-surface, #ffffff);
      border: 1px solid var(--dip-border, #e2e8f0);
      border-radius: 10px;
      padding: 1.5rem;
    }
    .field { display: flex; flex-direction: column; gap: 0.3rem; max-width: 28rem; }
    .field span { font-size: 0.85rem; color: var(--dip-muted, #64748b); }
    input, select { padding: 0.5rem; font: inherit; }
    .depth-row { display: flex; align-items: center; justify-content: space-between; gap: 1rem; font-size: 0.9rem; }
    .depth-field { display: flex; align-items: center; gap: 0.4rem; font-size: 0.85rem; color: var(--dip-muted, #64748b); }
    .primary { align-self: flex-start; font-weight: 600; padding: 0.5rem 1rem; }
    .error { color: var(--dip-error, #b91c1c); margin: 0; }
    .muted { color: var(--dip-muted, #64748b); margin: 0; }
    .discovered { border-top: 1px solid var(--dip-border, #e2e8f0); padding-top: 1rem; display: flex; flex-direction: column; gap: 0.6rem; }
    .discovered h2 { margin: 0; font-size: 1.05rem; }
    .pages { margin: 0; padding-left: 1.2rem; }
    .panel { border-top: 1px solid var(--dip-border, #e2e8f0); padding-top: 1rem; display: flex; flex-direction: column; gap: 0.6rem; }
    .panel h3 { margin: 0; font-size: 0.95rem; }
  `,
})
export class Phase5WorkspaceComponent {
  private readonly featureService = inject(FeatureService);
  private readonly requirementGroupService = inject(RequirementGroupService);

  readonly name = signal('');
  readonly seedConfluenceId = signal<string | null>(null);
  readonly depth = signal(2);

  readonly group = signal<RequirementGroupRead | null>(null);
  readonly workflow = signal<BusinessWorkflowRead | null>(null);

  readonly building = signal(false);
  readonly generating = signal(false);
  readonly error = signal<string | null>(null);

  readonly canBuild = computed(() => this.name().trim().length > 0 && !!this.seedConfluenceId());

  readonly diagramSteps = computed<WorkflowStep[]>(() =>
    (this.workflow()?.content.steps ?? []).map((s) => ({
      id: s.id,
      label: `${s.system}: ${s.action}`,
      next: s.next,
    }))
  );

  onSeedPicked(confluencePageId: string): void {
    this.seedConfluenceId.set(confluencePageId);
    this.group.set(null);
    this.workflow.set(null);
  }

  build(): void {
    const seedId = this.seedConfluenceId();
    if (!seedId) {
      return;
    }
    this.building.set(true);
    this.error.set(null);
    this.group.set(null);
    this.workflow.set(null);
    this.featureService.build(this.name().trim(), seedId, this.depth()).subscribe({
      next: (group) => {
        this.building.set(false);
        this.group.set(group);
      },
      error: (err: { error?: { detail?: string } }) => {
        this.building.set(false);
        this.error.set(err?.error?.detail ?? 'Failed to build the feature.');
      },
    });
  }

  generateWorkflow(): void {
    const group = this.group();
    if (!group) {
      return;
    }
    this.generating.set(true);
    this.error.set(null);
    this.requirementGroupService.generate(group.id).subscribe({
      next: (workflow) => {
        this.generating.set(false);
        this.workflow.set(workflow);
      },
      error: (err: { error?: { detail?: string } }) => {
        this.generating.set(false);
        this.error.set(err?.error?.detail ?? 'Failed to generate the end-to-end workflow.');
      },
    });
  }
}
