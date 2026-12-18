import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  signal,
  viewChild,
} from '@angular/core';

import { WorkflowStep } from '../../core/models/workflow-step.model';
import { DiagramLayout, LINE_HEIGHT, layoutWorkflow } from './layout.util';

@Component({
  selector: 'app-box-arrow-diagram',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="diagram-toolbar">
      <button type="button" (click)="zoomOut()">−</button>
      <span class="zoom-level">{{ zoomPercent() }}%</span>
      <button type="button" (click)="zoomIn()">+</button>
      <button type="button" (click)="fit()">Fit</button>
      <button type="button" (click)="resetZoom()">100%</button>
    </div>
    <div
      #viewport
      class="diagram-viewport"
      (wheel)="onWheel($event)"
      (pointerdown)="onPointerDown($event)"
      (pointermove)="onPointerMove($event)"
      (pointerup)="onPointerUp()"
      (pointerleave)="onPointerUp()"
    >
      <div class="diagram-canvas" [style.transform]="'scale(' + scale() + ')'">
        <svg
          [attr.viewBox]="'0 0 ' + (layout().width || 1) + ' ' + (layout().height || 1)"
          [attr.width]="layout().width"
          [attr.height]="layout().height"
          class="diagram"
        >
          <defs>
            <marker id="dip-arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
              <polygon points="0 0, 10 3.5, 0 7" class="arrowhead" />
            </marker>
          </defs>

          @for (edge of layout().edges; track $index) {
            <line
              [attr.x1]="edge.x1"
              [attr.y1]="edge.y1"
              [attr.x2]="edge.x2"
              [attr.y2]="edge.y2"
              class="edge"
              marker-end="url(#dip-arrowhead)"
            />
          }

          @for (step of layout().steps; track step.id) {
            <g>
              <rect [attr.x]="step.x" [attr.y]="step.y" [attr.width]="step.width" [attr.height]="step.height" class="box" />
              <text [attr.x]="step.x + step.width / 2" [attr.y]="step.y + step.height / 2" class="box-label">
                @for (line of step.lines; track $index; let li = $index) {
                  <tspan
                    [attr.x]="step.x + step.width / 2"
                    [attr.dy]="li === 0 ? -((step.lines.length - 1) * lineHeight) / 2 : lineHeight"
                  >{{ line }}</tspan>
                }
              </text>
            </g>
          }
        </svg>
      </div>
    </div>
  `,
  styles: `
    .diagram-toolbar { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem; }
    .diagram-toolbar button { padding: 0.25rem 0.65rem; line-height: 1.4; }
    .zoom-level { font-size: 0.85rem; color: var(--dip-muted, #64748b); min-width: 3rem; text-align: center; }
    .diagram-viewport {
      position: relative;
      overflow: auto;
      border: 1px solid var(--dip-border, #e2e8f0);
      border-radius: 8px;
      height: 480px;
      background: var(--dip-bg, #f8fafc);
      cursor: grab;
      touch-action: pan-x pan-y;
    }
    .diagram-viewport:active { cursor: grabbing; }
    .diagram-canvas { display: inline-block; transform-origin: 0 0; }
    .diagram { display: block; }
    .box { fill: var(--dip-box-fill, #eef2ff); stroke: var(--dip-box-stroke, #4f46e5); stroke-width: 1.5; rx: 6; }
    .box-label { font-size: 12px; text-anchor: middle; dominant-baseline: middle; fill: var(--dip-box-text, #1e1b4b); }
    .edge { stroke: var(--dip-edge, #64748b); stroke-width: 1.5; }
    .arrowhead { fill: var(--dip-edge, #64748b); }
  `,
})
export class BoxArrowDiagramComponent implements AfterViewInit {
  readonly steps = input.required<WorkflowStep[]>();
  readonly lineHeight = LINE_HEIGHT;

  readonly layout = computed<DiagramLayout>(() => layoutWorkflow(this.steps()));
  readonly zoomPercent = computed(() => Math.round(this.scale() * 100));

  readonly scale = signal(1);

  private readonly viewport = viewChild<ElementRef<HTMLDivElement>>('viewport');
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  constructor() {
    effect(() => {
      this.layout();
      queueMicrotask(() => this.fit());
    });
  }

  ngAfterViewInit(): void {
    this.fit();
  }

  zoomIn(): void {
    this.scale.update((s) => Math.min(s * 1.25, 4));
  }

  zoomOut(): void {
    this.scale.update((s) => Math.max(s / 1.25, 0.1));
  }

  resetZoom(): void {
    this.scale.set(1);
    const el = this.viewport()?.nativeElement;
    if (el) {
      el.scrollLeft = 0;
      el.scrollTop = 0;
    }
  }

  fit(): void {
    const el = this.viewport()?.nativeElement;
    const { width, height } = this.layout();
    if (!el || !width || !height) {
      return;
    }
    const padding = 24;
    const fitScale = Math.min((el.clientWidth - padding) / width, (el.clientHeight - padding) / height, 1);
    this.scale.set(fitScale > 0 ? fitScale : 1);
    el.scrollLeft = 0;
    el.scrollTop = 0;
  }

  onWheel(event: WheelEvent): void {
    event.preventDefault();
    if (event.deltaY < 0) {
      this.zoomIn();
    } else {
      this.zoomOut();
    }
  }

  onPointerDown(event: PointerEvent): void {
    if (event.pointerType === 'touch') {
      return; // let native touch scrolling handle panning
    }
    this.dragging = true;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.dragging) {
      return;
    }
    const dx = event.clientX - this.lastX;
    const dy = event.clientY - this.lastY;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    const el = this.viewport()?.nativeElement;
    if (el) {
      el.scrollLeft -= dx;
      el.scrollTop -= dy;
    }
  }

  onPointerUp(): void {
    this.dragging = false;
  }
}
