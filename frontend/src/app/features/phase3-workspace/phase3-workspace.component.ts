import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { DependencyGraph, GraphNode } from '../../core/models/dependency-graph.model';
import { PageRead } from '../../core/models/page.model';
import { DependencyGraphService } from '../../core/services/dependency-graph.service';
import { PageService } from '../../core/services/page.service';
import { DependencyGraphViewComponent } from '../dependency-graph/dependency-graph-view.component';
import { PagePickerComponent } from '../page-picker/page-picker.component';

@Component({
  selector: 'app-phase3-workspace',
  standalone: true,
  imports: [FormsModule, PagePickerComponent, DependencyGraphViewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Requirement Dependency Mapper</h1>
    <p class="phase-intro">
      Pick a requirement and see what it connects to — related requirements, the systems involved, and the
      Jira stories tracking it — as one dependency graph, instead of hunting across separate pages and tickets.
    </p>

    <section class="card">
      <app-page-picker (picked)="onPagePicked($event)" />

      @if (page(); as p) {
        <div class="depth-row">
          <span class="root-label">Root: <strong>{{ p.title }}</strong></span>
          <label class="depth-field">
            Depth
            <select [ngModel]="depth()" (ngModelChange)="onDepthChange($event)">
              <option [ngValue]="1">1</option>
              <option [ngValue]="2">2</option>
              <option [ngValue]="3">3</option>
            </select>
          </label>
        </div>
      }

      @if (loading()) {
        <p class="status">Loading dependency graph…</p>
      }
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (graph(); as g) {
        <div class="graph-layout">
          <app-dependency-graph-view [graph]="g" (nodeSelected)="selectedNode.set($event)" />
          <div class="detail-panel">
            @if (selectedNode(); as n) {
              <span class="badge">{{ n.type }}</span>
              <h3>{{ n.label }}</h3>
              @if (n.meta['confluence_page_id']) {
                <p class="muted">Confluence ID: {{ n.meta['confluence_page_id'] }}</p>
              }
              @if (n.meta['url']; as url) {
                <a [href]="asUrl(url)" target="_blank" rel="noopener">Open source ↗</a>
              }
            } @else {
              <p class="muted">Click a node to see its details.</p>
            }
          </div>
        </div>
        <div class="legend">
          <span><span class="dot requirement"></span> Requirement</span>
          <span><span class="dot system"></span> System</span>
          <span><span class="dot jira"></span> Jira story</span>
        </div>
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
    .depth-row { display: flex; align-items: center; justify-content: space-between; gap: 1rem; border-top: 1px solid var(--dip-border, #e2e8f0); padding-top: 0.75rem; }
    .root-label { font-size: 0.9rem; }
    .depth-field { display: flex; align-items: center; gap: 0.4rem; font-size: 0.85rem; color: var(--dip-muted, #64748b); }
    .depth-field select { padding: 0.3rem 0.5rem; font: inherit; }
    .status { color: var(--dip-muted, #64748b); margin: 0; }
    .error { color: var(--dip-error, #b91c1c); margin: 0; }
    .graph-layout { display: grid; grid-template-columns: 1fr 240px; gap: 1rem; }
    .detail-panel {
      border: 1px solid var(--dip-border, #e2e8f0); border-radius: 8px; padding: 1rem;
      display: flex; flex-direction: column; gap: 0.4rem; align-self: start;
    }
    .detail-panel h3 { margin: 0; font-size: 1rem; }
    .badge {
      display: inline-block; font-size: 0.7rem; font-weight: 600; text-transform: uppercase;
      padding: 0.15rem 0.5rem; border-radius: 4px; background: var(--dip-badge-bg, #eef2ff);
      color: var(--dip-accent, #4f46e5); align-self: flex-start;
    }
    .muted { color: var(--dip-muted, #64748b); font-size: 0.85rem; margin: 0; }
    .legend { display: flex; gap: 1.25rem; font-size: 0.8rem; color: var(--dip-muted, #64748b); }
    .legend .dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 0.35rem; vertical-align: middle; }
    .dot.requirement { background: #eef2ff; border: 2px solid #4f46e5; }
    .dot.system { background: #fef3c7; border: 2px solid #b45309; }
    .dot.jira { background: #dcfce7; border: 2px solid #15803d; }
  `,
})
export class Phase3WorkspaceComponent {
  private readonly pageService = inject(PageService);
  private readonly graphService = inject(DependencyGraphService);

  readonly page = signal<PageRead | null>(null);
  readonly depth = signal(2);
  readonly graph = signal<DependencyGraph | null>(null);
  readonly selectedNode = signal<GraphNode | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  asUrl(value: unknown): string {
    return typeof value === 'string' ? value : '';
  }

  onPagePicked(confluencePageId: string): void {
    this.loading.set(true);
    this.error.set(null);
    this.graph.set(null);
    this.selectedNode.set(null);
    this.pageService.fetch(confluencePageId).subscribe({
      next: (page) => {
        this.page.set(page);
        this.loadGraph(page.id);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Failed to fetch the Confluence page.');
      },
    });
  }

  onDepthChange(value: number): void {
    this.depth.set(Number(value));
    const p = this.page();
    if (p) {
      this.loadGraph(p.id);
    }
  }

  private loadGraph(pageId: string): void {
    this.loading.set(true);
    this.error.set(null);
    this.graphService.get(pageId, this.depth()).subscribe({
      next: (graph) => {
        this.loading.set(false);
        this.graph.set(graph);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Failed to load the dependency graph.');
      },
    });
  }
}
