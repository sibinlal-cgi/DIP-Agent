import { ChangeDetectionStrategy, Component, inject, input, output, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { PageSearchResult } from '../../core/models/page.model';
import { PageService } from '../../core/services/page.service';
import { extractConfluencePageId } from '../../core/utils/confluence-page-id.util';

@Component({
  selector: 'app-page-picker',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (variant() === 'assistant') {
      <div class="assistant-box">
        <div class="assistant-header-row">
          <div class="bot-avatar">
            <svg viewBox="0 0 100 100" class="bot-svg">
              <circle cx="50" cy="50" r="45" fill="#eef2ff" />
              <rect x="25" y="32" width="50" height="36" rx="18" fill="#ffffff" stroke="#4f46e5" stroke-width="4" />
              <rect x="33" y="42" width="34" height="14" rx="7" fill="#1e1b4b" />
              <circle cx="42" cy="49" r="4" fill="#60a5fa" class="glow-eye" />
              <circle cx="58" cy="49" r="4" fill="#60a5fa" class="glow-eye" />
              <path d="M44 60 Q50 63 56 60" stroke="#4f46e5" stroke-width="3" stroke-linecap="round" fill="none" />
              <rect x="21" y="45" width="4" height="10" rx="2" fill="#4f46e5" />
              <rect x="75" y="45" width="4" height="10" rx="2" fill="#4f46e5" />
              <line x1="50" y1="32" x2="50" y2="22" stroke="#4f46e5" stroke-width="4" stroke-linecap="round" />
              <circle cx="50" cy="20" r="4" fill="#60a5fa" />
            </svg>
          </div>
          <div class="assistant-text-col">
            <h2 class="assistant-title">👋 Hi! I'm your {{ assistantTitle() }}</h2>
            <p class="assistant-desc">
              Convert a complex business requirement into: Plain English, Visual flow ,User story ,Acceptance criteria, Test scenarios etc.<br/>
              Paste a Confluence URL or ask me anything about your requirements. I'll help you simplify and organize them.
            </p>
          </div>
        </div>

        <div class="pill-input-wrapper">
          <div class="input-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="doc-icon">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="16" y1="13" x2="8" y2="13"></line>
              <line x1="16" y1="17" x2="8" y2="17"></line>
              <polyline points="10 9 9 9 8 9"></polyline>
            </svg>
          </div>
          <input
            type="text"
            [ngModel]="query()"
            (ngModelChange)="onQueryChange($event)"
            (keydown.enter)="query().trim() && !loading() && select(query().trim())"
            placeholder="Paste Confluence URL, or ask anything..."
            class="pill-input"
          />
          <button
            type="button"
            class="send-btn"
            [disabled]="!query().trim() || loading()"
            (click)="select(query().trim())"
            title="Submit"
          >
            @if (loading()) {
              <span class="spinner"></span>
            } @else {
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="send-icon">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            }
          </button>

          @if (results().length) {
            <div class="results-dropdown">
              <ul class="dropdown-results">
                @for (r of results(); track r.confluence_page_id) {
                  <li>
                    <button type="button" (click)="select(r.confluence_page_id)">
                      <span class="result-title">{{ r.title }}</span>
                      <span class="muted">({{ r.confluence_page_id }})</span>
                    </button>
                  </li>
                }
              </ul>
            </div>
          }
        </div>

        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      </div>
    } @else {
      <div class="picker">
        <input
          type="text"
          [ngModel]="query()"
          (ngModelChange)="onQueryChange($event)"
          placeholder="Paste a Confluence page ID or URL, or search by title (try 'mock-001' or 'address')"
        />

        @if (results().length) {
          <ul class="results">
            @for (r of results(); track r.confluence_page_id) {
              <li>
                <button type="button" (click)="select(r.confluence_page_id)">
                  {{ r.title }} <span class="muted">({{ r.confluence_page_id }})</span>
                </button>
              </li>
            }
          </ul>
        }

        <button type="button" class="primary" [disabled]="!query().trim() || loading()" (click)="select(query().trim())">
          {{ loading() ? 'Loading…' : 'Fetch page' }}
        </button>

        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      </div>
    }
  `,
  styles: `
    .picker { display: flex; flex-direction: column; gap: 0.5rem; max-width: 32rem; }
    input { padding: 0.5rem; font: inherit; }
    .results { list-style: none; padding: 0; margin: 0; border: 1px solid var(--dip-border, #e2e8f0); border-radius: 4px; }
    .results button { width: 100%; text-align: left; padding: 0.5rem; border: none; background: none; cursor: pointer; font: inherit; }
    .results button:hover { background: var(--dip-hover, #f8fafc); }
    .muted { color: var(--dip-muted, #64748b); font-size: 0.85rem; }
    .primary { align-self: flex-start; font-weight: 600; }
    .error { color: var(--dip-error, #b91c1c); }

    /* Assistant Variant Styles */
    .assistant-box {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      text-align: left;
      width: 100%;
      gap: 0.85rem;
    }
    .assistant-header-row {
      display: flex;
      align-items: center;
      gap: 1rem;
      width: 100%;
    }
    .assistant-text-col {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }
    .bot-avatar {
      width: 50px;
      height: 50px;
      flex-shrink: 0;
    }
    .bot-svg {
      width: 100%;
      height: 100%;
    }
    .assistant-title {
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--dip-text, #0f172a);
      margin: 0;
    }
    .assistant-desc {
      font-size: 0.9rem;
      color: var(--dip-muted, #64748b);
      margin: 0;
      line-height: 1.45;
    }
    .pill-input-wrapper {
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
      max-width: 36rem;
      background: var(--dip-surface, #ffffff);
      border: 1.5px solid var(--dip-border, #e2e8f0);
      border-radius: 9999px;
      padding: 0.3rem 0.4rem 0.3rem 1.1rem;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.02);
      transition: all 0.2s ease-in-out;
    }
    .pill-input-wrapper:focus-within {
      border-color: var(--dip-accent, #4f46e5);
      box-shadow: 0 4px 20px rgba(79, 70, 229, 0.08);
    }
    .input-icon {
      display: flex;
      align-items: center;
      color: var(--dip-muted, #64748b);
      margin-right: 0.75rem;
    }
    .doc-icon {
      width: 20px;
      height: 20px;
      color: #a5b4fc;
    }
    .pill-input {
      flex: 1;
      border: none;
      outline: none;
      background: transparent;
      font-size: 1rem;
      color: var(--dip-text, #0f172a);
      padding: 0.5rem 0;
      width: 100%;
    }
    .pill-input::placeholder {
      color: #94a3b8;
    }
    .send-btn {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--dip-accent, #4f46e5);
      border: none;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background 0.15s ease, transform 0.1s active;
      box-shadow: 0 2px 8px rgba(79, 70, 229, 0.25);
      margin-left: 0.5rem;
    }
    .send-btn:hover {
      background: #4338ca;
    }
    .send-btn:disabled {
      background: #cbd5e1;
      color: #94a3b8;
      box-shadow: none;
      cursor: not-allowed;
    }
    .send-icon {
      width: 18px;
      height: 18px;
      margin-right: 1px;
      margin-top: 1px;
    }
    .spinner {
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-radius: 50%;
      border-top-color: #ffffff;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    .results-dropdown {
      position: absolute;
      top: 100%;
      left: 1rem;
      right: 1rem;
      margin-top: 0.5rem;
      background: var(--dip-surface, #ffffff);
      border: 1px solid var(--dip-border, #e2e8f0);
      border-radius: 12px;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.08);
      z-index: 50;
      overflow: hidden;
      text-align: left;
    }
    .dropdown-results {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    .dropdown-results li button {
      width: 100%;
      text-align: left;
      padding: 0.75rem 1.25rem;
      border: none;
      background: none;
      cursor: pointer;
      font-size: 0.95rem;
      color: var(--dip-text, #334155);
      display: flex;
      align-items: center;
      gap: 0.25rem;
      transition: background 0.1s ease;
    }
    .dropdown-results li button:hover {
      background: var(--dip-hover, #f8fafc);
    }
    .result-title {
      font-weight: 500;
      color: var(--dip-text, #1e293b);
    }
  `,
})
export class PagePickerComponent {
  private readonly pageService = inject(PageService);
  private readonly router = inject(Router, { optional: true });

  readonly assistantTitle = computed(() => {
    const url = this.router?.url ?? '';
    if (url.includes('requirement-analyser')) {
      return 'Requirement Analyser Assistant';
    }
    return 'Requirement Simplifier Assistant';
  });

  readonly variant = input<'simple' | 'assistant'>('simple');
  readonly picked = output<string>();

  readonly query = signal('');
  readonly results = signal<PageSearchResult[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  onQueryChange(value: string): void {
    this.query.set(value);
    const trimmed = value.trim();
    if (!trimmed) {
      this.results.set([]);
      return;
    }
    this.pageService.search(trimmed).subscribe({
      next: (res) => this.results.set(res),
      error: () => this.results.set([]),
    });
  }

  select(rawInput: string): void {
    const confluencePageId = extractConfluencePageId(rawInput);
    if (!confluencePageId) return;
    this.results.set([]);
    this.picked.emit(confluencePageId);
  }
}
