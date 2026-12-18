import { ChangeDetectionStrategy, Component, computed, inject, signal, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { BusinessWorkflowRead } from '../../core/models/business-workflow.model';
import { RequirementGroupRead } from '../../core/models/requirement-group.model';
import { WorkflowStep } from '../../core/models/workflow-step.model';
import { RequirementGroupService } from '../../core/services/requirement-group.service';
import { BoxArrowDiagramComponent } from '../diagram/box-arrow-diagram.component';
import { MultiPagePickerComponent } from '../multi-page-picker/multi-page-picker.component';

type TabId = 'diagram' | 'title' | 'objective' | 'actors' | 'trigger' | 'actions' | 'rules' | 'systems' | 'outcome';

@Component({
  selector: 'app-phase2-workspace',
  standalone: true,
  imports: [FormsModule, MultiPagePickerComponent, BoxArrowDiagramComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <!-- Assistant Header Box -->
      <div class="assistant-box">
        <div class="assistant-header-row">
          <div class="bot-avatar">
            <svg viewBox="0 0 100 100" class="bot-svg">
              <circle cx="50" cy="50" r="45" fill="#e0f2fe" />
              <!-- Beautiful flow-chart bot icon -->
              <rect x="35" y="22" width="30" height="20" rx="6" fill="#4f46e5" />
              <rect x="20" y="55" width="24" height="16" rx="4" fill="#0284c7" />
              <rect x="56" y="55" width="24" height="16" rx="4" fill="#0284c7" />
              <!-- Connectors -->
              <line x1="50" y1="42" x2="50" y2="48" stroke="#0284c7" stroke-width="4" />
              <line x1="50" y1="48" x2="32" y2="48" stroke="#0284c7" stroke-width="4" />
              <line x1="50" y1="48" x2="68" y2="48" stroke="#0284c7" stroke-width="4" />
              <line x1="32" y1="48" x2="32" y2="55" stroke="#0284c7" stroke-width="4" />
              <line x1="68" y1="48" x2="68" y2="55" stroke="#0284c7" stroke-width="4" />
              <!-- Eyes on main bot face -->
              <circle cx="44" cy="32" r="3.5" fill="#ffffff" />
              <circle cx="56" cy="32" r="3.5" fill="#ffffff" />
              <circle cx="44" cy="32" r="1.5" fill="#1e1b4b" />
              <circle cx="56" cy="32" r="1.5" fill="#1e1b4b" />
            </svg>
          </div>
          <div class="assistant-text-col">
            <h2 class="assistant-title">👋 Hi! I'm your Business Workflow Explainer Assistant</h2>
            <p class="assistant-desc">
              Let's see the bigger picture. Provide a name and select multiple Confluence pages to generate an end-to-end business workflow showing exactly which systems are involved and how they connect.
            </p>
          </div>
        </div>

        <!-- Interactive form styled cleanly -->
        <div class="assistant-form">
          <div class="form-row">
            <label class="field">
              <span class="field-label">Workflow Name</span>
              <input
                type="text"
                [ngModel]="name()"
                (ngModelChange)="name.set($event)"
                placeholder="e.g. Login Workflow"
                class="form-input"
              />
            </label>
          </div>

          <div class="form-row">
            <label class="field">
              <span class="field-label">Knowledge Source link</span>
              <div class="input-with-btn-row">
                <input
                  type="text"
                  [ngModel]="folderDraft()"
                  (ngModelChange)="folderDraft.set($event)"
                  (keydown.enter)="addFolderPath()"
                  placeholder="e.g. C:\SupriyaCGI\AI_Innovation\DIP Final\domain-intelligence-platform\requirements"
                  class="form-input flex-1"
                />
                <button 
                  type="button" 
                  class="add-btn" 
                  [disabled]="!folderDraft().trim()" 
                  (click)="addFolderPath()"
                >
                  Add
                </button>
              </div>
            </label>
          </div>

          <!-- Render added folder paths as links below the input text field -->
          @if (folderPaths().length) {
            <div class="folder-links-row fade-in">
              <span class="links-label">Added Links / Paths:</span>
              <ul class="chips-list">
                @for (path of folderPaths(); track path) {
                  <li class="chip-item">
                    @if (isUrl(path)) {
                      <a [href]="path" target="_blank" rel="noopener" class="chip-link">
                        🔗 Page ID: {{ getFolderPathDisplayText(path) }}
                      </a>
                    } @else {
                      <span class="chip-text">{{ path }}</span>
                    }
                    <button type="button" class="chip-remove-btn" (click)="removeFolderPath(path)" aria-label="Remove folder">×</button>
                  </li>
                }
              </ul>
            </div>
          }

          <button
            type="button"
            class="primary-btn"
            [disabled]="!canCreateGroup() || generating()"
            (click)="generateBusinessWorkflow()"
          >
            Generate Business Workflow
          </button>
        </div>
      </div>

      <!-- Animated Progress Area with High-Signal CLI Terminal Design -->
      @if (generating()) {
        <div class="results-container">
          <div class="progress-box">
            <h3 class="progress-title">✨ Generating your Business Workflow</h3>
            
            <div class="progress-steps">
              <!-- Step 1: Reading documents from Confluence folder link -->
              <div class="step-row" [class.completed]="progressPercent() >= 20" [class.active]="progressPercent() < 20">
                <span class="step-status-icon">{{ progressPercent() >= 20 ? '✓' : '⏳' }}</span>
                <span class="step-text">Reading documents from Confluence folder link</span>
              </div>

              <!-- Step 2: Identifying business processes -->
              <div class="step-row" 
                   [class.pending]="progressPercent() < 20"
                   [class.completed]="progressPercent() >= 40" 
                   [class.active]="progressPercent() >= 20 && progressPercent() < 40">
                <span class="step-status-icon">
                  @if (progressPercent() >= 40) { ✓ }
                  @else if (progressPercent() >= 20) { ⏳ }
                  @else { ○ }
                </span>
                <span class="step-text">Identifying business processes</span>
              </div>

              <!-- Step 3: Detecting systems and applications -->
              <div class="step-row" 
                   [class.pending]="progressPercent() < 40"
                   [class.completed]="progressPercent() >= 60" 
                   [class.active]="progressPercent() >= 40 && progressPercent() < 60">
                <span class="step-status-icon">
                  @if (progressPercent() >= 60) { ✓ }
                  @else if (progressPercent() >= 40) { ⏳ }
                  @else { ○ }
                </span>
                <span class="step-text">Detecting systems and applications</span>
              </div>

              <!-- Step 4: Understanding dependencies -->
              <div class="step-row" 
                   [class.pending]="progressPercent() < 60"
                   [class.completed]="progressPercent() >= 80" 
                   [class.active]="progressPercent() >= 60 && progressPercent() < 80">
                <span class="step-status-icon">
                  @if (progressPercent() >= 80) { ✓ }
                  @else if (progressPercent() >= 60) { ⏳ }
                  @else { ○ }
                </span>
                <span class="step-text">Understanding dependencies</span>
              </div>

              <!-- Step 5: Connecting end-to-end workflow -->
              <div class="step-row" 
                   [class.pending]="progressPercent() < 80"
                   [class.completed]="progressPercent() >= 95" 
                   [class.active]="progressPercent() >= 80 && progressPercent() < 95">
                <span class="step-status-icon">
                  @if (progressPercent() >= 95) { ✓ }
                  @else if (progressPercent() >= 80) { ⏳ }
                  @else { ○ }
                </span>
                <span class="step-text">Connecting end-to-end workflow...</span>
              </div>
            </div>

            <!-- Solid block progress bar matching the CLI aesthetic -->
            <div class="custom-progress-container">
              <div class="cli-progress-bar">
                <span class="blocks-filled">{{ getProgressBlocksFilled() }}</span>
                <span class="blocks-empty">{{ getProgressBlocksEmpty() }}</span>
                <span class="percent-label">{{ progressPercent() }}%</span>
              </div>
            </div>

            <!-- Bulb Tip Stats -->
            @if (progressPercent() === 100) {
              <div class="bulb-tip-box animated fade-in">
                <span class="bulb-icon">💡</span>
                <span class="bulb-text">Found {{ totalBusinessSteps() }} business steps and {{ totalSystemsInvolved() }} connected systems</span>
              </div>
            }
          </div>
        </div>
      }

      @if (error()) {
        <div class="results-container">
          <p class="error-msg">{{ error() }}</p>
        </div>
      }

      <!-- Generated End-to-End Workflow Diagram & Sequences with 8+1 Tabs -->
      @if (workflow(); as w) {
        @if (!generating()) {
          <div class="results-container workflow-result">
            <div class="tabs-bar">
              @for (tab of tabs; track tab.id) {
                <button
                  type="button"
                  class="tab-btn"
                  [class.active]="activeTab() === tab.id"
                  (click)="activeTab.set(tab.id)"
                >
                  {{ tab.label }}
                </button>
              }
            </div>

          <div class="tab-pane-content">
            @switch (activeTab()) {
              @case ('diagram') {
                <div class="workflow-header-row">
                  <span class="status-dot"></span>
                  <h2>End-to-End Business Process Flow</h2>
                </div>
                
                <div class="diagram-wrapper">
                  <app-box-arrow-diagram [steps]="diagramSteps()" />
                </div>

                <div class="sequences-section">
                  <h3>Workflow Sequences</h3>
                  <ul class="sequence-list">
                    @for (s of w.content.steps; track s.id) {
                      <li class="sequence-item">
                        <div class="step-num-badge">{{ $index + 1 }}</div>
                        <div class="step-details">
                          <div class="step-meta">
                            <span class="system-badge">{{ s.system }}</span>
                            <div class="sources-list">
                              <span class="sources-label">From page:</span>
                              @for (pageId of s.source_pages; track pageId) {
                                <span class="source-tag">{{ pageId }}</span>
                              }
                            </div>
                          </div>
                          <p class="step-action">{{ s.action }}</p>
                        </div>
                      </li>
                    }
                  </ul>
                </div>
              }

              @case ('title') {
                <div class="metadata-grid">
                  @for (meta of w.content.page_metadata ?? []; track meta.confluence_page_id) {
                    <div class="meta-card">
                      <div class="meta-card-header">
                        <span class="page-badge">Page: {{ meta.confluence_page_id }}</span>
                      </div>
                      <div class="meta-card-body">
                        <h4 class="meta-val-title">{{ meta.requirement_title }}</h4>
                      </div>
                    </div>
                  } @empty {
                    <p class="muted-text">No metadata generated.</p>
                  }
                </div>
              }

              @case ('objective') {
                <div class="metadata-grid">
                  @for (meta of w.content.page_metadata ?? []; track meta.confluence_page_id) {
                    <div class="meta-card">
                      <div class="meta-card-header">
                        <span class="page-badge">Page: {{ meta.confluence_page_id }}</span>
                        <h4>{{ meta.requirement_title }}</h4>
                      </div>
                      <div class="meta-card-body">
                        <p class="meta-paragraph">{{ meta.business_objective }}</p>
                      </div>
                    </div>
                  } @empty {
                    <p class="muted-text">No metadata generated.</p>
                  }
                </div>
              }

              @case ('actors') {
                <div class="metadata-grid">
                  @for (meta of w.content.page_metadata ?? []; track meta.confluence_page_id) {
                    <div class="meta-card">
                      <div class="meta-card-header">
                        <span class="page-badge">Page: {{ meta.confluence_page_id }}</span>
                        <h4>{{ meta.requirement_title }}</h4>
                      </div>
                      <div class="meta-card-body">
                        <ul class="meta-list">
                          @for (actor of meta.actors; track actor) {
                            <li class="meta-list-item">
                              <span class="list-bullet">•</span>
                              <span class="list-text">{{ actor }}</span>
                            </li>
                          }
                        </ul>
                      </div>
                    </div>
                  } @empty {
                    <p class="muted-text">No metadata generated.</p>
                  }
                </div>
              }

              @case ('trigger') {
                <div class="metadata-grid">
                  @for (meta of w.content.page_metadata ?? []; track meta.confluence_page_id) {
                    <div class="meta-card">
                      <div class="meta-card-header">
                        <span class="page-badge">Page: {{ meta.confluence_page_id }}</span>
                        <h4>{{ meta.requirement_title }}</h4>
                      </div>
                      <div class="meta-card-body">
                        <p class="meta-paragraph"><em>Trigger Event:</em> {{ meta.trigger }}</p>
                      </div>
                    </div>
                  } @empty {
                    <p class="muted-text">No metadata generated.</p>
                  }
                </div>
              }

              @case ('actions') {
                <div class="metadata-grid">
                  @for (meta of w.content.page_metadata ?? []; track meta.confluence_page_id) {
                    <div class="meta-card">
                      <div class="meta-card-header">
                        <span class="page-badge">Page: {{ meta.confluence_page_id }}</span>
                        <h4>{{ meta.requirement_title }}</h4>
                      </div>
                      <div class="meta-card-body">
                        <ul class="meta-list">
                          @for (action of meta.business_actions; track action) {
                            <li class="meta-list-item">
                              <span class="list-bullet">•</span>
                              <span class="list-text">{{ action }}</span>
                            </li>
                          }
                        </ul>
                      </div>
                    </div>
                  } @empty {
                    <p class="muted-text">No metadata generated.</p>
                  }
                </div>
              }

              @case ('rules') {
                <div class="metadata-grid">
                  @for (meta of w.content.page_metadata ?? []; track meta.confluence_page_id) {
                    <div class="meta-card">
                      <div class="meta-card-header">
                        <span class="page-badge">Page: {{ meta.confluence_page_id }}</span>
                        <h4>{{ meta.requirement_title }}</h4>
                      </div>
                      <div class="meta-card-body">
                        <ul class="meta-list">
                          @for (rule of meta.business_rules; track rule) {
                            <li class="meta-list-item rule-item">
                              <span class="rule-icon">⚙️</span>
                              <span class="list-text">{{ rule }}</span>
                            </li>
                          }
                        </ul>
                      </div>
                    </div>
                  } @empty {
                    <p class="muted-text">No metadata generated.</p>
                  }
                </div>
              }

              @case ('systems') {
                <div class="metadata-grid">
                  @for (meta of w.content.page_metadata ?? []; track meta.confluence_page_id) {
                    <div class="meta-card">
                      <div class="meta-card-header">
                        <span class="page-badge">Page: {{ meta.confluence_page_id }}</span>
                        <h4>{{ meta.requirement_title }}</h4>
                      </div>
                      <div class="meta-card-body">
                        <div class="systems-flex">
                          @for (sys of meta.systems_involved; track sys) {
                            <span class="sys-tag">{{ sys }}</span>
                          }
                        </div>
                      </div>
                    </div>
                  } @empty {
                    <p class="muted-text">No metadata generated.</p>
                  }
                </div>
              }

              @case ('outcome') {
                <div class="metadata-grid">
                  @for (meta of w.content.page_metadata ?? []; track meta.confluence_page_id) {
                    <div class="meta-card">
                      <div class="meta-card-header">
                        <span class="page-badge">Page: {{ meta.confluence_page_id }}</span>
                        <h4>{{ meta.requirement_title }}</h4>
                      </div>
                      <div class="meta-card-body">
                        <p class="meta-paragraph success-bg">✔️ {{ meta.expected_outcome }}</p>
                      </div>
                    </div>
                  } @empty {
                    <p class="muted-text">No metadata generated.</p>
                  }
                </div>
              }
            }
          </div>
        </div>
        }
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
    .assistant-box {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      width: 100%;
      gap: 1.25rem;
    }
    .assistant-header-row {
      display: flex;
      align-items: center;
      gap: 1rem;
      width: 100%;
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
    .assistant-text-col {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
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
    .assistant-form {
      display: flex;
      flex-direction: column;
      width: 100%;
      gap: 1rem;
      border-top: 1px solid var(--dip-border, #f1f5f9);
      padding-top: 1.25rem;
    }
    .form-row {
      display: flex;
      width: 100%;
      max-width: 36rem;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      width: 100%;
    }
    .field-label {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--dip-muted, #64748b);
      text-transform: none;
      letter-spacing: 0.05em;
    }
    .form-input {
      width: 100%;
      padding: 0.6rem 0.85rem;
      border: 1.5px solid var(--dip-border, #e2e8f0);
      border-radius: 8px;
      font: inherit;
      font-size: 0.95rem;
      color: var(--dip-text, #0f172a);
      outline: none;
      transition: all 0.2s ease-in-out;
    }
    .form-input:focus {
      border-color: var(--dip-accent, #4f46e5);
      box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.1);
    }
    .picker-section {
      width: 100%;
    }
    .primary-btn {
      align-self: flex-start;
      background: var(--dip-accent, #4f46e5);
      color: #ffffff;
      font-weight: 600;
      font-size: 0.9rem;
      padding: 0.6rem 1.25rem;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .primary-btn:hover:not(:disabled) {
      background: #4338ca;
    }
    .primary-btn:disabled {
      background: #cbd5e1;
      color: #94a3b8;
      cursor: not-allowed;
    }
    .results-container {
      margin-top: 1.25rem;
      padding-top: 1.25rem;
      border-top: 1px solid var(--dip-border, #e2e8f0);
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .progress {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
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
    .status {
      color: var(--dip-muted, #64748b);
      margin: 0;
      font-size: 0.9rem;
    }
    .error-msg {
      color: var(--dip-error, #b91c1c);
      margin: 0;
      font-size: 0.9rem;
    }
    .group-card {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 1.25rem;
    }
    .group-header {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .group-header h2 {
      margin: 0;
      font-size: 1.2rem;
      color: var(--dip-text, #0f172a);
    }
    .badge-accent {
      align-self: flex-start;
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 0.15rem 0.45rem;
      border-radius: 4px;
      background: #e0f2fe;
      color: #0369a1;
    }
    .muted-info {
      font-size: 0.85rem;
      color: var(--dip-muted, #64748b);
      margin: 0;
    }
    .pages-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .page-item {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.9rem;
      color: var(--dip-text, #334155);
    }
    .file-icon {
      width: 16px;
      height: 16px;
      color: #94a3b8;
    }
    .page-confluence-id {
      color: var(--dip-muted, #64748b);
      font-size: 0.8rem;
    }
    .generate-btn {
      align-self: flex-start;
      background: #0284c7;
      color: #ffffff;
      font-weight: 600;
      font-size: 0.9rem;
      padding: 0.55rem 1.2rem;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      margin-top: 0.5rem;
      transition: background 0.15s ease;
    }
    .generate-btn:hover {
      background: #0369a1;
    }
    .workflow-result {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .tabs-bar {
      display: flex;
      gap: 0.25rem;
      border-bottom: 1px solid var(--dip-border, #e2e8f0);
      margin-bottom: 1rem;
      flex-wrap: wrap;
      width: 100%;
    }
    .tab-btn {
      padding: 0.5rem 1rem;
      border: none;
      background: none;
      cursor: pointer;
      font: inherit;
      color: var(--dip-muted, #64748b);
      transition: all 0.2s ease-in-out;
    }
    .tab-btn:hover {
      color: var(--dip-text, #0f172a);
    }
    .tab-btn.active {
      border-bottom: 2px solid var(--dip-accent, #4f46e5);
      color: var(--dip-text, #0f172a);
      font-weight: 600;
      border-radius: 0;
    }
    .tab-pane-content {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      width: 100%;
    }
    .workflow-header-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .workflow-header-row h2 {
      margin: 0;
      font-size: 1.2rem;
      color: var(--dip-text, #0f172a);
    }
    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #10b981;
    }
    .diagram-wrapper {
      background: #ffffff;
      border: 1px solid var(--dip-border, #e2e8f0);
      border-radius: 8px;
      padding: 1rem;
    }
    .sequences-section {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .sequences-section h3 {
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
      color: var(--dip-text, #1e293b);
    }
    .sequence-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .sequence-item {
      display: flex;
      align-items: flex-start;
      gap: 0.85rem;
      padding: 0.85rem;
      background: #f8fafc;
      border: 1px solid #f1f5f9;
      border-radius: 8px;
    }
    .step-num-badge {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: #4f46e5;
      color: #ffffff;
      font-size: 0.8rem;
      font-weight: 700;
      flex-shrink: 0;
    }
    .step-details {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      flex: 1;
    }
    .step-meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
    }
    .system-badge {
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      padding: 0.15rem 0.5rem;
      border-radius: 4px;
      background: #eef2ff;
      color: #4f46e5;
    }
    .sources-list {
      display: flex;
      align-items: center;
      gap: 0.3rem;
    }
    .sources-label {
      font-size: 0.75rem;
      color: var(--dip-muted, #64748b);
    }
    .source-tag {
      font-size: 0.68rem;
      font-family: ui-monospace, monospace;
      padding: 0.1rem 0.4rem;
      border-radius: 999px;
      border: 1px solid var(--dip-border, #e2e8f0);
      background: #ffffff;
      color: var(--dip-muted, #64748b);
    }
    .step-action {
      margin: 0;
      font-size: 0.92rem;
      color: var(--dip-text, #1e293b);
      line-height: 1.45;
    }
    .metadata-grid {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      width: 100%;
    }
    .meta-card {
      background: #ffffff;
      border: 1px solid var(--dip-border, #e2e8f0);
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }
    .meta-card-header {
      background: #f8fafc;
      padding: 0.75rem 1rem;
      border-bottom: 1px solid var(--dip-border, #e2e8f0);
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .meta-card-header h4 {
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
      color: var(--dip-text, #0f172a);
    }
    .page-badge {
      align-self: flex-start;
      font-size: 0.68rem;
      font-weight: 700;
      color: var(--dip-accent, #4f46e5);
      background: #eef2ff;
      padding: 0.1rem 0.4rem;
      border-radius: 4px;
      text-transform: uppercase;
    }
    .meta-card-body {
      padding: 1rem;
    }
    .meta-val-title {
      margin: 0;
      font-size: 1.15rem;
      font-weight: 700;
      color: var(--dip-text, #0f172a);
    }
    .meta-paragraph {
      margin: 0;
      font-size: 0.92rem;
      color: var(--dip-text, #334155);
      line-height: 1.5;
    }
    .meta-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .meta-list-item {
      display: flex;
      align-items: flex-start;
      gap: 0.5rem;
    }
    .list-bullet {
      color: var(--dip-accent, #4f46e5);
      font-weight: 700;
    }
    .list-text {
      font-size: 0.92rem;
      color: var(--dip-text, #334155);
      line-height: 1.45;
    }
    .rule-item {
      display: flex;
      align-items: flex-start;
      gap: 0.5rem;
      background: #faf5ff;
      border: 1px solid #f3e8ff;
      padding: 0.5rem 0.75rem;
      border-radius: 6px;
    }
    .rule-icon {
      flex-shrink: 0;
    }
    .systems-flex {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .sys-tag {
      font-size: 0.75rem;
      font-weight: 600;
      color: #0369a1;
      background: #e0f2fe;
      border: 1px solid #bae6fd;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
    }
    .success-bg {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      color: #166534;
      padding: 0.75rem 1rem;
      border-radius: 6px;
    }
    .muted-text {
      color: var(--dip-muted, #64748b);
      font-size: 0.9rem;
    }
    .progress-box {
      background: #0f172a; /* Slate 900 for dark console feel */
      color: #f8fafc; /* Slate 50 for clean text */
      border-radius: 8px;
      padding: 1.5rem;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
      margin-top: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
      border: 1px solid #1e293b;
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06);
    }
    .progress-title {
      font-size: 1rem;
      font-weight: 700;
      color: #38bdf8; /* Sky 400 */
      margin: 0;
    }
    .progress-steps {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .step-row {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      font-size: 0.9rem;
      transition: all 0.2s ease;
    }
    .step-row.pending {
      color: #475569; /* Slate 600 */
    }
    .step-row.active {
      color: #e2e8f0; /* Slate 200 */
    }
    .step-row.completed {
      color: #34d399; /* Emerald 400 */
    }
    .step-status-icon {
      width: 20px;
      display: inline-block;
      text-align: center;
      font-weight: bold;
    }
    .step-row.active .step-status-icon {
      animation: pulse-spin 1.5s infinite;
      color: #fbbf24; /* Amber 400 */
    }
    @keyframes pulse-spin {
      0% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.1); opacity: 0.7; }
      100% { transform: scale(1); opacity: 1; }
    }
    .custom-progress-container {
      margin: 0.5rem 0;
      padding-left: 1.75rem;
    }
    .cli-progress-bar {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 1rem;
      letter-spacing: 0.05em;
    }
    .blocks-filled {
      color: #38bdf8; /* Sky 400 */
    }
    .blocks-empty {
      color: #334155; /* Slate 700 */
    }
    .percent-label {
      color: #38bdf8;
      font-weight: 700;
      min-width: 3.5rem;
    }
    .bulb-tip-box {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      background: #1e293b; /* Slate 800 */
      border-left: 4px solid #facc15; /* Yellow 400 */
      padding: 0.75rem 1rem;
      border-radius: 4px;
      margin-top: 0.5rem;
    }
    .bulb-icon {
      font-size: 1.1rem;
    }
    .bulb-text {
      color: #f1f5f9;
      font-size: 0.88rem;
    }
    .fade-in {
      animation: fadeIn 0.3s ease-out;
    }
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .source-type-selector {
      display: flex;
      gap: 0.5rem;
      background: #f1f5f9;
      padding: 0.25rem;
      border-radius: 8px;
      margin-bottom: 1rem;
      width: fit-content;
    }
    .selector-btn {
      padding: 0.4rem 0.85rem;
      border: none;
      background: none;
      border-radius: 6px;
      font-size: 0.85rem;
      font-weight: 600;
      color: #64748b;
      cursor: pointer;
      transition: all 0.15s ease-in-out;
    }
    .selector-btn:hover {
      color: #0f172a;
    }
    .selector-btn.active {
      background: #ffffff;
      color: #0f172a;
      box-shadow: 0 1px 3px rgba(0,0,0,0.08);
    }
    .separator-row {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin: 0.5rem 0;
      width: 100%;
    }
    .separator-line {
      flex: 1;
      height: 1px;
      background: var(--dip-border, #e2e8f0);
    }
    .separator-text {
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--dip-muted, #94a3b8);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .input-with-btn-row {
      display: flex;
      gap: 0.5rem;
      width: 100%;
    }
    .add-btn {
      padding: 0.5rem 1.25rem;
      border: 1px solid var(--dip-accent, #4f46e5);
      background: var(--dip-accent, #4f46e5);
      color: #ffffff;
      border-radius: 6px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease-in-out;
    }
    .add-btn:hover {
      background: #4338ca;
      border-color: #4338ca;
    }
    .add-btn:disabled {
      background: #e2e8f0;
      border-color: #e2e8f0;
      color: #94a3b8;
      cursor: not-allowed;
    }
    .chips-list {
      list-style: none;
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 0.5rem 0 0 0;
      padding: 0;
    }
    .chip-item {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      padding: 0.35rem 0.6rem 0.35rem 0.85rem;
      border-radius: 9999px;
      font-size: 0.82rem;
      font-family: ui-monospace, monospace;
      color: #334155;
    }
    .chip-remove-btn {
      border: none;
      background: none;
      cursor: pointer;
      font-size: 1.1rem;
      line-height: 1;
      padding: 0;
      color: #64748b;
      display: flex;
      align-items: center;
    }
    .chip-remove-btn:hover {
      color: #ef4444;
    }
    .folder-links-row {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      width: 100%;
      max-width: 36rem;
      margin-top: -0.25rem;
    }
    .links-label {
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--dip-muted, #64748b);
    }
    .chip-link {
      color: var(--dip-accent, #4f46e5);
      text-decoration: underline;
      font-weight: 600;
      transition: color 0.15s ease-in-out;
    }
    .chip-link:hover {
      color: #4338ca;
    }
  `,
})
export class Phase2WorkspaceComponent implements OnDestroy {
  private readonly requirementGroupService = inject(RequirementGroupService);

  readonly name = signal('');
  readonly folderDraft = signal('');
  readonly folderPaths = signal<string[]>([]);
  readonly group = signal<RequirementGroupRead | null>(null);
  readonly workflow = signal<BusinessWorkflowRead | null>(null);
  readonly generating = signal(false);
  readonly error = signal<string | null>(null);

  readonly activeTab = signal<TabId>('diagram');

  readonly tabs: { id: TabId; label: string }[] = [
    { id: 'diagram', label: 'Workflow Diagram' },
    { id: 'title', label: 'Requirement Title' },
    { id: 'objective', label: 'Business Objective' },
    { id: 'actors', label: 'Users' },
    { id: 'trigger', label: 'Trigger' },
    { id: 'actions', label: 'Business Actions' },
    { id: 'rules', label: 'Business Rules' },
    { id: 'systems', label: 'Systems Involved' },
    { id: 'outcome', label: 'Expected Outcome' },
  ];

  // Progress simulation fields
  readonly progressPercent = signal(0);
  private timerId?: any;

  readonly canCreateGroup = computed(() => {
    return this.name().trim().length > 0 && this.folderPaths().length > 0;
  });

  addFolderPath(): void {
    const val = this.folderDraft().trim();
    if (val && !this.folderPaths().includes(val)) {
      this.folderPaths.update((paths) => [...paths, val]);
    }
    this.folderDraft.set('');
  }

  removeFolderPath(path: string): void {
    this.folderPaths.update((paths) => paths.filter((p) => p !== path));
  }

  getFolderPathDisplayText(path: string): string {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      const match = /(?:pages|folder|pageId[=/])(\d+)/.exec(path);
      if (match) return match[1];
      const matchEnd = /\/(\d+)\/?$/.exec(path);
      if (matchEnd) return matchEnd[1];
      return 'Confluence Link';
    }
    return path;
  }

  isUrl(path: string): boolean {
    return path.startsWith('http://') || path.startsWith('https://');
  }

  readonly diagramSteps = computed<WorkflowStep[]>(() =>
    (this.workflow()?.content.steps ?? []).map((s) => ({
      id: s.id,
      label: s.action,
      next: s.next,
    }))
  );

  readonly totalBusinessSteps = computed(() => this.workflow()?.content.steps.length ?? 0);

  readonly totalSystemsInvolved = computed(() => {
    const steps = this.workflow()?.content.steps ?? [];
    const systems = new Set(steps.map((s) => s.system).filter(Boolean));
    return systems.size;
  });

  ngOnDestroy(): void {
    this.stopSimulation();
  }

  getProgressBlocksFilled(): string {
    const totalChars = 24;
    const filledCount = Math.round((this.progressPercent() / 100) * totalChars);
    return '█'.repeat(filledCount);
  }

  getProgressBlocksEmpty(): string {
    const totalChars = 24;
    const filledCount = Math.round((this.progressPercent() / 100) * totalChars);
    return '░'.repeat(totalChars - filledCount);
  }

  generateBusinessWorkflow(): void {
    if (!this.canCreateGroup() || this.generating()) return;

    this.generating.set(true);
    this.error.set(null);
    this.group.set(null);
    this.workflow.set(null);

    this.progressPercent.set(0);
    this.startSimulation();

    const nameVal = this.name().trim();
    const folderPathsVal = this.folderPaths();

    this.requirementGroupService.create(nameVal, [], folderPathsVal).subscribe({
      next: (group) => {
        this.group.set(group);
        this.requirementGroupService.generate(group.id).subscribe({
          next: (workflow) => {
            this.finishSimulation(workflow);
          },
          error: (err) => {
            this.stopSimulation();
            this.generating.set(false);
            const msg = err?.error?.detail || 'Failed to generate the business workflow. Please try again.';
            this.error.set(msg);
          },
        });
      },
      error: (err) => {
        this.stopSimulation();
        this.generating.set(false);
        const msg = err?.error?.detail || 'Failed to fetch/create requirement group. Check Confluence folder link / path.';
        this.error.set(msg);
      },
    });
  }

  private startSimulation(): void {
    this.stopSimulation();
    this.progressPercent.set(0);

    this.timerId = window.setInterval(() => {
      const current = this.progressPercent();
      if (current < 95) {
        const inc = Math.floor(Math.random() * 5) + 2;
        this.progressPercent.set(Math.min(95, current + inc));
      }
    }, 450);
  }

  private stopSimulation(): void {
    if (this.timerId) {
      window.clearInterval(this.timerId);
      this.timerId = undefined;
    }
  }

  private finishSimulation(workflow: BusinessWorkflowRead): void {
    this.stopSimulation();

    // Set workflow immediately so computed properties (totalBusinessSteps, totalSystemsInvolved)
    // are calculated and displayed correctly in the 100% completed progress bulb tip!
    this.workflow.set(workflow);

    // Fast-forward progress bar to 100% smoothly
    this.timerId = window.setInterval(() => {
      const current = this.progressPercent();
      if (current < 100) {
        this.progressPercent.set(Math.min(100, current + 10));
      } else {
        this.stopSimulation();
        // Wait 1.5 seconds to show the 100% completed progress and the stats bulb tip
        // before switching to the final result tab view.
        window.setTimeout(() => {
          this.generating.set(false);
        }, 1500);
      }
    }, 80);
  }
}
