import { WorkflowStep } from '../../core/models/workflow-step.model';

export interface PositionedStep {
  id: string;
  label: string;
  lines: string[];
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DiagramEdge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface DiagramLayout {
  steps: PositionedStep[];
  edges: DiagramEdge[];
  width: number;
  height: number;
}

const BOX_WIDTH = 220;
const BOX_PADDING_X = 12;
const BOX_PADDING_Y = 16;
const MIN_BOX_HEIGHT = 60;
export const LINE_HEIGHT = 15;
const FONT_SIZE = 12;
const CHAR_WIDTH_FACTOR = 0.58; // approx average glyph width as a fraction of font-size, for a sans-serif font
const COL_GAP = 100;
const ROW_GAP = 40;
const MARGIN = 20;

/** Greedy word-wrap sized to fit a box of the given pixel width — no canvas
 * measurement available for SVG text, so this uses an approximate average
 * character width, which is close enough for short label-style text. */
function wrapLabel(label: string, maxWidth: number): string[] {
  const maxChars = Math.max(4, Math.floor(maxWidth / (FONT_SIZE * CHAR_WIDTH_FACTOR)));
  const words = label.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : [label];
}

/**
 * Pure, deterministic layered (simplified Sugiyama-style) layout: rank each
 * step by longest-path distance from a root (no-incoming-edge) step via BFS,
 * then lay ranks out left-to-right and steps within a rank top-to-bottom in
 * first-appearance order. Same input always produces the same output.
 */
export function layoutWorkflow(steps: WorkflowStep[]): DiagramLayout {
  if (steps.length === 0) {
    return { steps: [], edges: [], width: 0, height: 0 };
  }

  const byId = new Map(steps.map((s) => [s.id, s]));
  const hasIncoming = new Set<string>();
  for (const s of steps) {
    for (const n of s.next) hasIncoming.add(n);
  }

  const roots = steps.filter((s) => !hasIncoming.has(s.id)).map((s) => s.id);
  const rank = new Map<string, number>();
  const queue: string[] = roots.length > 0 ? [...roots] : [steps[0].id];
  for (const id of queue) rank.set(id, 0);

  let i = 0;
  while (i < queue.length) {
    const id = queue[i++];
    const step = byId.get(id);
    if (!step) continue;
    const r = rank.get(id)!;
    for (const nextId of step.next) {
      const candidate = r + 1;
      if (!rank.has(nextId) || rank.get(nextId)! < candidate) {
        rank.set(nextId, candidate);
      }
      if (!queue.includes(nextId)) queue.push(nextId);
    }
  }
  for (const s of steps) {
    if (!rank.has(s.id)) rank.set(s.id, 0);
  }

  const byRank = new Map<number, string[]>();
  for (const s of steps) {
    const r = rank.get(s.id)!;
    if (!byRank.has(r)) byRank.set(r, []);
    byRank.get(r)!.push(s.id);
  }

  const maxRank = Math.max(...Array.from(byRank.keys()));
  const innerWidth = BOX_WIDTH - BOX_PADDING_X * 2;
  const positioned: PositionedStep[] = [];
  for (let r = 0; r <= maxRank; r++) {
    const ids = byRank.get(r) ?? [];
    let cursorY = MARGIN;
    ids.forEach((id) => {
      const step = byId.get(id)!;
      const lines = wrapLabel(step.label, innerWidth);
      const height = Math.max(MIN_BOX_HEIGHT, lines.length * LINE_HEIGHT + BOX_PADDING_Y);
      positioned.push({
        id: step.id,
        label: step.label,
        lines,
        x: MARGIN + r * (BOX_WIDTH + COL_GAP),
        y: cursorY,
        width: BOX_WIDTH,
        height,
      });
      cursorY += height + ROW_GAP;
    });
  }

  const posById = new Map(positioned.map((p) => [p.id, p]));
  const edges: DiagramEdge[] = [];
  for (const s of steps) {
    const from = posById.get(s.id);
    if (!from) continue;
    for (const n of s.next) {
      const to = posById.get(n);
      if (!to) continue;
      edges.push({
        x1: from.x + from.width,
        y1: from.y + from.height / 2,
        x2: to.x,
        y2: to.y + to.height / 2,
      });
    }
  }

  const width = Math.max(...positioned.map((p) => p.x + p.width)) + MARGIN;
  const height = Math.max(...positioned.map((p) => p.y + p.height)) + MARGIN;

  return { steps: positioned, edges, width, height };
}
