import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { extractConfluencePageId } from '../../core/utils/confluence-page-id.util';

@Component({
  selector: 'app-multi-page-picker',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="picker">
      <div class="row">
        <input
          type="text"
          [ngModel]="draft()"
          (ngModelChange)="draft.set($event)"
          (keydown.enter)="add()"
          placeholder="Paste a Confluence page ID or URL, then Add"
        />
        <button type="button" (click)="add()" [disabled]="!draft().trim()">Add</button>
      </div>

      @if (pageIds().length) {
        <ul class="chips">
          @for (id of pageIds(); track id) {
            <li class="chip">
              <span>{{ id }}</span>
              <button type="button" class="remove" (click)="remove(id)" aria-label="Remove {{ id }}">×</button>
            </li>
          }
        </ul>
      } @else {
        <p class="muted">No pages added yet — add at least 2 related pages.</p>
      }
    </div>
  `,
  styles: `
    .picker { display: flex; flex-direction: column; gap: 0.6rem; }
    .row { display: flex; gap: 0.5rem; }
    input { flex: 1; padding: 0.5rem; font: inherit; }
    button { padding: 0.5rem 0.9rem; font: inherit; }
    .chips { list-style: none; display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0; padding: 0; }
    .chip {
      display: flex; align-items: center; gap: 0.4rem;
      background: var(--dip-badge-bg, #eef2ff); border-radius: 999px;
      padding: 0.3rem 0.4rem 0.3rem 0.75rem; font-size: 0.85rem;
    }
    .remove {
      border: none; background: none; cursor: pointer; font-size: 1rem; line-height: 1;
      padding: 0 0.35rem; color: var(--dip-muted, #64748b);
    }
    .remove:hover { color: var(--dip-error, #b91c1c); }
    .muted { color: var(--dip-muted, #64748b); font-size: 0.9rem; margin: 0; }
  `,
})
export class MultiPagePickerComponent {
  readonly pagesChanged = output<string[]>();

  readonly draft = signal('');
  readonly pageIds = signal<string[]>([]);

  add(): void {
    const id = extractConfluencePageId(this.draft());
    this.draft.set('');
    if (!id || this.pageIds().includes(id)) {
      return;
    }
    this.pageIds.update((ids) => [...ids, id]);
    this.pagesChanged.emit(this.pageIds());
  }

  remove(id: string): void {
    this.pageIds.update((ids) => ids.filter((x) => x !== id));
    this.pagesChanged.emit(this.pageIds());
  }
}
