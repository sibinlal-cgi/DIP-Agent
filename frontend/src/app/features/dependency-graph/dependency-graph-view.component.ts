import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import cytoscape, { Core, ElementDefinition, StylesheetJson } from 'cytoscape';

import { DependencyGraph, GraphNode } from '../../core/models/dependency-graph.model';

const GRAPH_STYLE: StylesheetJson = [
  {
    selector: 'node',
    style: {
      label: 'data(label)',
      'font-size': 10,
      'text-wrap': 'wrap',
      'text-max-width': '100px',
      'text-valign': 'center',
      'text-halign': 'center',
      color: '#0f172a',
      width: 90,
      height: 90,
      'background-color': '#cbd5e1',
      'border-width': 2,
      'border-color': '#94a3b8',
    },
  },
  {
    selector: 'node[type = "requirement"]',
    style: {
      shape: 'round-rectangle',
      'background-color': '#eef2ff',
      'border-color': '#4f46e5',
      width: 140,
      height: 60,
    },
  },
  {
    selector: 'node[?isRoot]',
    style: { 'border-width': 4, 'background-color': '#c7d2fe' },
  },
  {
    selector: 'node[type = "system"]',
    style: { shape: 'diamond', 'background-color': '#fef3c7', 'border-color': '#b45309' },
  },
  {
    selector: 'node[type = "jira_story"]',
    style: { shape: 'ellipse', 'background-color': '#dcfce7', 'border-color': '#15803d', width: 70, height: 70 },
  },
  {
    selector: 'edge',
    style: {
      'curve-style': 'bezier',
      'target-arrow-shape': 'triangle',
      width: 1.5,
      'line-color': '#94a3b8',
      'target-arrow-color': '#94a3b8',
    },
  },
  {
    selector: 'edge[type = "involves"]',
    style: { 'line-color': '#b45309', 'target-arrow-color': '#b45309', 'line-style': 'dashed' },
  },
  {
    selector: 'edge[type = "tracked_as"]',
    style: { 'line-color': '#15803d', 'target-arrow-color': '#15803d', 'line-style': 'dotted' },
  },
];

@Component({
  selector: 'app-dependency-graph-view',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #container class="graph-container"></div>`,
  styles: `
    .graph-container {
      width: 100%;
      height: 520px;
      border: 1px solid var(--dip-border, #e2e8f0);
      border-radius: 8px;
      background: var(--dip-bg, #f8fafc);
    }
  `,
})
export class DependencyGraphViewComponent implements AfterViewInit {
  readonly graph = input.required<DependencyGraph>();
  readonly nodeSelected = output<GraphNode>();

  private readonly container = viewChild<ElementRef<HTMLDivElement>>('container');
  private cy: Core | null = null;

  constructor() {
    effect(() => {
      const g = this.graph();
      if (this.container()) {
        this.render(g);
      }
    });
  }

  ngAfterViewInit(): void {
    this.render(this.graph());
  }

  private render(graph: DependencyGraph): void {
    const el = this.container()?.nativeElement;
    if (!el) {
      return;
    }

    const elements: ElementDefinition[] = [
      ...graph.nodes.map((n) => ({
        data: { id: n.id, label: n.label, type: n.type, isRoot: n.id === graph.root_id },
      })),
      ...graph.edges.map((e, i) => ({
        data: { id: `e${i}`, source: e.source, target: e.target, type: e.type },
      })),
    ];

    this.cy?.destroy();
    this.cy = cytoscape({
      container: el,
      elements,
      style: GRAPH_STYLE,
      layout: { name: 'breadthfirst', directed: true, spacingFactor: 1.2, roots: [graph.root_id] },
    });

    this.cy.on('tap', 'node', (evt) => {
      const id = evt.target.data('id');
      const node = graph.nodes.find((n) => n.id === id);
      if (node) {
        this.nodeSelected.emit(node);
      }
    });
  }
}
