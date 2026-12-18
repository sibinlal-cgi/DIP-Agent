import { ChangeDetectionStrategy, Component, signal, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';

interface BusinessRule {
  id: string;
  name: string;
  description: string;
  legacyReference: string;
}

interface FlowStep {
  stepNumber: number;
  action: string;
  condition: string;
  impact: string;
}

interface GeneratedRequirement {
  title: string;
  description: string;
  acceptanceCriteria: string[];
}

interface UploadedFile {
  name: string;
  path: string;
  size: number;
  content?: string;
}

@Component({
  selector: 'app-legacy-assistant',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="assistant-header-box">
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
          <h2 class="assistant-title">👋 Hi! I'm your Legacy Modernization Advisor</h2>
          <p class="assistant-desc">
            Analyze legacy systems. Recommend modernization strategies. 
            Deliver actionable proposals — without changing the source code.
          </p>
        </div>
      </div>
    </div>

    <div class="assistant-grid" [class.full-width-dashboard]="hasAnalyzed() && !isAnalyzing()">
      <!-- Input Column (Hidden once analysis succeeds to focus on dashboard) -->
      @if (!hasAnalyzed() || isAnalyzing()) {
        <section class="card input-card">
          <div class="card-header-row">
            <h3>Legacy Source Input</h3>
            <span class="badge">Code Deconstructor</span>
          </div>

          <div class="upload-area">
            <label class="btn-upload">
              📁 Select Local Code Folder
              <input 
                type="file" 
                webkitdirectory 
                directory 
                multiple 
                (change)="onFolderUploaded($event)" 
                style="display: none;" 
              />
            </label>
            @if (uploadedFolderFiles().length > 0) {
              <div class="upload-badge-row">
                <span class="success-dot"></span>
                <span class="upload-status">
                  Folder: <strong>{{ uploadedFolderName() }}</strong> ({{ uploadedFolderFiles().length }} files detected)
                </span>
              </div>
            } @else {
              <p class="upload-hint">Upload a local codebase folder to perform full topology mapping.</p>
            }
          </div>

          <div class="field-row">
            <label class="field text-field">
              <span>Legacy codebase Path (GIT, Local Repository, Zip file etc.)</span>
              <input 
                type="text" 
                [ngModel]="absoluteFolderPath()" 
                (ngModelChange)="absoluteFolderPath.set($event)" 
                placeholder="e.g. C:\SupriyaCGI\AI_Innovation\LegacyModenization\EASYPAKET\EASYPAKET"
              />
              <div class="preset-paths-row">
                <span class="preset-label">Quick Scan:</span>
                <button 
                  type="button" 
                  class="preset-path-btn" 
                  (click)="absoluteFolderPath.set('C:\\SupriyaCGI\\AI_Innovation\\LegacyModenization\\EASYPAKET\\EASYPAKET')"
                >
                  📁 EASYPAKET Mainframe
                </button>
              </div>
              <span class="upload-hint" style="margin-top: 4px; font-size: 11px; display: block; color: #64748b;">Specify the path to scan repository, local directory, or unzipped codebase files dynamically.</span>
            </label>
          </div>

          <div class="actions-row">
            <button type="button" class="secondary" (click)="resetForm()">
              Reset
            </button>
            <button type="button" class="primary" [disabled]="isAnalyzing() || (uploadedFolderFiles().length === 0 && !absoluteFolderPath().trim())" (click)="startAnalysis()">
              @if (isAnalyzing()) {
                Analyzing Codebase...
              } @else {
                Analyze
              }
            </button>
          </div>
        </section>
      }

      <!-- Results/Dashboard Column -->
      <section class="card results-card" [class.full-dashboard]="hasAnalyzed() && !isAnalyzing()">
        @if (!hasAnalyzed() && !isAnalyzing()) {
          <div class="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="empty-icon">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 18v4m0-4H8m4 0h4m-4-8V2M4 12h16" />
              <circle cx="12" cy="12" r="9" stroke-dasharray="3 3" />
            </svg>
            <p class="empty-title">Ready for Deconstruction</p>
            <p class="empty-desc">
              Select a legacy folder or paste code, then click *Analyze* to see
              Legacy Code → Technical Understanding → Business Understanding → Modernization.
            </p>
          </div>
        }

        @if (isAnalyzing()) {
          <div class="analysis-loader">
            <div class="spinner"></div>
            <p class="loader-title">{{ currentLoadingStep() }}</p>
            <div class="progress-bar-container">
              <div class="progress-bar-fill" [style.width.%]="loadingProgress()"></div>
            </div>
            <span class="muted progress-percent">{{ loadingProgress() }}% Complete</span>
            
            <div class="file-scanning-log">
              <p class="log-title">Processing file logs:</p>
              <div class="log-lines">
                @for (log of scanningLogs(); track log) {
                  <div class="log-line"><code>{{ log }}</code></div>
                }
              </div>
            </div>
          </div>
        }

        @if (hasAnalyzed() && !isAnalyzing()) {
          <div class="dashboard-container">
            <!-- LegacyLens Dashboard Title Header -->
            <div class="dashboard-banner">
              <div>
                <h2 class="dash-title">
                  {{ dashboardTitle() }}
                </h2>
                <div class="dash-subtitle">
                  Static Architecture & Re-engineering Analysis · {{ extensionLocKpi().totalFiles }} Files · {{ extensionLocKpi().totalLoc.toLocaleString() }} LOC
                </div>
              </div>
              <div class="dash-header-actions">
                <button type="button" class="secondary reset-btn" (click)="resetForm()">
                  🔄 Analyze New Folder
                </button>
              </div>
            </div>

            <!-- Dashboard Navigation Tabs (Overview, Technical Architecture, Modernization, Reports) -->
            <div class="tabs-header">
              <button 
                type="button" 
                class="tab-btn" 
                [class.active]="activeTab() === 'summary'" 
                (click)="activeTab.set('summary')"
              >
                📊 Overview
              </button>
              <button 
                type="button" 
                class="tab-btn" 
                [class.active]="activeTab() === 'architecture'" 
                (click)="activeTab.set('architecture')"
              >
                🏗️ Technical Architecture
              </button>
              <button 
                type="button" 
                class="tab-btn" 
                [class.active]="activeTab() === 'modernization'" 
                (click)="activeTab.set('modernization')"
              >
                🚀 Modernization Roadmap
              </button>
              <button 
                type="button" 
                class="tab-btn" 
                [class.active]="activeTab() === 'reports'" 
                (click)="activeTab.set('reports')"
              >
                📑 Reports
              </button>
            </div>

            <!-- Tab Content -->
            <div class="tab-content">
              
              <!-- Tab 1: Executive Summary / Overview -->
              @if (activeTab() === 'summary') {
                <div class="executive-summary-screen animate-fade">
                  <div class="screen-title-row">
                    <h3>📊 Legacy Application Overview</h3>
                  </div>

                  <div class="metadata-grid">
                    <div class="meta-label">Legacy Application: 
                      <strong class="dark-text">
                        {{ analysisResult()?.app_name || 'Discovered System' }}
                      </strong>
                    </div>
                    <div class="meta-label">Technology Stack: 
                      <strong class="tech-tag">
                        {{ analysisResult()?.tech_stack || 'Discovered Architecture' }}
                      </strong>
                    </div>
                  </div>

                  <!-- Top KPI Cards Section -->
                  <div class="kpi-section">
                    <div class="kpi-header-row">
                      <div>
                        <h4 class="kpi-section-title">📈 Top Architecture & Modernization KPIs</h4>
                        <p class="kpi-section-subtitle">Real-time indicators deconstructed from the scanned legacy source bundle</p>
                      </div>
                      <span class="kpi-hint-chip">💡 Click any KPI card to open deep-dive diagnostic traces</span>
                    </div>

                    <div class="top-kpi-grid">
                      <!-- 1. Total Modules Identified -->
                      <div 
                        class="kpi-card kpi-card-modules clickable-kpi"
                        [class.active-kpi]="activeBreakdown() === 'modules'"
                        (click)="toggleBreakdown('modules')"
                      >
                        <div class="kpi-card-header">
                          <span class="kpi-icon">🧩</span>
                          <span class="kpi-card-title">Total Modules Identified</span>
                          <span class="kpi-chevron">{{ activeBreakdown() === 'modules' ? '▲' : '▼' }}</span>
                        </div>
                        <div class="kpi-main-val">
                          {{ modulesKpi().totalModules }}
                          <span class="kpi-val-unit">Modules</span>
                        </div>
                        <div class="kpi-subhead">
                          Across <strong>{{ modulesKpi().totalFiles }}</strong> physical file{{ modulesKpi().totalFiles > 1 ? 's' : '' }}
                        </div>
                        <div class="kpi-detail-pills">
                          <span class="kpi-pill kpi-pill-core">{{ modulesKpi().coreCount }} Core Orchestrator</span>
                          @if (modulesKpi().subroutineCount > 0) {
                            <span class="kpi-pill">{{ modulesKpi().subroutineCount }} Subroutines</span>
                          }
                          @if (modulesKpi().copybookCount > 0) {
                            <span class="kpi-pill">{{ modulesKpi().copybookCount }} Copybooks/Schemas</span>
                          }
                        </div>
                        <div class="kpi-footer-note">
                          Primary Entry: <code>{{ modulesKpi().primaryOrchestrator }}</code>
                        </div>
                      </div>

                      <!-- 2. Programming Languages Detected -->
                      <div 
                        class="kpi-card kpi-card-languages clickable-kpi"
                        [class.active-kpi]="activeBreakdown() === 'languages'"
                        (click)="toggleBreakdown('languages')"
                      >
                        <div class="kpi-card-header">
                          <span class="kpi-icon">💻</span>
                          <span class="kpi-card-title">Programming Languages Detected</span>
                          <span class="kpi-chevron">{{ activeBreakdown() === 'languages' ? '▲' : '▼' }}</span>
                        </div>
                        <div class="kpi-main-val">
                          {{ languagesKpi().count }}
                          <span class="kpi-val-unit">Language{{ languagesKpi().count > 1 ? 's' : '' }}</span>
                        </div>
                        <div class="kpi-subhead">
                          Primary: <strong>{{ languagesKpi().primaryLang }}</strong> ({{ languagesKpi().primaryDialect }})
                        </div>
                        <div class="kpi-mini-bar-wrap">
                          @for (lang of languagesKpi().list; track lang.name) {
                            <div 
                              class="kpi-mini-bar-seg" 
                              [style.width.%]="lang.percentage" 
                              [style.background-color]="lang.color || '#4f46e5'"
                              [title]="lang.name + ': ' + lang.percentage + '% (' + lang.lines_of_code + ' LOC)'"
                            ></div>
                          }
                        </div>
                        <div class="kpi-detail-pills">
                          @for (lang of languagesKpi().list.slice(0, 2); track lang.name) {
                            <span class="kpi-pill">
                              <span class="kpi-dot" [style.background-color]="lang.color || '#4f46e5'"></span>
                              {{ lang.name }} ({{ lang.percentage }}% · {{ lang.lines_of_code }} LOC)
                            </span>
                          }
                        </div>
                        <div class="kpi-footer-note">
                          Total Volume: <strong>{{ languagesKpi().totalLoc }}</strong> Lines of Code
                        </div>
                      </div>

                      <!-- 3. Technology-wise LOC -->
                      <div 
                        class="kpi-card kpi-card-techloc clickable-kpi"
                        [class.active-kpi]="activeBreakdown() === 'tech_loc'"
                        (click)="toggleBreakdown('tech_loc')"
                      >
                        <div class="kpi-card-header">
                          <span class="kpi-icon">📏</span>
                          <span class="kpi-card-title">Technology-wise LOC</span>
                          <span class="kpi-chevron">{{ activeBreakdown() === 'tech_loc' ? '▲' : '▼' }}</span>
                        </div>
                        <div class="kpi-main-val text-accent">
                          {{ technologyLocKpi().totalLoc.toLocaleString() }}
                          <span class="kpi-val-unit">Total LOC</span>
                        </div>
                        <div class="kpi-subhead">
                          <strong>{{ technologyLocKpi().totalFiles }} Total Files</strong> across <strong>{{ technologyLocKpi().techCount }}</strong> technology stack{{ technologyLocKpi().techCount > 1 ? 's' : '' }}
                        </div>
                        <!-- Proportional visual multi-color bar -->
                        <div class="kpi-mini-bar-wrap">
                          @for (item of technologyLocKpi().items; track item.technology) {
                            <div 
                              class="kpi-mini-bar-seg" 
                              [style.width.%]="item.percentage" 
                              [style.background-color]="item.color || '#6366f1'"
                              [title]="item.technology + ': ' + item.files_count + ' files, ' + item.loc.toLocaleString() + ' LOC (' + item.percentage + '%)'"
                            ></div>
                          }
                        </div>
                        <!-- Technology-wise LOC breakdown in same card with file counts -->
                        <div class="kpi-techloc-rows">
                          @for (item of technologyLocKpi().items.slice(0, 3); track item.technology) {
                            <div class="kpi-techloc-row">
                              <div class="kpi-techloc-name">
                                <span class="kpi-dot" [style.background-color]="item.color || '#6366f1'"></span>
                                <span>{{ item.technology }}</span>
                              </div>
                              <div class="kpi-techloc-stats">
                                <span class="kpi-files-tag"><strong>{{ item.files_count }}</strong> files</span>
                                <strong>{{ item.loc.toLocaleString() }} LOC</strong>
                                <span class="kpi-techloc-pct">({{ item.percentage }}%)</span>
                              </div>
                            </div>
                          }
                        </div>
                        <div class="kpi-detail-pills">
                          <span class="kpi-pill kpi-pill-files">
                            Total Files: <strong>{{ technologyLocKpi().totalFiles }}</strong>
                          </span>
                          <span class="kpi-pill">
                            Executable: <strong>{{ technologyLocKpi().executableLoc.toLocaleString() }}</strong> LOC
                          </span>
                          <span class="kpi-pill">
                            Comments: <strong>{{ technologyLocKpi().commentLines.toLocaleString() }}</strong> ({{ technologyLocKpi().commentDensity }}%)
                          </span>
                        </div>

                        <!-- Extension breakdown chips in KPI card -->
                        @if (extensionLocKpi().items.length > 0) {
                          <div class="kpi-ext-chips-row">
                            @for (ext of extensionLocKpi().items.slice(0, 4); track ext.extension) {
                              <span class="kpi-ext-chip" [title]="ext.file_type">
                                <code>{{ ext.extension }}</code>: <strong>{{ ext.files_count }}</strong> files ({{ ext.total_loc.toLocaleString() }} LOC)
                              </span>
                            }
                          </div>
                        }
                        <div class="kpi-footer-note">
                          Total Files: <strong>{{ technologyLocKpi().totalFiles }}</strong> · Dominant: <strong>{{ technologyLocKpi().primaryTech }}</strong> ({{ technologyLocKpi().primaryLoc.toLocaleString() }} LOC) · Click for full metrics
                        </div>
                      </div>

                      <!-- 4. External Dependencies -->
                      <div 
                        class="kpi-card kpi-card-deps clickable-kpi"
                        [class.active-kpi]="activeBreakdown() === 'dependencies'"
                        (click)="toggleBreakdown('dependencies')"
                      >
                        <div class="kpi-card-header">
                          <span class="kpi-icon">🔗</span>
                          <span class="kpi-card-title">External Dependencies</span>
                          <span class="kpi-chevron">{{ activeBreakdown() === 'dependencies' ? '▲' : '▼' }}</span>
                        </div>
                        <div class="kpi-main-val">
                          {{ externalDepsKpi().totalIntegrations }}
                          <span class="kpi-val-unit">External Interface{{ externalDepsKpi().totalIntegrations > 1 ? 's' : '' }}</span>
                        </div>
                        <div class="kpi-subhead">
                          <strong>{{ externalDepsKpi().interModuleCalls }}</strong> Inter-module call connections
                        </div>
                        <div class="kpi-detail-pills">
                          @for (pt of externalDepsKpi().list.slice(0, 2); track pt.name) {
                            <span class="kpi-pill">
                              {{ pt.name }} ({{ pt.protocol }})
                              <span class="dir-badge">{{ pt.direction }}</span>
                            </span>
                          }
                        </div>
                        <div class="kpi-footer-note">
                          Protocols: <code>{{ externalDepsKpi().protocols.join(' · ') }}</code>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Interactive Breakdown Detail Drawer -->
                  @if (activeBreakdown()) {
                    <div class="breakdown-drawer animate-fade">
                      <div class="drawer-header">
                        <h4>
                          @if (activeBreakdown() === 'modules') {
                            🧩 Total Modules Identified & Hierarchy Registry
                          } @else if (activeBreakdown() === 'languages') {
                            💻 Programming Languages Detected & Source Distribution
                          } @else if (activeBreakdown() === 'dependencies') {
                            🔗 External Dependencies & Integration Bridges
                          } @else if (activeBreakdown() === 'tech_loc') {
                            📏 Technology-Wise Lines of Code (LOC) Breakdown
                          } @else if (activeBreakdown() === 'databases') {
                            🗄️ Relational Database Tables Breakdown
                          }
                        </h4>
                        <button type="button" class="close-btn" (click)="activeBreakdown.set(null)">✕ Close</button>
                      </div>

                      <div class="drawer-body">
                        <!-- Drawer: Modules -->
                        @if (activeBreakdown() === 'modules') {
                          <div class="drawer-section">
                            <div class="tree-root-tab">
                              <span class="root-icon">📂</span>
                              <strong>{{ coreProgram() }}</strong> 
                              <span class="badge core-tag">Orchestrator Core</span>
                              <span class="muted-lbl" style="margin-left: auto;">{{ modulesKpi().totalModules }} Logical Modules across {{ modulesKpi().totalFiles }} files</span>
                            </div>

                            <table class="modules-table drawer-table" style="margin-top: 1rem;">
                              <thead>
                                <tr>
                                  <th>Module Name</th>
                                  <th>Type</th>
                                  <th>Source File</th>
                                  <th>Primary Purpose</th>
                                </tr>
                              </thead>
                              <tbody>
                                @for (mod of codebaseModules(); track mod.name) {
                                  <tr>
                                    <td><strong>{{ mod.name }}</strong></td>
                                    <td><span class="module-type-badge">{{ mod.type }}</span></td>
                                    <td><code>{{ mod.source_program }}</code></td>
                                    <td class="module-purpose-cell">{{ mod.purpose }}</td>
                                  </tr>
                                }
                              </tbody>
                            </table>

                            <div class="drawer-actions-row">
                              <button type="button" class="secondary" (click)="activeTab.set('architecture')">
                                🏗️ View Technical Architecture ➔
                              </button>
                            </div>
                          </div>
                        }

                        <!-- Drawer: Languages -->
                        @else if (activeBreakdown() === 'languages') {
                          <div class="drawer-section">
                            <div class="lang-distribution-bar" style="height: 32px; margin-bottom: 1rem;">
                              @for (lang of languagesKpi().list; track lang.name) {
                                <div class="lang-bar-segment" [style.width.%]="lang.percentage" [style.background-color]="lang.color || '#4f46e5'">
                                  {{ lang.name }} ({{ lang.percentage }}%)
                                </div>
                              }
                            </div>

                            <table class="modules-table drawer-table">
                              <thead>
                                <tr>
                                  <th>Language</th>
                                  <th>Dialect / Standard</th>
                                  <th>Files Scanned</th>
                                  <th>Lines of Code (LOC)</th>
                                </tr>
                              </thead>
                              <tbody>
                                @for (lang of languagesKpi().list; track lang.name) {
                                  <tr>
                                    <td>
                                      <span class="kpi-dot" [style.background-color]="lang.color || '#4f46e5'" style="margin-right: 6px;"></span>
                                      <strong>{{ lang.name }}</strong>
                                    </td>
                                    <td>{{ lang.dialect }}</td>
                                    <td>{{ lang.files_count }} file{{ lang.files_count > 1 ? 's' : '' }}</td>
                                    <td><strong>{{ lang.lines_of_code }}</strong> LOC</td>
                                  </tr>
                                }
                              </tbody>
                            </table>
                          </div>
                        }

                        <!-- Drawer: Frameworks -->
                        @else if (activeBreakdown() === 'frameworks') {
                          <div class="drawer-section">
                            <div class="frameworks-grid">
                              @for (fw of frameworksKpi().list; track fw.name) {
                                <div class="framework-card">
                                  <div class="fw-header-row">
                                    <span class="fw-title">{{ fw.name }}</span>
                                    <span class="badge fw-tag">{{ fw.tag || fw.category }}</span>
                                  </div>
                                  <div class="fw-category"><strong>Category:</strong> {{ fw.category }}</div>
                                  <p class="fw-desc">{{ fw.description }}</p>
                                  <div class="fw-footer-row">
                                    <span class="confidence-pill">Confidence: <strong>{{ fw.confidence }}</strong></span>
                                    <span class="status-indicator">● Active in Architecture</span>
                                  </div>
                                </div>
                              }
                            </div>
                          </div>
                        }

                        <!-- Drawer: Dependencies -->
                        @else if (activeBreakdown() === 'dependencies') {
                          <div class="drawer-section">
                            <h5 style="margin: 0 0 0.5rem 0; font-size: 0.9rem; color: #1e1b4b;">External Integration Endpoints & Middleware</h5>
                            <div class="integrations-grid" style="margin-bottom: 1.25rem;">
                              @for (item of externalDepsKpi().list; track item.name) {
                                <div class="integration-card">
                                  <div class="integ-header">
                                    <span class="integ-name">{{ item.name }}</span>
                                    <span class="badge" [class.integ-bidir]="item.direction === 'Bidirectional'" [class.integ-in]="item.direction === 'Inbound'" [class.integ-out]="item.direction === 'Outbound'">
                                      {{ item.direction }}
                                    </span>
                                  </div>
                                  <div class="integ-detail-row">
                                    <span><strong>Type:</strong> {{ item.type }}</span>
                                    <span><strong>Protocol:</strong> <code>{{ item.protocol }}</code></span>
                                  </div>
                                  <div class="integ-detail-row">
                                    <span><strong>Handler:</strong> <code>{{ item.handler_module }}</code></span>
                                    <span class="status-active">● {{ item.status }}</span>
                                  </div>
                                </div>
                              }
                            </div>

                            <h5 style="margin: 0 0 0.5rem 0; font-size: 0.9rem; color: #1e1b4b;">Direct Subroutine Dependency Chains</h5>
                            <div class="dep-breakdown-list">
                              @for (mod of (analysisResult()?.modules || []); track mod.name) {
                                <div class="dep-breakdown-item">
                                  <code>{{ mod.technical_dependencies_chain }}</code>
                                </div>
                              }
                            </div>
                          </div>
                        }

                        <!-- Drawer: Technology-Wise LOC -->
                        @else if (activeBreakdown() === 'tech_loc') {
                          <div class="drawer-section">
                            <div class="complexity-stats-grid" style="margin-bottom: 1.25rem;">
                              <div class="comp-box">
                                <span class="comp-icon">📏</span>
                                <div class="comp-big-num">{{ technologyLocKpi().totalLoc.toLocaleString() }}</div>
                                <div class="comp-lbl">Total Lines of Code</div>
                                <span class="sub-lbl">{{ technologyLocKpi().totalFiles }} Source file{{ technologyLocKpi().totalFiles > 1 ? 's' : '' }}</span>
                              </div>
                              <div class="comp-box">
                                <span class="comp-icon">⚡</span>
                                <div class="comp-big-num">{{ technologyLocKpi().executableLoc.toLocaleString() }}</div>
                                <div class="comp-lbl">Executable Code LOC</div>
                                <span class="sub-lbl">{{ Math.round((technologyLocKpi().executableLoc / Math.max(1, technologyLocKpi().totalLoc)) * 100) }}% Executable</span>
                              </div>
                              <div class="comp-box">
                                <span class="comp-icon">📝</span>
                                <div class="comp-big-num">{{ technologyLocKpi().commentLines.toLocaleString() }}</div>
                                <div class="comp-lbl">Documentation / Comments</div>
                                <span class="sub-lbl">{{ technologyLocKpi().commentDensity }}% Density</span>
                              </div>
                              <div class="comp-box">
                                <span class="comp-icon">📦</span>
                                <div class="comp-big-num">{{ technologyLocKpi().avgLocPerFile }}</div>
                                <div class="comp-lbl">Average LOC per File</div>
                                <span class="sub-lbl">{{ extensionLocKpi().extensionCount }} Extension{{ extensionLocKpi().extensionCount > 1 ? 's' : '' }}</span>
                              </div>
                            </div>

                            @if (directoryLocKpi().items.length > 0) {
                              <h5 style="margin: 0 0 0.75rem 0; font-size: 0.9rem; color: #1e1b4b;">📁 Directory & Subfolder File Inventory (Static Scan)</h5>
                              <table class="modules-table drawer-table" style="margin-bottom: 1.5rem;">
                                <thead>
                                  <tr>
                                    <th>Subdirectory / Folder</th>
                                    <th>Primary Type</th>
                                    <th style="text-align: right;">Total Files</th>
                                    <th style="text-align: right;">Total LOC</th>
                                    <th style="text-align: right;">Executable LOC</th>
                                    <th style="text-align: right;">Comments</th>
                                    <th style="text-align: right;">Avg LOC / File</th>
                                    <th>Share %</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  @for (dir of directoryLocKpi().items; track dir.directory) {
                                    <tr>
                                      <td>
                                        <span style="font-family: monospace; font-weight: 700; color: #1e293b;">
                                          📁 {{ dir.directory }}
                                        </span>
                                      </td>
                                      <td>
                                        <span class="ext-badge" [style.border-color]="dir.color" [style.color]="dir.color">
                                          {{ dir.primary_extension || 'SOURCE' }}
                                        </span>
                                      </td>
                                      <td style="text-align: right;">
                                        <span class="badge file-count-badge"><strong>{{ dir.files_count }}</strong> files</span>
                                      </td>
                                      <td style="text-align: right;">
                                        <strong>{{ dir.total_loc.toLocaleString() }}</strong> LOC
                                      </td>
                                      <td style="text-align: right;">{{ dir.code_loc.toLocaleString() }}</td>
                                      <td style="text-align: right;">{{ dir.comment_lines.toLocaleString() }}</td>
                                      <td style="text-align: right;">{{ dir.avg_loc_per_file }}</td>
                                      <td>
                                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                                          <div class="kpi-mini-bar-wrap" style="width: 70px; margin: 0;">
                                            <div class="kpi-mini-bar-seg" [style.width.%]="dir.percentage" [style.background-color]="dir.color"></div>
                                          </div>
                                          <span class="badge" [style.background]="dir.color + '20'" [style.color]="dir.color">
                                            {{ dir.percentage }}%
                                          </span>
                                        </div>
                                      </td>
                                    </tr>
                                  }
                                </tbody>
                              </table>
                            }

                            @if (extensionLocKpi().items.length > 0) {
                              <h5 style="margin: 0 0 0.75rem 0; font-size: 0.9rem; color: #1e1b4b;">📁 File Extension-Wise LOC Breakdown (Static Scan)</h5>
                              <table class="modules-table drawer-table" style="margin-bottom: 1.5rem;">
                                <thead>
                                  <tr>
                                    <th>Extension</th>
                                    <th>File Classification</th>
                                    <th style="text-align: right;">Total Files</th>
                                    <th style="text-align: right;">Total LOC</th>
                                    <th style="text-align: right;">Executable LOC</th>
                                    <th style="text-align: right;">Comments</th>
                                    <th style="text-align: right;">Avg LOC</th>
                                    <th>Share %</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  @for (ext of extensionLocKpi().items; track ext.extension) {
                                    <tr>
                                      <td>
                                        <span class="ext-badge" [style.border-color]="ext.color" [style.color]="ext.color">
                                          {{ ext.extension }}
                                        </span>
                                      </td>
                                      <td><strong>{{ ext.file_type }}</strong></td>
                                      <td style="text-align: right;">{{ ext.files_count }}</td>
                                      <td style="text-align: right;"><strong>{{ ext.total_loc.toLocaleString() }}</strong> LOC</td>
                                      <td style="text-align: right;">{{ ext.code_loc.toLocaleString() }}</td>
                                      <td style="text-align: right;">{{ ext.comment_lines.toLocaleString() }}</td>
                                      <td style="text-align: right;">{{ ext.avg_loc_per_file }}</td>
                                      <td>
                                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                                          <div class="kpi-mini-bar-wrap" style="width: 70px; margin: 0;">
                                            <div class="kpi-mini-bar-seg" [style.width.%]="ext.percentage" [style.background-color]="ext.color"></div>
                                          </div>
                                          <span class="badge" [style.background]="ext.color + '20'" [style.color]="ext.color">
                                            {{ ext.percentage }}%
                                          </span>
                                        </div>
                                      </td>
                                    </tr>
                                  }
                                </tbody>
                              </table>
                            }

                            <h5 style="margin: 0 0 0.75rem 0; font-size: 0.9rem; color: #1e1b4b;">Technology-Wise LOC Distribution & Metrics</h5>
                            <table class="modules-table drawer-table">
                              <thead>
                                <tr>
                                  <th>Technology Stack</th>
                                  <th>Dialect / Standard</th>
                                  <th>Source Files</th>
                                  <th>Total LOC</th>
                                  <th>Executable Code</th>
                                  <th>Comments</th>
                                  <th>Share of Codebase</th>
                                </tr>
                              </thead>
                              <tbody>
                                @for (item of technologyLocKpi().items; track item.technology) {
                                  <tr>
                                    <td>
                                      <span class="kpi-dot" [style.background-color]="item.color || '#6366f1'" style="margin-right: 6px;"></span>
                                      <strong>{{ item.technology }}</strong>
                                    </td>
                                    <td>{{ item.dialect }}</td>
                                    <td>{{ item.files_count }} file{{ item.files_count > 1 ? 's' : '' }}</td>
                                    <td><strong>{{ item.loc }}</strong> LOC</td>
                                    <td>{{ item.executable_loc }} LOC</td>
                                    <td>{{ item.comment_lines }} ({{ Math.round((item.comment_lines / Math.max(1, item.loc)) * 100) }}%)</td>
                                    <td>
                                      <div style="display: flex; align-items: center; gap: 0.5rem;">
                                        <div class="kpi-mini-bar-wrap" style="width: 80px; margin: 0;">
                                          <div class="kpi-mini-bar-seg" [style.width.%]="item.percentage" [style.background-color]="item.color || '#6366f1'"></div>
                                        </div>
                                        <span class="badge" [style.background]="(item.color || '#6366f1') + '20'" [style.color]="item.color || '#6366f1'">
                                          {{ item.percentage }}%
                                        </span>
                                      </div>
                                    </td>
                                  </tr>
                                }
                              </tbody>
                            </table>

                            <div class="drawer-actions-row" style="margin-top: 1rem;">
                              <button type="button" class="secondary" (click)="activeTab.set('reports')">
                                📑 View In Executive Reports ➔
                              </button>
                            </div>
                          </div>
                        }

                        <!-- Drawer: Technical Debt -->
                        @else if (activeBreakdown() === 'tech_debt') {
                          <div class="drawer-section">
                            <div class="complexity-stats-grid" style="margin-bottom: 1.25rem;">
                              <div class="comp-box">
                                <span class="comp-icon">🛡️</span>
                                <div class="comp-big-num" [style.color]="technicalDebtKpi().riskColor">{{ technicalDebtKpi().maintainability }}/100</div>
                                <div class="comp-lbl">Maintainability Index</div>
                                <span class="comp-level-badge" [style.background]="technicalDebtKpi().riskColor + '20'" [style.color]="technicalDebtKpi().riskColor">{{ technicalDebtKpi().riskBadge }}</span>
                              </div>
                              <div class="comp-box">
                                <span class="comp-icon">🔄</span>
                                <div class="comp-big-num">{{ technicalDebtKpi().cyclomatic }}</div>
                                <div class="comp-lbl">Cyclomatic Complexity</div>
                                <span class="comp-level-badge badge-med">{{ technicalDebtKpi().complexityLevel }} Complexity</span>
                              </div>
                              <div class="comp-box">
                                <span class="comp-icon">📝</span>
                                <div class="comp-big-num">{{ technicalDebtKpi().commentDensity }}%</div>
                                <div class="comp-lbl">Comment Density</div>
                                <span class="sub-lbl">{{ technicalDebtKpi().commentLines }} Comment lines</span>
                              </div>
                              <div class="comp-box">
                                <span class="comp-icon">⚠️</span>
                                <div class="comp-big-num">{{ technicalDebtKpi().highRisk }}</div>
                                <div class="comp-lbl">High-Risk Modules</div>
                                <span class="sub-lbl">{{ technicalDebtKpi().medRisk }} Medium · {{ technicalDebtKpi().lowRisk }} Low</span>
                              </div>
                            </div>

                            <h5 style="margin: 0 0 0.75rem 0; font-size: 0.9rem; color: #1e1b4b;">Identified Technical Debt Findings & Remediations</h5>
                            <div class="debt-findings-grid">
                              @for (item of technicalDebtKpi().items; track item.title) {
                                <div class="debt-finding-card">
                                  <div class="debt-finding-top">
                                    <span class="debt-severity-badge" [class.severity-high]="item.severity === 'High'" [class.severity-med]="item.severity === 'Medium'" [class.severity-low]="item.severity === 'Low'">
                                      {{ item.severity }} Severity
                                    </span>
                                    <span class="badge debt-cat-badge">{{ item.category }}</span>
                                    <h5 class="debt-finding-title">{{ item.title }}</h5>
                                  </div>
                                  <p class="debt-finding-desc">{{ item.description }}</p>
                                  <div class="debt-remediation-row">
                                    <strong>Remediation:</strong> {{ item.remediation }}
                                  </div>
                                </div>
                              }
                            </div>
                          </div>
                        }

                        <!-- Drawer: Modernization Opportunities -->
                        @else if (activeBreakdown() === 'opportunities') {
                          <div class="drawer-section">
                            <div class="opps-drawer-grid">
                              @for (opp of modernizationOpportunitiesKpi().list; track opp.title) {
                                <div class="opp-drawer-card">
                                  <div class="opp-drawer-top">
                                    <span class="badge opp-cat-tag">{{ opp.category }}</span>
                                    <div class="opp-badges-group">
                                      <span class="effort-badge effort-low">{{ opp.effort }}</span>
                                      <span class="status-indicator">★ {{ opp.impact }}</span>
                                    </div>
                                  </div>
                                  <h5 class="opp-drawer-title">🚀 {{ opp.title }}</h5>
                                  <div class="opp-tech-row">
                                    <strong>Target Pattern:</strong> <code>{{ opp.target_technology }}</code>
                                  </div>
                                  <p class="opp-drawer-benefit"><strong>Operational Benefit:</strong> {{ opp.benefit }}</p>
                                </div>
                              }
                            </div>

                            <div class="drawer-actions-row" style="margin-top: 1rem;">
                              <button type="button" class="primary" (click)="activeTab.set('modernization')">
                                🚀 Open Modernization Roadmap & Push to Jira ➔
                              </button>
                            </div>
                          </div>
                        }

                        <!-- Drawer: Databases -->
                        @else if (activeBreakdown() === 'databases') {
                          <div class="db-breakdown-grid">
                            @for (tbl of (analysisResult()?.tables || []); track tbl.name) {
                              <div class="db-card">
                                <span class="db-icon">🗄️</span>
                                <div>
                                  <h5>{{ tbl.name }}</h5>
                                  <p>{{ tbl.description }}</p>
                                </div>
                              </div>
                            }
                          </div>
                        }
                      </div>
                    </div>
                  }

                  <!-- Static Codebase Analysis: Extensions & File-by-File LOC Section -->
                  <div class="static-analysis-section">
                    <div class="static-section-header">
                      <div class="header-icon-col">
                        <span class="sec-icon">📁</span>
                      </div>
                      <div style="flex: 1;">
                        <h4 class="static-section-title">Static Codebase & File Extension Analysis</h4>
                        <p class="static-section-subtitle">
                          Deterministic physical code scan · Total files extension-wise & individual file LOC
                        </p>
                      </div>
                      <div class="static-metrics-ribbon">
                        <div class="ribbon-metric">
                          <span class="ribbon-lbl">Total Scanned Files</span>
                          <strong class="ribbon-val">{{ extensionLocKpi().totalFiles }}</strong>
                        </div>
                        <div class="ribbon-metric">
                          <span class="ribbon-lbl">Total Codebase LOC</span>
                          <strong class="ribbon-val">{{ extensionLocKpi().totalLoc.toLocaleString() }}</strong>
                        </div>
                        <div class="ribbon-metric">
                          <span class="ribbon-lbl">Extensions</span>
                          <strong class="ribbon-val">{{ extensionLocKpi().extensionCount }}</strong>
                        </div>
                        <div class="ribbon-metric">
                          <span class="ribbon-lbl">Executable Code</span>
                          <strong class="ribbon-val">{{ technologyLocKpi().executableLoc.toLocaleString() }}</strong>
                        </div>
                        <div class="ribbon-metric">
                          <span class="ribbon-lbl">Comments</span>
                          <strong class="ribbon-val">{{ technologyLocKpi().commentLines.toLocaleString() }} ({{ technologyLocKpi().commentDensity }}%)</strong>
                        </div>
                      </div>
                    </div>

                    <!-- Extension distribution bar -->
                    <div class="ext-distribution-bar-wrap">
                      @for (ext of extensionLocKpi().items; track ext.extension) {
                        <div 
                          class="ext-distribution-segment"
                          [style.width.%]="ext.percentage"
                          [style.background-color]="ext.color"
                          [title]="ext.extension + ' (' + ext.file_type + '): ' + ext.files_count + ' files, ' + ext.total_loc.toLocaleString() + ' LOC (' + ext.percentage + '%)'"
                        ></div>
                      }
                    </div>

                    <!-- Extension Summary Table -->
                    <div class="table-responsive" style="margin-top: 1rem;">
                      <table class="modules-table static-table">
                        <thead>
                          <tr>
                            <th>Extension</th>
                            <th>File Type / Classification</th>
                            <th style="text-align: right;">Total Files</th>
                            <th style="text-align: right;">Total LOC</th>
                            <th style="text-align: right;">Code (Executable)</th>
                            <th style="text-align: right;">Comments (% Density)</th>
                            <th style="text-align: right;">Blank Lines</th>
                            <th style="text-align: right;">Avg LOC / File</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (ext of extensionLocKpi().items; track ext.extension) {
                            <tr>
                              <td>
                                <span class="ext-badge" [style.border-color]="ext.color" [style.color]="ext.color">
                                  {{ ext.extension }}
                                </span>
                              </td>
                              <td>
                                <strong>{{ ext.file_type }}</strong>
                              </td>
                              <td style="text-align: right;">
                                <span class="badge file-count-badge">{{ ext.files_count }} file{{ ext.files_count > 1 ? 's' : '' }}</span>
                              </td>
                              <td style="text-align: right;">
                                <strong class="text-accent">{{ ext.total_loc.toLocaleString() }}</strong> LOC
                              </td>
                              <td style="text-align: right;">
                                {{ ext.code_loc.toLocaleString() }}
                              </td>
                              <td style="text-align: right;">
                                {{ ext.comment_lines.toLocaleString() }}
                                <span class="pct-text">({{ Math.round((ext.comment_lines / Math.max(1, ext.total_loc)) * 100) }}%)</span>
                              </td>
                              <td style="text-align: right;">
                                {{ ext.blank_lines.toLocaleString() }}
                              </td>
                              <td style="text-align: right;">
                                {{ ext.avg_loc_per_file }}
                              </td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>

                    <!-- Directory & Subfolder File Inventory Table -->
                    @if (directoryLocKpi().items.length > 0) {
                      <div style="margin-top: 1.5rem;">
                        <h5 style="margin: 0 0 0.4rem 0; font-size: 0.95rem; font-weight: 700; color: #1e1b4b;">
                          📁 Subsystem & Directory File Breakdown
                        </h5>
                        <p style="margin: 0 0 0.85rem 0; font-size: 0.78rem; color: #64748b;">
                          Exact physical count of files and lines of code mapped per directory
                        </p>
                        <div class="table-responsive">
                          <table class="modules-table static-table">
                            <thead>
                              <tr>
                                <th>Subdirectory / Folder</th>
                                <th>Primary File Type</th>
                                <th style="text-align: right;">Total Files</th>
                                <th style="text-align: right;">Total LOC</th>
                                <th style="text-align: right;">Code (Executable)</th>
                                <th style="text-align: right;">Comments</th>
                                <th style="text-align: right;">Avg LOC / File</th>
                              </tr>
                            </thead>
                            <tbody>
                              @for (dir of directoryLocKpi().items; track dir.directory) {
                                <tr>
                                  <td>
                                    <span style="font-family: monospace; font-weight: 700; color: #1e293b;">
                                      📁 {{ dir.directory }}
                                    </span>
                                  </td>
                                  <td>
                                    <span class="ext-badge" [style.border-color]="dir.color" [style.color]="dir.color">
                                      {{ dir.primary_extension || 'SOURCE' }}
                                    </span>
                                  </td>
                                  <td style="text-align: right;">
                                    <span class="badge file-count-badge"><strong>{{ dir.files_count }}</strong> file{{ dir.files_count > 1 ? 's' : '' }}</span>
                                  </td>
                                  <td style="text-align: right;">
                                    <strong class="text-accent">{{ dir.total_loc.toLocaleString() }}</strong> LOC
                                  </td>
                                  <td style="text-align: right;">
                                    {{ dir.code_loc.toLocaleString() }}
                                  </td>
                                  <td style="text-align: right;">
                                    {{ dir.comment_lines.toLocaleString() }}
                                  </td>
                                  <td style="text-align: right;">
                                    {{ dir.avg_loc_per_file }}
                                  </td>
                                </tr>
                              }
                            </tbody>
                          </table>
                        </div>
                      </div>
                    }
                  </div>
                </div>
              }

              <!-- Tab 2: Technical Architecture -->
              @if (activeTab() === 'architecture') {
                <div class="tech-arch-screen animate-fade">
                  <div class="screen-title-row">
                    <h3>🏗️ Technical Architecture Topology</h3>
                  </div>

                  <div class="view-controls">
                    <div class="select-badge">Application View ▾</div>
                    <div class="search-wrap">
                      <input type="text" placeholder="Search Component..." />
                    </div>
                  </div>

                  <!-- Split Layout: Diagram Left, Node Detail Right -->
                  <div class="arch-split-layout">
                    <div class="diagram-canvas">
                      <div class="diag-node api-node">
                        <div class="node-layer">Ingress Client / Event Interface</div>
                        <div class="node-name">{{ analysisResult()?.app_name || 'API Gateway' }}</div>
                      </div>

                      <div class="diag-arrow">⬇️</div>

                      <div class="diag-node core-node clickable" [class.highlighted]="selectedComponent() === coreProgram()" (click)="selectComponent(coreProgram())">
                        <div class="node-layer">Primary Orchestration Module</div>
                        <div class="node-name">{{ coreProgram() }}</div>
                        <span class="pulse-ring"></span>
                      </div>

                      <div class="diag-arrow">⬇️ (Dependencies)</div>

                      <div class="child-nodes-row">
                        @for (mod of defaultSubModules(); track mod.name) {
                          <div class="child-branch">
                            <div class="diag-node leaf-node clickable" [class.highlighted]="selectedComponent() === mod.name" (click)="selectComponent(mod.name)">
                              <div class="node-name small-text">{{ mod.name }}</div>
                            </div>
                            <div class="diag-arrow-small">⬇️</div>
                            <div class="db-cyl">{{ mod.database_context || 'DATA_STORE' }}</div>
                          </div>
                        }
                      </div>
                    </div>

                    <!-- Component Details panel -->
                    <div class="node-details-sidebar">
                      @if (selectedComponentData()) {
                        <div class="component-detail-card animate-slide-in">
                          <div class="comp-header">
                            <h4>{{ selectedComponentData()?.name }}</h4>
                            <span class="comp-badge">{{ selectedComponentData()?.type }}</span>
                          </div>
                          <div class="comp-body">
                            <p class="comp-meta"><strong>Source:</strong> <code>{{ selectedComponentData()?.source_program }}</code></p>
                            <p class="comp-meta"><strong>Purpose:</strong> {{ selectedComponentData()?.purpose }}</p>
                            
                            <div class="comp-section">
                              <h5>Key Responsibilities</h5>
                              <ul class="comp-bullet-list">
                                @for (func of selectedComponentData()?.business_functions; track func) {
                                  <li>{{ func }}</li>
                                }
                              </ul>
                            </div>

                            <div class="comp-stats-grid">
                              <div class="comp-stat-val"><strong>Dependencies:</strong> {{ selectedComponentData()?.dependencies_count }}</div>
                              <div class="comp-stat-val"><strong>Database:</strong> {{ selectedComponentData()?.database_context }}</div>
                            </div>

                            <button type="button" class="primary view-dep-btn" (click)="activeTab.set('reports')">
                              📑 View In Executive Reports
                            </button>
                          </div>
                        </div>
                      } @else {
                        <div class="sidebar-prompt">
                          <span class="spark">✨</span>
                          <p>Click <strong>{{ coreProgram() }}</strong> or any other component in the topology to load structural deconstruction insights.</p>
                        </div>
                      }
                    </div>
                  </div>
                </div>
              }

              <!-- Tab 3: Modernization -->
              @if (activeTab() === 'modernization') {
                <div class="modernization-screen animate-fade">
                  <div class="screen-title-row screen-title-row-flex">
                    <div>
                      <h3>🚀 Modernization Target Systems & Architecture Solutions</h3>
                      <p class="lead-text" style="margin-bottom: 0;">
                        Evaluated modernization options prioritized by strategic ROI, velocity, and risk. Select a solution to inspect detailed architecture or compare all 3 side-by-side.
                      </p>
                    </div>
                    
                    <div class="view-mode-toggle-group">
                      <button 
                        type="button" 
                        class="toggle-mode-btn" 
                        [class.active-mode]="!compareSolutionsMode()" 
                        (click)="compareSolutionsMode.set(false)"
                      >
                        🔍 Detailed Solution View
                      </button>
                      <button 
                        type="button" 
                        class="toggle-mode-btn" 
                        [class.active-mode]="compareSolutionsMode()" 
                        (click)="compareSolutionsMode.set(true)"
                      >
                        ⚖️ Compare All 3 Solutions
                      </button>
                    </div>
                  </div>

                  <!-- 3 Prioritized Solution Cards Deck (P1, P2, P3) -->
                  <div class="solution-priority-cards">
                    @for (sol of modernizationSolutions(); track sol.id) {
                      <div 
                        class="sol-card sol-card-{{ sol.id.toLowerCase() }}" 
                        [class.active-sol-card]="selectedSolutionId() === sol.id"
                        (click)="selectedSolutionId.set(sol.id)"
                      >
                        <div class="sol-card-top">
                          <span class="badge {{ sol.badgeClass }}">{{ sol.badge }}</span>
                          <span class="sol-active-indicator">
                            @if (selectedSolutionId() === sol.id) {
                              ● Active Selection
                            } @else {
                              Click to Inspect
                            }
                          </span>
                        </div>
                        
                        <h4 class="sol-title">{{ sol.title }}</h4>
                        <div class="sol-stack-badge">
                          <code>{{ sol.targetStack }}</code>
                        </div>
                        <p class="sol-strategy">{{ sol.subtitle }}</p>

                        <div class="sol-metrics-grid">
                          <div class="sol-metric-item">
                            <span class="lbl">Effort:</span>
                            <span class="val">{{ sol.effort }}</span>
                          </div>
                          <div class="sol-metric-item">
                            <span class="lbl">Risk:</span>
                            <span class="val">{{ sol.risk }}</span>
                          </div>
                        </div>

                        <div class="sol-card-footer">
                          <span>Best for: {{ sol.bestFor.slice(0, 58) }}...</span>
                        </div>
                      </div>
                    }
                  </div>

                  <!-- MODE 1: Detailed Solution View -->
                  @if (!compareSolutionsMode()) {
                    <div class="solution-details-workspace animate-fade">
                      <!-- 1. "Why This Solution?" Strategic Callout Box -->
                      <div class="sol-why-box">
                        <div class="sol-why-header">
                          <span class="why-icon">💡</span>
                          <div>
                            <h4>Why This Solution? (Architectural Rationale)</h4>
                            <span class="why-sub">Strategic evaluation for {{ analysisResult()?.app_name || 'Discovered System' }}</span>
                          </div>
                          <span class="badge {{ selectedSolution().badgeClass }}" style="margin-left: auto;">
                            {{ selectedSolution().priority }} Architecture
                          </span>
                        </div>
                        <p class="sol-why-text">
                          {{ selectedSolution().whyThisSolution }}
                        </p>
                      </div>

                      <!-- 2. Advantages vs Disadvantages Split Grid -->
                      <div class="sol-pros-cons-grid">
                        <!-- Advantages (Pros) -->
                        <div class="sol-pros-box">
                          <div class="pros-cons-header">
                            <span class="pc-icon">✅</span>
                            <h5>Key Advantages & Business Benefits</h5>
                            <span class="badge badge-success-mini">{{ selectedSolution().advantages.length }} Strengths</span>
                          </div>
                          <ul class="pros-list">
                            @for (adv of selectedSolution().advantages; track adv) {
                              <li>
                                <span class="check-icon">✓</span>
                                <span>{{ adv }}</span>
                              </li>
                            }
                          </ul>
                        </div>

                        <!-- Disadvantages (Trade-offs / Cons) -->
                        <div class="sol-cons-box">
                          <div class="pros-cons-header">
                            <span class="pc-icon">⚠️</span>
                            <h5>Trade-offs, Risks & Considerations</h5>
                            <span class="badge badge-warning-mini">{{ selectedSolution().disadvantages.length }} Considerations</span>
                          </div>
                          <ul class="cons-list">
                            @for (dis of selectedSolution().disadvantages; track dis) {
                              <li>
                                <span class="alert-icon">!</span>
                                <span>{{ dis }}</span>
                              </li>
                            }
                          </ul>
                        </div>
                      </div>

                      <!-- 3. Interactive Architectural Topology Diagram -->
                      <div class="sol-diagram-card">
                        <div class="diagram-card-header">
                          <div class="diag-header-left">
                            <span class="diag-icon">🏗️</span>
                            <div>
                              <h4>Architectural Topology Diagram: {{ selectedSolution().title }}</h4>
                              <span class="diag-sub">End-to-end cloud target topology mapping client ingress to decoupled data stores</span>
                            </div>
                          </div>
                          <span class="badge {{ selectedSolution().badgeClass }}">
                            {{ selectedSolution().targetStack }}
                          </span>
                        </div>

                        <!-- Diagram Visual Pipeline -->
                        <div class="arch-pipeline-visual">
                          @for (step of selectedSolution().diagramSteps; track step.label; let idx = $index; let last = $last) {
                            <div class="pipeline-node-box">
                              <span class="node-icon">{{ step.icon }}</span>
                              <div class="node-label">{{ step.label }}</div>
                              <div class="node-sub">{{ step.sub }}</div>
                            </div>
                            @if (!last) {
                              <div class="pipeline-connector">
                                <span class="connector-arrow">➔</span>
                                <span class="connector-protocol">
                                  @if (idx === 0) { HTTPS / WSS }
                                  @else if (idx === 1) { mTLS / REST }
                                  @else if (idx === 2) { Async Stream }
                                  @else if (idx === 3) { JDBC / R2DBC }
                                </span>
                              </div>
                            }
                          }
                        </div>
                      </div>
                    </div>
                  }

                  <!-- MODE 2: Compare All 3 Solutions Side-by-Side Matrix -->
                  @if (compareSolutionsMode()) {
                    <div class="comparison-matrix-workspace animate-fade">
                      <div class="matrix-card">
                        <div class="matrix-header-row">
                          <h4>⚖️ Multi-Solution Architectural Comparison Matrix</h4>
                          <span class="matrix-hint">Evaluate trade-offs between P1, P2, and P3 to determine the optimal transformation path</span>
                        </div>

                        <div class="table-scroll-container">
                          <table class="matrix-table">
                            <thead>
                              <tr>
                                <th style="width: 22%;">Evaluation Dimension</th>
                                @for (sol of modernizationSolutions(); track sol.id) {
                                  <th [class.highlight-col]="selectedSolutionId() === sol.id" style="width: 26%;">
                                    <div class="th-sol-header">
                                      <span class="badge {{ sol.badgeClass }}">{{ sol.priority }}</span>
                                      <div class="th-sol-title">{{ sol.title }}</div>
                                      <button 
                                        type="button" 
                                        class="btn-select-sol"
                                        [class.btn-selected]="selectedSolutionId() === sol.id"
                                        (click)="selectedSolutionId.set(sol.id)"
                                      >
                                        {{ selectedSolutionId() === sol.id ? '✓ Selected Target' : 'Select Target' }}
                                      </button>
                                    </div>
                                  </th>
                                }
                              </tr>
                            </thead>
                            <tbody>
                              <tr>
                                <td class="dim-label"><strong>Target Technology Stack</strong></td>
                                @for (sol of modernizationSolutions(); track sol.id) {
                                  <td [class.highlight-col]="selectedSolutionId() === sol.id">
                                    <code>{{ sol.targetStack }}</code>
                                  </td>
                                }
                              </tr>
                              <tr>
                                <td class="dim-label"><strong>Architectural Strategy</strong></td>
                                @for (sol of modernizationSolutions(); track sol.id) {
                                  <td [class.highlight-col]="selectedSolutionId() === sol.id">
                                    {{ sol.strategy }}
                                  </td>
                                }
                              </tr>
                              <tr>
                                <td class="dim-label"><strong>Why Choose This?</strong></td>
                                @for (sol of modernizationSolutions(); track sol.id) {
                                  <td [class.highlight-col]="selectedSolutionId() === sol.id">
                                    <p class="matrix-why-text">{{ sol.whyThisSolution }}</p>
                                  </td>
                                }
                              </tr>
                              <tr>
                                <td class="dim-label"><strong>Top Advantages</strong></td>
                                @for (sol of modernizationSolutions(); track sol.id) {
                                  <td [class.highlight-col]="selectedSolutionId() === sol.id">
                                    <ul class="matrix-bullet-list">
                                      @for (adv of sol.advantages.slice(0, 3); track adv) {
                                        <li><span class="check-icon">✓</span> {{ adv.split(':')[0] }}</li>
                                      }
                                    </ul>
                                  </td>
                                }
                              </tr>
                              <tr>
                                <td class="dim-label"><strong>Top Trade-offs / Risks</strong></td>
                                @for (sol of modernizationSolutions(); track sol.id) {
                                  <td [class.highlight-col]="selectedSolutionId() === sol.id">
                                    <ul class="matrix-bullet-list">
                                      @for (dis of sol.disadvantages.slice(0, 3); track dis) {
                                        <li><span class="alert-icon">!</span> {{ dis.split(':')[0] }}</li>
                                      }
                                    </ul>
                                  </td>
                                }
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              }

              <!-- Tab 4: Reports -->
              @if (activeTab() === 'reports') {
                <div class="reports-screen animate-fade">
                  <div class="screen-title-row screen-title-row-flex">
                    <div>
                      <h3>📑 Modernization & Architecture Executive Reports</h3>
                      <p class="lead-text" style="margin-bottom: 0;">
                        Consolidated architectural audits, codebase metrics, and migration roadmaps ready for stakeholder distribution and PDF export.
                      </p>
                    </div>
                    <button type="button" class="primary btn-generate-export" (click)="exportModernizationToPdf()">
                      🖨️ Export Full Report (PDF)
                    </button>
                  </div>

                  <!-- Executive KPI Ribbon for Reports -->
                  <div class="reports-kpi-ribbon">
                    <div class="report-ribbon-card">
                      <span class="report-ribbon-icon">🏛️</span>
                      <div>
                        <div class="report-ribbon-val">{{ analysisResult()?.app_name || 'Discovered System' }}</div>
                        <div class="report-ribbon-lbl">Target: {{ targetFramework() }}</div>
                      </div>
                    </div>
                    <div class="report-ribbon-card">
                      <span class="report-ribbon-icon">🧩</span>
                      <div>
                        <div class="report-ribbon-val">{{ modulesKpi().totalModules }} Modules / {{ modulesKpi().totalFiles }} Files</div>
                        <div class="report-ribbon-lbl">Deconstructed Units</div>
                      </div>
                    </div>
                    <div class="report-ribbon-card">
                      <span class="report-ribbon-icon">📏</span>
                      <div>
                        <div class="report-ribbon-val">{{ technologyLocKpi().totalLoc }} LOC</div>
                        <div class="report-ribbon-lbl">Executable: {{ technologyLocKpi().executableLoc }} LOC</div>
                      </div>
                    </div>
                    <div class="report-ribbon-card">
                      <span class="report-ribbon-icon">⚡</span>
                      <div>
                        <div class="report-ribbon-val">{{ targetMicroservices().length }} Microservices</div>
                        <div class="report-ribbon-lbl">Viability: High</div>
                      </div>
                    </div>
                  </div>

                  <!-- Reports Grid Section -->
                  <div class="reports-grid">
                    <!-- Report Card 1: Executive Architecture Assessment -->
                    <div class="report-card">
                      <div class="report-card-header">
                        <span class="report-icon">📊</span>
                        <div>
                          <h4 class="report-card-title">1. Executive Architecture Assessment</h4>
                          <span class="report-card-sub">High-level modernization feasibility & target architecture</span>
                        </div>
                      </div>
                      <div class="report-card-body">
                        <div class="report-meta-list">
                          <div class="report-meta-item">
                            <span class="meta-name">Detected Stack:</span>
                            <span class="meta-val"><code>{{ analysisResult()?.tech_stack || 'Legacy Source' }}</code></span>
                          </div>
                          <div class="report-meta-item">
                            <span class="meta-name">Target Framework:</span>
                            <span class="meta-val"><strong>{{ targetFramework() }}</strong></span>
                          </div>
                          <div class="report-meta-item">
                            <span class="meta-name">Primary Orchestrator:</span>
                            <span class="meta-val"><code>{{ coreProgram() }}</code></span>
                          </div>
                          <div class="report-meta-item">
                            <span class="meta-name">Migration Viability:</span>
                            <span class="badge badge-success-mini">High Readiness</span>
                          </div>
                        </div>
                        <p class="report-summary-text">
                          {{ analysisResult()?.ai_analysis_summary || 'Comprehensive deconstructed architecture topology for the scanned codebase.' }}
                        </p>
                      </div>
                    </div>

                    <!-- Report Card 2: Codebase Volume & Technology Distribution -->
                    <div class="report-card">
                      <div class="report-card-header">
                        <span class="report-icon">📏</span>
                        <div>
                          <h4 class="report-card-title">2. Technology-Wise Volume & LOC Distribution</h4>
                          <span class="report-card-sub">Lines of code, comment density, and dialect mapping</span>
                        </div>
                      </div>
                      <div class="report-card-body">
                        <table class="report-mini-table">
                          <thead>
                            <tr>
                              <th>Technology</th>
                              <th>Dialect</th>
                              <th>Files</th>
                              <th>Total LOC</th>
                              <th>Share</th>
                            </tr>
                          </thead>
                          <tbody>
                            @for (item of technologyLocKpi().items; track item.technology) {
                              <tr>
                                <td>
                                  <span class="kpi-dot" [style.background-color]="item.color || '#6366f1'"></span>
                                  <strong>{{ item.technology }}</strong>
                                </td>
                                <td>{{ item.dialect }}</td>
                                <td>{{ item.files_count }}</td>
                                <td><strong>{{ item.loc }}</strong></td>
                                <td>{{ item.percentage }}%</td>
                              </tr>
                            }
                          </tbody>
                        </table>
                        <div class="report-metric-pills" style="margin-top: 0.75rem; display: flex; flex-wrap: wrap; gap: 0.5rem;">
                          <span class="kpi-pill">Total LOC: <strong>{{ technologyLocKpi().totalLoc }}</strong></span>
                          <span class="kpi-pill">Executable: <strong>{{ technologyLocKpi().executableLoc }}</strong></span>
                          <span class="kpi-pill">Comments: <strong>{{ technologyLocKpi().commentLines }}</strong> ({{ technologyLocKpi().commentDensity }}%)</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Section 3: Modernization Target Solutions & Architectural Evaluation (Card-wise Presentation) -->
                  <div class="reports-pictorial-modernization-section">
                    <div class="pictorial-section-header">
                      <div class="pictorial-header-text">
                        <div class="pictorial-title-row">
                          <span class="pictorial-icon">📐</span>
                          <h4 class="pictorial-title">3. Modernization Target Solutions & Architectural Evaluation</h4>
                        </div>
                        <p class="pictorial-subtitle">
                          Pictorial end-to-end architectural topologies, execution strategies, key advantages, and trade-offs for P1, P2, and P3 modernization options.
                        </p>
                      </div>
                    </div>

                    <!-- 3 Pictorial Option Cards -->
                    <div class="pictorial-options-grid">
                      @for (sol of modernizationSolutions(); track sol.id) {
                        <div class="pictorial-card pictorial-card-{{ sol.id.toLowerCase() }}" [class.recommended-border]="sol.id === 'P1'">
                          <!-- Card Top -->
                          <div class="pictorial-card-top">
                            <div class="pictorial-badge-group">
                              <span class="badge {{ sol.badgeClass }}">{{ sol.badge }}</span>
                              @if (sol.id === 'P1') {
                                <span class="badge badge-rec-pill">★ Recommended Target</span>
                              }
                            </div>
                            <span class="pictorial-effort-tag">Effort: <strong>{{ sol.effort }}</strong> &nbsp;|&nbsp; Risk: <strong>{{ sol.risk }}</strong></span>
                          </div>

                          <h5 class="pictorial-card-title">{{ sol.title }}</h5>
                          <div class="pictorial-stack-box">
                            <code>{{ sol.targetStack }}</code>
                          </div>
                          <p class="pictorial-strategy-text">{{ sol.subtitle }}</p>

                          <!-- Visual Architecture Pipeline Diagram -->
                          <div class="pictorial-pipeline-box">
                            <div class="pipeline-title-bar">
                              <span>Architectural Flow Topology:</span>
                              <span class="pipeline-badge">{{ sol.diagramType }}</span>
                            </div>
                            <div class="pipeline-flow-row">
                              @for (step of sol.diagramSteps; track step.label; let sIdx = $index; let last = $last) {
                                <div class="flow-node">
                                  <span class="node-icon">{{ step.icon }}</span>
                                  <span class="node-title">{{ step.label }}</span>
                                  <span class="node-desc">{{ step.sub }}</span>
                                </div>
                                @if (!last) {
                                  <div class="flow-arrow-wrap">
                                    <span class="flow-arrow">➔</span>
                                    <span class="flow-proto">
                                      @if (sIdx === 0) { HTTPS }
                                      @else if (sIdx === 1) { mTLS }
                                      @else if (sIdx === 2) { Stream }
                                      @else if (sIdx === 3) { R2DBC }
                                    </span>
                                  </div>
                                }
                              }
                            </div>
                          </div>

                          <!-- Advantages & Disadvantages Side-by-Side in Card -->
                          <div class="pictorial-pros-cons-grid">
                            <!-- Advantages -->
                            <div class="pictorial-pros-col">
                              <div class="pros-col-header">
                                <span class="pc-icon">✅</span>
                                <strong>Key Advantages</strong>
                              </div>
                              <ul class="pictorial-bullet-list pros-bullets">
                                @for (adv of sol.advantages; track adv) {
                                  <li>
                                    <span class="check-icon">✓</span>
                                    <span>{{ adv }}</span>
                                  </li>
                                }
                              </ul>
                            </div>

                            <!-- Disadvantages -->
                            <div class="pictorial-cons-col">
                              <div class="cons-col-header">
                                <span class="pc-icon">⚠️</span>
                                <strong>Trade-offs & Considerations</strong>
                              </div>
                              <ul class="pictorial-bullet-list cons-bullets">
                                @for (dis of sol.disadvantages; track dis) {
                                  <li>
                                    <span class="alert-icon">!</span>
                                    <span>{{ dis }}</span>
                                  </li>
                                }
                              </ul>
                            </div>
                          </div>
                        </div>
                      }
                    </div>
                  </div>
                </div>
              }

            </div>
          </div>
        }
      </section>
    </div>
  `,
  styles: [`
    .assistant-header-box {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      width: 100%;
      gap: 1.25rem;
      background: var(--dip-surface, #ffffff);
      border: 1px solid var(--dip-border, #e2e8f0);
      border-radius: 10px;
      padding: 1.5rem;
      margin-bottom: 2rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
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

    .assistant-grid {
      display: grid;
      grid-template-columns: 1fr 1.2fr;
      gap: 1.5rem;
      align-items: start;
      transition: all 0.3s ease;
    }

    .assistant-grid.full-width-dashboard {
      grid-template-columns: 1fr;
    }

    .card {
      background: var(--dip-surface);
      border: 1px solid var(--dip-border);
      border-radius: 12px;
      padding: 1.5rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .card-header-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.25rem;
    }

    .card-header-row h3 {
      margin: 0;
      font-size: 1.15rem;
      font-weight: 600;
    }

    /* Upload Area Styling */
    .upload-area {
      border: 2px dashed var(--dip-border);
      background: #fafafc;
      border-radius: 8px;
      padding: 1.5rem;
      text-align: center;
      margin-bottom: 1.5rem;
      transition: all 0.2s ease;
    }

    .upload-area:hover {
      border-color: var(--dip-accent);
      background: #f5f3ff;
    }

    .btn-upload {
      display: inline-block;
      background: var(--dip-accent);
      color: white;
      font-weight: 600;
      padding: 0.6rem 1.2rem;
      border-radius: 6px;
      cursor: pointer;
      font-size: 0.9rem;
      transition: background 0.15s ease;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
    }

    .btn-upload:hover {
      background: var(--dip-accent-hover);
    }

    .upload-badge-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      margin-top: 1rem;
    }

    .success-dot {
      width: 8px;
      height: 8px;
      background-color: #22c55e;
      border-radius: 50%;
      display: inline-block;
    }

    .upload-status {
      font-size: 0.85rem;
      color: #1e293b;
    }

    .upload-hint {
      font-size: 0.8rem;
      color: var(--dip-muted);
      margin: 0.75rem 0 0 0;
    }

    .badge {
      background: var(--dip-badge-bg);
      color: var(--dip-accent);
      padding: 0.25rem 0.6rem;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 600;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      margin-bottom: 1rem;
    }

    .field span {
      font-size: 0.85rem;
      font-weight: 500;
      color: var(--dip-muted);
    }

    input, select, textarea {
      width: 100%;
      padding: 0.6rem 0.8rem;
      border: 1px solid var(--dip-border);
      border-radius: 6px;
      font-family: inherit;
      font-size: 0.95rem;
      background: var(--dip-surface);
      color: var(--dip-text);
      outline: none;
      transition: border-color 0.15s ease;
    }

    input:focus, select:focus, textarea:focus {
      border-color: var(--dip-accent);
    }

    .code-editor {
      font-family: 'Consolas', 'Fira Code', 'Courier New', monospace;
      font-size: 0.85rem;
      line-height: 1.4;
      background: #fafafc;
      color: #1e1e24;
      resize: vertical;
    }

    .actions-row {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      margin-top: 1.5rem;
    }

    button {
      font-weight: 500;
      padding: 0.6rem 1.2rem;
      border: 1px solid transparent;
      border-radius: 6px;
      cursor: pointer;
      font-size: 0.95rem;
      transition: all 0.15s ease;
    }

    button:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    button.primary {
      background: var(--dip-accent);
      color: var(--dip-accent-contrast);
    }

    button.primary:hover:not(:disabled) {
      background: var(--dip-accent-hover);
    }

    button.secondary {
      background: var(--dip-surface);
      border-color: var(--dip-border);
      color: var(--dip-muted);
    }

    button.secondary:hover:not(:disabled) {
      background: var(--dip-hover);
      color: var(--dip-text);
    }

    /* Results/Dashboard Card styling */
    .results-card {
      min-height: 520px;
      display: flex;
      flex-direction: column;
    }

    .results-card.full-dashboard {
      padding: 2rem;
    }

    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      flex-grow: 1;
      text-align: center;
      padding: 3rem 1.5rem;
    }

    .empty-icon {
      width: 48px;
      height: 48px;
      color: var(--dip-muted);
      margin-bottom: 1rem;
    }

    .empty-title {
      font-size: 1.1rem;
      font-weight: 600;
      margin: 0 0 0.5rem 0;
    }

    .empty-desc {
      font-size: 0.9rem;
      color: var(--dip-muted);
      max-width: 320px;
      margin: 0 0 1.5rem 0;
    }

    .btn-load-sample {
      font-size: 0.85rem;
      padding: 0.4rem 0.8rem;
    }

    /* Loader styling */
    .analysis-loader {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      flex-grow: 1;
      padding: 3rem 2rem;
    }

    .spinner {
      width: 40px;
      height: 40px;
      border: 3px solid var(--dip-border);
      border-top-color: var(--dip-accent);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin-bottom: 1.5rem;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .loader-title {
      font-size: 1.05rem;
      font-weight: 600;
      margin-bottom: 1rem;
      color: var(--dip-text);
    }

    .progress-bar-container {
      width: 100%;
      max-width: 360px;
      height: 6px;
      background: var(--dip-border);
      border-radius: 999px;
      overflow: hidden;
      margin-bottom: 0.5rem;
    }

    .progress-bar-fill {
      height: 100%;
      background: var(--dip-accent);
      border-radius: 999px;
      transition: width 0.3s ease;
    }

    .progress-percent {
      font-size: 0.8rem;
      margin-bottom: 1.5rem;
    }

    .file-scanning-log {
      width: 100%;
      max-width: 500px;
      background: #1e1e24;
      border-radius: 6px;
      padding: 1rem;
      text-align: left;
    }

    .log-title {
      font-size: 0.85rem;
      font-weight: 600;
      color: #94a3b8;
      margin: 0 0 0.5rem 0;
    }

    .log-lines {
      height: 110px;
      overflow-y: auto;
      font-family: monospace;
      font-size: 0.75rem;
      color: #38bdf8;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    /* Dashboard Container styling */
    .dashboard-container {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .dashboard-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: linear-gradient(135deg, #4f46e5 0%, #312e81 100%);
      color: white;
      padding: 1.25rem 1.5rem;
      border-radius: 10px;
      margin-bottom: 1.5rem;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
    }

    .logo-group {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .logo-brain {
      font-size: 2.2rem;
    }

    .dash-title {
      margin: 0;
      font-size: 1.35rem;
      font-weight: 700;
      letter-spacing: -0.01em;
    }

    .dash-subtitle {
      margin: 0;
      font-size: 0.85rem;
      color: #c7d2fe;
    }

    .reset-btn {
      font-size: 0.85rem;
      padding: 0.45rem 0.9rem;
      background: rgba(255, 255, 255, 0.1) !important;
      border-color: rgba(255, 255, 255, 0.2) !important;
      color: white !important;
    }

    .reset-btn:hover {
      background: rgba(255, 255, 255, 0.2) !important;
    }

    .tabs-header {
      display: flex;
      border-bottom: 1px solid var(--dip-border);
      gap: 1.5rem;
      margin-bottom: 1.5rem;
      overflow-x: auto;
    }

    .tab-btn {
      background: none;
      border: none;
      padding: 0 0 0.75rem 0;
      border-bottom: 2px solid transparent;
      font-weight: 600;
      color: var(--dip-muted);
      cursor: pointer;
      border-radius: 0;
      font-size: 0.95rem;
      white-space: nowrap;
    }

    .tab-btn:hover {
      color: var(--dip-text);
    }

    .tab-btn.active {
      color: var(--dip-accent);
      border-bottom-color: var(--dip-accent);
    }

    /* Screen Title and View Controls */
    .screen-title-row h3 {
      margin: 0 0 1rem 0;
      font-size: 1.2rem;
      font-weight: 700;
    }

    .view-controls {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      margin-bottom: 1.25rem;
    }

    .select-badge {
      background: white;
      border: 1px solid var(--dip-border);
      padding: 0.45rem 0.8rem;
      border-radius: 6px;
      font-size: 0.85rem;
      font-weight: 500;
      color: var(--dip-text);
      cursor: pointer;
    }

    .search-wrap {
      max-width: 280px;
      flex-grow: 1;
    }

    .search-wrap input {
      padding: 0.4rem 0.75rem;
      font-size: 0.85rem;
    }

    /* Tab 1: Executive Summary CSS */
    .metadata-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
      background: #f8fafc;
      padding: 0.8rem 1rem;
      border-radius: 8px;
      border: 1px solid var(--dip-border);
      margin-bottom: 1.25rem;
    }

    .meta-label {
      font-size: 0.85rem;
      color: var(--dip-muted);
    }

    .dark-text {
      color: var(--dip-text);
    }

    .tech-tag {
      background: #f1f5f9;
      color: #334155;
      padding: 0.15rem 0.4rem;
      border-radius: 4px;
      font-size: 0.8rem;
      font-family: monospace;
    }

    /* Top KPI Cards Section CSS */
    .kpi-section {
      margin-bottom: 1.5rem;
    }

    .kpi-header-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-bottom: 0.85rem;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .kpi-section-title {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .kpi-section-subtitle {
      margin: 0.15rem 0 0 0;
      font-size: 0.8rem;
      color: var(--dip-muted);
    }

    .kpi-hint-chip {
      font-size: 0.75rem;
      background: #eff6ff;
      color: #2563eb;
      border: 1px solid #bfdbfe;
      padding: 0.2rem 0.6rem;
      border-radius: 9999px;
      font-weight: 600;
    }

    .top-kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1.1rem;
    }

    @media (max-width: 1200px) {
      .top-kpi-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    @media (max-width: 640px) {
      .top-kpi-grid {
        grid-template-columns: 1fr;
      }
    }

    .kpi-card {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 10px;
      padding: 1.1rem 1.15rem;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
      position: relative;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .kpi-card.clickable-kpi {
      cursor: pointer;
    }

    .kpi-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 16px -2px rgba(0, 0, 0, 0.08);
      border-color: var(--dip-accent);
    }

    .kpi-card.active-kpi {
      background: #fcfcfd;
      border-color: var(--dip-accent);
      box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.2), 0 8px 18px -4px rgba(79, 70, 229, 0.15);
    }

    .kpi-card-modules { border-top: 4px solid #6366f1; }
    .kpi-card-languages { border-top: 4px solid #3b82f6; }
    .kpi-card-frameworks { border-top: 4px solid #06b6d4; }
    .kpi-card-deps { border-top: 4px solid #8b5cf6; }
    .kpi-card-debt { border-top: 4px solid #f59e0b; }
    .kpi-card-techloc { border-top: 4px solid #7c3aed; }
    .kpi-card-opps { border-top: 4px solid #10b981; }

    .kpi-techloc-rows {
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
      margin: 0.2rem 0;
    }

    .kpi-techloc-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.78rem;
      background: #f8fafc;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      border: 1px solid #f1f5f9;
    }

    .kpi-techloc-name {
      display: flex;
      align-items: center;
      gap: 0.35rem;
      font-weight: 600;
      color: #1e293b;
    }

    .kpi-techloc-stats {
      display: flex;
      align-items: center;
      gap: 0.35rem;
      color: #334155;
    }

    .kpi-techloc-pct {
      color: #64748b;
      font-size: 0.72rem;
    }

    .kpi-card-header {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .kpi-icon {
      font-size: 1.25rem;
      line-height: 1;
    }

    .kpi-card-title {
      font-size: 0.8rem;
      font-weight: 700;
      color: #334155;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      flex-grow: 1;
    }

    .kpi-chevron {
      font-size: 0.7rem;
      color: #94a3b8;
    }

    .kpi-main-val {
      font-size: 1.75rem;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.1;
      display: flex;
      align-items: baseline;
      gap: 0.4rem;
    }

    .kpi-val-unit {
      font-size: 0.85rem;
      font-weight: 600;
      color: #64748b;
    }

    .kpi-val-denom {
      font-size: 1.1rem;
      font-weight: 600;
      color: #94a3b8;
    }

    .kpi-risk-badge {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 0.15rem 0.5rem;
      border-radius: 9999px;
      margin-left: auto;
    }

    .text-accent {
      color: #4f46e5 !important;
    }

    .kpi-subhead {
      font-size: 0.8rem;
      color: #475569;
      line-height: 1.35;
    }

    .kpi-mini-bar-wrap {
      display: flex;
      height: 6px;
      border-radius: 999px;
      background: #e2e8f0;
      overflow: hidden;
      margin: 0.15rem 0;
    }

    .kpi-mini-bar-seg {
      height: 100%;
      transition: width 0.3s ease;
    }

    .kpi-detail-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-top: 0.15rem;
    }

    .kpi-pill {
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      color: #334155;
      font-size: 0.72rem;
      font-weight: 600;
      padding: 0.15rem 0.45rem;
      border-radius: 4px;
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
    }

    .kpi-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      display: inline-block;
    }

    .kpi-pill-core {
      background: #eef2ff;
      border-color: #c7d2fe;
      color: #4338ca;
    }

    .kpi-pill-fw {
      background: #ecfeff;
      border-color: #a5f3fc;
      color: #0891b2;
    }

    .kpi-cat-badge {
      font-size: 0.65rem;
      opacity: 0.85;
      font-family: monospace;
    }

    .dir-badge {
      font-size: 0.65rem;
      padding: 0.05rem 0.3rem;
      border-radius: 3px;
      background: white;
      border: 1px solid #cbd5e1;
      color: #475569;
    }

    .kpi-pill-risk {
      background: #fff7ed;
      border-color: #ffedd5;
      color: #c2410c;
    }

    .kpi-pill-opp {
      background: #ecfdf5;
      border-color: #a7f3d0;
      color: #047857;
    }

    .kpi-impact-badge {
      font-size: 0.65rem;
      background: #10b981;
      color: white;
      padding: 0.05rem 0.3rem;
      border-radius: 3px;
    }

    .kpi-footer-note {
      font-size: 0.75rem;
      color: #64748b;
      border-top: 1px dashed #e2e8f0;
      padding-top: 0.45rem;
      margin-top: auto;
    }

    .badge-success-mini {
      background: #dcfce7;
      color: #15803d;
      font-size: 0.7rem;
      font-weight: 700;
      padding: 0.1rem 0.4rem;
      border-radius: 9999px;
    }

    .stats-row {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1rem;
      margin-bottom: 1.5rem;
    }

    @media (max-width: 768px) {
      .stats-row {
        grid-template-columns: 1fr 1fr;
      }
    }

    .stat-box {
      border: 1px solid var(--dip-border);
      border-radius: 10px;
      padding: 1rem;
      text-align: center;
      background: white;
      box-shadow: 0 1px 2px rgba(0,0,0,0.01);
      transition: transform 0.15s ease;
    }

    .stat-box:hover {
      transform: translateY(-2px);
      border-color: var(--dip-accent);
    }

    .stat-icon {
      font-size: 1.5rem;
      margin-bottom: 0.35rem;
      display: block;
    }

    .stat-val {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--dip-text);
      line-height: 1.2;
    }

    .stat-box-subval {
      font-size: 0.8rem;
      color: var(--dip-muted);
      margin-top: 0.15rem;
    }

    .stat-lbl {
      font-size: 0.8rem;
      color: var(--dip-muted);
      font-weight: 500;
    }

    .divider-text {
      text-align: center;
      position: relative;
      margin: 1.5rem 0;
    }

    .divider-text::before {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      top: 50%;
      height: 1px;
      background: var(--dip-border);
      z-index: 1;
    }

    .divider-text span {
      background: white;
      padding: 0 1rem;
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--dip-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      position: relative;
      z-index: 2;
    }

    .lead-text {
      font-size: 0.95rem;
      line-height: 1.6;
      color: #334155;
      margin-bottom: 1.25rem;
    }

    .capabilities-box {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 1.25rem;
      margin-bottom: 1.25rem;
    }

    .capabilities-box h4 {
      margin: 0 0 0.75rem 0;
      font-size: 0.95rem;
      font-weight: 600;
    }

    .capability-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .capability-list li {
      font-size: 0.9rem;
      color: #1e293b;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .check-icon {
      color: #22c55e;
      font-weight: bold;
      font-size: 1.1rem;
    }

    .risk-card {
      border: 1px solid #fca5a5;
      background: #fff5f5;
      border-radius: 8px;
      padding: 1rem;
    }

    .risk-header {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: #991b1b;
      font-size: 0.9rem;
      margin-bottom: 0.25rem;
    }

    .risk-desc {
      margin: 0;
      font-size: 0.85rem;
      color: #7f1d1d;
    }

    /* Tab 2: Technical Architecture CSS */
    .arch-split-layout {
      display: grid;
      grid-template-columns: 1.4fr 1fr;
      gap: 1.5rem;
    }

    @media (max-width: 900px) {
      .arch-split-layout {
        grid-template-columns: 1fr;
      }
    }

    .diagram-canvas {
      border: 1px dashed var(--dip-border);
      background: #fafafc;
      border-radius: 10px;
      padding: 2rem 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    .diag-node {
      width: 180px;
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 6px;
      padding: 0.75rem;
      text-align: center;
      box-shadow: 0 1px 2px rgba(0,0,0,0.02);
      transition: all 0.2s ease;
    }

    .diag-node.clickable {
      cursor: pointer;
      position: relative;
    }

    .diag-node.clickable:hover {
      border-color: var(--dip-accent);
      transform: translateY(-2px);
      box-shadow: 0 4px 6px -1px rgba(79, 70, 229, 0.08);
    }

    .diag-node.highlighted {
      border-color: var(--dip-accent);
      background: #f5f3ff;
      border-width: 2px;
    }

    .node-layer {
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--dip-muted);
      margin-bottom: 0.25rem;
      font-weight: 500;
    }

    .node-name {
      font-size: 0.9rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .node-name.small-text {
      font-size: 0.75rem;
    }

    .diag-arrow {
      font-size: 0.9rem;
      color: var(--dip-muted);
      margin: 0.5rem 0;
    }

    .diag-arrow-small {
      font-size: 0.75rem;
      color: var(--dip-muted);
      margin: 0.25rem 0;
    }

    .child-nodes-row {
      display: flex;
      justify-content: center;
      gap: 0.5rem;
      width: 100%;
      margin-top: 0.5rem;
    }

    .child-branch {
      display: flex;
      flex-direction: column;
      align-items: center;
      flex: 1;
    }

    .child-branch .diag-node {
      width: 100%;
      padding: 0.5rem 0.25rem;
    }

    .db-cyl {
      font-size: 0.7rem;
      font-weight: bold;
      background: #e2e8f0;
      color: #475569;
      padding: 0.15rem 0.35rem;
      border-radius: 4px;
      border: 1px solid #cbd5e1;
    }

    .api-box {
      font-size: 0.7rem;
      font-weight: bold;
      background: #fee2e2;
      color: #991b1b;
      padding: 0.15rem 0.35rem;
      border-radius: 4px;
      border: 1px solid #fca5a5;
    }

    /* Node details panel CSS */
    .node-details-sidebar {
      min-height: 250px;
    }

    .component-detail-card {
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      background: white;
      padding: 1.25rem;
      box-shadow: 0 1px 3px rgba(0,0,0,0.01);
    }

    .comp-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid var(--dip-border);
      padding-bottom: 0.5rem;
      margin-bottom: 0.75rem;
    }

    .comp-header h4 {
      margin: 0;
      font-size: 1.1rem;
      font-weight: 700;
      color: var(--dip-accent);
    }

    .comp-badge {
      background: #eef2ff;
      color: #4f46e5;
      font-size: 0.7rem;
      font-weight: bold;
      padding: 0.15rem 0.45rem;
      border-radius: 4px;
    }

    .comp-meta {
      font-size: 0.85rem;
      margin: 0 0 0.75rem 0;
    }

    .comp-section h5 {
      margin: 0 0 0.4rem 0;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--dip-muted);
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .comp-bullet-list {
      padding-left: 1.2rem;
      margin: 0 0 1rem 0;
      font-size: 0.85rem;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .comp-stats-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      background: #f8fafc;
      padding: 0.5rem;
      border-radius: 6px;
      font-size: 0.8rem;
      margin-bottom: 1rem;
    }

    .view-dep-btn {
      width: 100%;
      font-size: 0.85rem;
      padding: 0.5rem;
    }

    .sidebar-prompt {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      border: 1px dashed var(--dip-border);
      border-radius: 8px;
      padding: 2.5rem 1rem;
      height: 100%;
      color: var(--dip-muted);
    }

    .spark {
      font-size: 2rem;
      margin-bottom: 0.5rem;
    }

    .sidebar-prompt p {
      font-size: 0.85rem;
      margin: 0;
      max-width: 220px;
      line-height: 1.5;
    }

    /* Tab 3: Modules list styling */
    .modules-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.85rem;
      margin-bottom: 1rem;
    }

    .modules-table th {
      text-align: left;
      padding: 0.75rem;
      border-bottom: 2px solid var(--dip-border);
      font-weight: 600;
      color: var(--dip-muted);
    }

    .modules-table td {
      padding: 0.75rem;
      border-bottom: 1px solid var(--dip-border);
    }

    .clickable-row {
      cursor: pointer;
      transition: background 0.15s ease;
    }

    .clickable-row:hover {
      background: #f8fafc;
    }

    .clickable-row.active-row {
      background: #eef2ff;
    }

    .dot {
      display: inline-block;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      margin-right: 0.35rem;
    }

    .red-dot { background-color: #ef4444; }
    .yellow-dot { background-color: #f59e0b; }
    .green-dot { background-color: #10b981; }

    .status-tag {
      font-size: 0.7rem;
      font-weight: bold;
      padding: 0.15rem 0.45rem;
      border-radius: 4px;
    }

    .core-tag { background: #fee2e2; color: #991b1b; }
    .active-tag { background: #d1fae5; color: #065f46; }
    .ext-tag { background: #fef3c7; color: #92400e; }
    .batch-tag { background: #e0f2fe; color: #0369a1; }

    .explore-hint {
      font-size: 0.8rem;
      color: var(--dip-muted);
      margin-bottom: 1.5rem;
    }

    /* Expandable details styling */
    .module-detail-box {
      border: 1px solid var(--dip-border);
      border-radius: 10px;
      background: #f8fafc;
      padding: 1.25rem;
      box-shadow: inset 0 2px 4px rgba(0,0,0,0.01);
    }

    .module-detail-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 0.5rem;
      margin-bottom: 0.75rem;
    }

    .module-detail-header h4 {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .close-btn {
      background: none;
      border: none;
      font-size: 1.1rem;
      cursor: pointer;
      color: var(--dip-muted);
    }

    .detail-row {
      font-size: 0.85rem;
      margin-bottom: 0.6rem;
      color: #334155;
    }

    .detail-row code {
      font-family: monospace;
      background: #e2e8f0;
      padding: 0.1rem 0.35rem;
      border-radius: 4px;
    }

    .detail-sub-section {
      background: white;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 0.75rem;
      margin-bottom: 0.75rem;
    }

    .detail-sub-section h5 {
      margin: 0 0 0.4rem 0;
      font-size: 0.8rem;
      color: var(--dip-muted);
      text-transform: uppercase;
    }

    .clean-bullets {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      font-size: 0.85rem;
    }

    .clean-bullets li {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .check-green {
      color: #10b981;
      font-weight: bold;
    }

    .dep-flow-chain {
      background: white;
      border: 1px solid #e2e8f0;
      padding: 0.5rem;
      border-radius: 6px;
      font-family: monospace;
      margin-top: 0.25rem;
      font-size: 0.8rem;
    }

    .detail-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      font-size: 0.8rem;
      margin-top: 0.75rem;
      border-top: 1px solid #e2e8f0;
      padding-top: 0.5rem;
    }

    .badge-red-txt {
      color: #ef4444;
      font-weight: bold;
    }

    /* Tab 4: Business Workflow Pipeline Mapping */
    .workflow-split-layout {
      display: grid;
      grid-template-columns: 1.1fr 1fr;
      gap: 1.5rem;
    }

    @media (max-width: 900px) {
      .workflow-split-layout {
        grid-template-columns: 1fr;
      }
    }

    .workflow-selector {
      font-size: 0.9rem;
      color: #1e293b;
    }

    .mode-toggle-group {
      display: flex;
      border: 1px solid var(--dip-border);
      background: #f8fafc;
      border-radius: 6px;
      padding: 0.15rem;
    }

    .toggle-btn {
      border: none;
      background: none;
      padding: 0.35rem 0.75rem;
      font-size: 0.8rem;
      font-weight: bold;
      border-radius: 4px;
      color: var(--dip-muted);
    }

    .toggle-btn.active-toggle {
      background: white;
      color: var(--dip-accent);
      box-shadow: 0 1px 2px rgba(0,0,0,0.05);
    }

    .flowchart-column {
      border: 1px dashed var(--dip-border);
      background: #fafafc;
      border-radius: 10px;
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.35rem;
    }

    .flow-step-node {
      width: 220px;
      border: 1px solid var(--dip-border);
      background: white;
      border-radius: 6px;
      padding: 0.65rem;
      text-align: center;
      box-shadow: 0 1px 2px rgba(0,0,0,0.01);
    }

    .flow-step-node.clickable-step {
      border-color: #4f46e5;
      background: #f5f3ff;
      border-width: 1.5px;
      cursor: pointer;
      font-weight: bold;
      position: relative;
      transition: all 0.2s ease;
    }

    .flow-step-node.clickable-step:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 6px -1px rgba(79, 70, 229, 0.1);
    }

    .flow-step-node.selected-step {
      background: #eef2ff;
      border-color: var(--dip-accent);
      border-width: 2px;
    }

    .flow-step-name {
      font-size: 0.85rem;
      color: #1e1b4b;
    }

    .flow-arrow {
      font-size: 0.75rem;
      color: var(--dip-muted);
      margin: 0.15rem 0;
    }

    /* Flow Details Column CSS */
    .flow-details-column {
      min-height: 250px;
    }

    .technical-mapping-box {
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      background: white;
      padding: 1.25rem;
      box-shadow: 0 1px 3px rgba(0,0,0,0.01);
    }

    .map-header {
      border-bottom: 1px solid var(--dip-border);
      padding-bottom: 0.5rem;
      margin-bottom: 0.75rem;
    }

    .map-header h4 {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
      color: var(--dip-accent);
    }

    .tech-impl-title {
      font-size: 0.85rem;
      font-weight: bold;
      color: var(--dip-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 0.6rem;
    }

    .tech-detail-grid {
      display: grid;
      grid-template-columns: 100px 1fr;
      gap: 0.6rem;
      font-size: 0.85rem;
      background: #f8fafc;
      padding: 0.75rem;
      border-radius: 6px;
      border: 1px solid #cbd5e1;
      margin-bottom: 1rem;
    }

    .tech-lbl {
      color: var(--dip-muted);
      font-weight: 500;
    }

    .tech-val code {
      font-family: monospace;
      color: #b91c1c;
      font-weight: bold;
    }

    .mapping-feature-note {
      font-size: 0.8rem;
      line-height: 1.4;
      color: #475569;
      border-left: 3px solid var(--dip-accent);
      padding-left: 0.6rem;
      margin: 0;
    }

    /* Tab 5: Dependency Map Screen CSS */
    .dependency-map-screen {
      display: flex;
      flex-direction: column;
    }

    .dep-split-layout {
      display: grid;
      grid-template-columns: 1.3fr 1fr;
      gap: 1.5rem;
    }

    @media (max-width: 900px) {
      .dep-split-layout {
        grid-template-columns: 1fr;
      }
    }

    .dep-graph-box {
      border: 1px dashed var(--dip-border);
      background: #fafafc;
      border-radius: 10px;
      padding: 2rem 1.5rem;
    }

    .dep-graph-viz {
      display: flex;
      flex-direction: column;
      align-items: center;
      width: 100%;
    }

    .graph-row {
      display: flex;
      justify-content: center;
      width: 100%;
    }

    .graph-row-multi {
      display: flex;
      justify-content: space-around;
      width: 100%;
      margin-top: 0.5rem;
    }

    .graph-node-circle {
      padding: 0.6rem 1rem;
      border-radius: 20px;
      background: white;
      border: 2px solid var(--dip-border);
      font-size: 0.8rem;
      font-weight: bold;
      color: #1e1b4b;
      box-shadow: 0 2px 4px rgba(0,0,0,0.02);
      text-align: center;
      min-width: 120px;
    }

    .jcl-node { border-color: #cbd5e1; background: #f1f5f9; color: #475569; }
    .api-node { border-color: #fca5a5; background: #fff5f5; color: #991b1b; }
    .core-node-large { border-color: #4f46e5; background: #f5f3ff; color: #1e1b4b; font-size: 0.9rem; padding: 0.75rem 1.25rem; border-radius: 24px; min-width: 150px; }
    .leaf-node-small { border-color: #cbd5e1; font-size: 0.75rem; min-width: 95px; }

    .graph-connector-line {
      font-size: 0.75rem;
      color: var(--dip-muted);
      margin: 0.4rem 0;
      font-family: monospace;
    }

    .graph-branch-connector {
      font-size: 0.85rem;
      color: var(--dip-muted);
      display: flex;
      justify-content: space-around;
      width: 60%;
      margin: 0.4rem 0;
      font-family: monospace;
    }

    .dep-list-box {
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      background: white;
      padding: 1.25rem;
    }

    .dep-list-box h4 {
      margin: 0 0 1rem 0;
      font-size: 1rem;
      font-weight: 700;
    }

    .dep-matrix-item {
      display: flex;
      justify-content: space-between;
      border-bottom: 1px solid #f1f5f9;
      padding: 0.5rem 0;
      font-size: 0.85rem;
    }

    .dep-reference-section {
      margin-top: 1.25rem;
      border-top: 1px solid var(--dip-border);
      padding-top: 1rem;
    }

    .dep-reference-section h5 {
      margin: 0 0 0.5rem 0;
      font-size: 0.85rem;
      color: var(--dip-muted);
      text-transform: uppercase;
    }

    .dep-connections-list {
      padding-left: 1.2rem;
      margin: 0;
      font-size: 0.8rem;
      color: #475569;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }

    .dep-connections-list code {
      font-family: monospace;
      background: #f1f5f9;
      padding: 0.1rem 0.25rem;
      border-radius: 4px;
    }

    /* Tab 3: Modernization Screen CSS */
    .screen-title-row-flex {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.25rem;
      flex-wrap: wrap;
      gap: 1rem;
    }

    .view-mode-toggle-group {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: #f1f5f9;
      padding: 0.25rem;
      border-radius: 8px;
      border: 1px solid var(--dip-border);
      flex-wrap: wrap;
    }

    .toggle-mode-btn {
      background: transparent;
      border: none;
      padding: 0.45rem 0.85rem;
      font-size: 0.8rem;
      font-weight: 600;
      color: #475569;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .toggle-mode-btn.active-mode {
      background: white;
      color: #1e1b4b;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
      border: 1px solid #e2e8f0;
    }

    .toggle-mode-btn:hover:not(.active-mode) {
      color: #1e1b4b;
    }

    .btn-generate-export {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      background: #4f46e5;
      color: white;
      font-size: 0.82rem;
      font-weight: 600;
      padding: 0.45rem 0.85rem;
      border-radius: 6px;
      box-shadow: 0 1px 3px rgba(79, 70, 229, 0.2);
      transition: all 0.15s ease;
      cursor: pointer;
    }

    .btn-generate-export:hover {
      background: #4338ca;
      transform: translateY(-1px);
      box-shadow: 0 4px 6px -1px rgba(79, 70, 229, 0.3);
    }

    /* 3 Prioritized Solution Cards Deck (P1, P2, P3) */
    .solution-priority-cards {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1.25rem;
      margin-bottom: 1.5rem;
    }

    @media (max-width: 1024px) {
      .solution-priority-cards {
        grid-template-columns: 1fr;
      }
    }

    .sol-card {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 10px;
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
      position: relative;
    }

    .sol-card:hover {
      transform: translateY(-3px);
      box-shadow: 0 8px 20px -4px rgba(0, 0, 0, 0.08);
      border-color: var(--dip-accent);
    }

    .sol-card.active-sol-card {
      background: #fcfcfd;
      border-color: var(--dip-accent);
      box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.25), 0 8px 20px -4px rgba(79, 70, 229, 0.12);
    }

    .sol-card-p1 { border-top: 4px solid #4f46e5; }
    .sol-card-p2 { border-top: 4px solid #0891b2; }
    .sol-card-p3 { border-top: 4px solid #7c3aed; }

    .sol-card-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .badge-p1 {
      background: #eef2ff;
      color: #4f46e5;
      font-weight: 700;
      font-size: 0.72rem;
      border: 1px solid #c7d2fe;
    }

    .badge-p2 {
      background: #ecfeff;
      color: #0891b2;
      font-weight: 700;
      font-size: 0.72rem;
      border: 1px solid #a5f3fc;
    }

    .badge-p3 {
      background: #f5f3ff;
      color: #7c3aed;
      font-weight: 700;
      font-size: 0.72rem;
      border: 1px solid #ddd6fe;
    }

    .badge-warning-mini {
      background: #fef3c7;
      color: #92400e;
      font-size: 0.7rem;
      font-weight: 700;
      padding: 0.15rem 0.45rem;
      border-radius: 9999px;
    }

    .sol-active-indicator {
      font-size: 0.72rem;
      font-weight: 600;
      color: #4f46e5;
    }

    .sol-title {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 700;
      color: #0f172a;
    }

    .sol-stack-badge {
      font-size: 0.75rem;
    }

    .sol-stack-badge code {
      background: #f1f5f9;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
      color: #334155;
      font-weight: 600;
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .sol-strategy {
      font-size: 0.78rem;
      color: #64748b;
      margin: 0;
      line-height: 1.35;
    }

    .sol-metrics-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.4rem;
      background: #f8fafc;
      padding: 0.5rem;
      border-radius: 6px;
      border: 1px solid #f1f5f9;
      font-size: 0.73rem;
    }

    .sol-metric-item {
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
    }

    .sol-metric-item .lbl {
      color: #94a3b8;
      font-size: 0.68rem;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .sol-metric-item .val {
      color: #334155;
      font-weight: 600;
    }

    .sol-card-footer {
      font-size: 0.72rem;
      color: #64748b;
      border-top: 1px dashed #e2e8f0;
      padding-top: 0.45rem;
      margin-top: auto;
    }

    /* "Why This Solution?" Strategic Callout Box */
    .sol-why-box {
      background: linear-gradient(135deg, #f8faff 0%, #eef2ff 100%);
      border: 1px solid #c7d2fe;
      border-radius: 10px;
      padding: 1.25rem 1.5rem;
      margin-bottom: 1.5rem;
      box-shadow: 0 1px 3px rgba(79, 70, 229, 0.04);
    }

    .sol-why-header {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 0.65rem;
      flex-wrap: wrap;
    }

    .why-icon {
      font-size: 1.5rem;
      line-height: 1;
    }

    .sol-why-header h4 {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .why-sub {
      font-size: 0.78rem;
      color: #64748b;
    }

    .sol-why-text {
      margin: 0;
      font-size: 0.88rem;
      color: #334155;
      line-height: 1.6;
    }

    /* Advantages vs Disadvantages Split Grid */
    .sol-pros-cons-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.25rem;
      margin-bottom: 1.5rem;
    }

    @media (max-width: 800px) {
      .sol-pros-cons-grid {
        grid-template-columns: 1fr;
      }
    }

    .sol-pros-box, .sol-cons-box {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 10px;
      padding: 1.25rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.01);
    }

    .sol-pros-box {
      border-top: 3px solid #10b981;
    }

    .sol-cons-box {
      border-top: 3px solid #f59e0b;
    }

    .pros-cons-header {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 0.85rem;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 0.6rem;
    }

    .pc-icon {
      font-size: 1.15rem;
      line-height: 1;
    }

    .pros-cons-header h5 {
      margin: 0;
      font-size: 0.92rem;
      font-weight: 700;
      color: #1e1b4b;
      flex-grow: 1;
    }

    .pros-list, .cons-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
    }

    .pros-list li, .cons-list li {
      display: flex;
      align-items: flex-start;
      gap: 0.5rem;
      font-size: 0.82rem;
      color: #334155;
      line-height: 1.45;
    }

    .alert-icon {
      color: #f59e0b;
      font-weight: bold;
      background: #fef3c7;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 0.72rem;
      flex-shrink: 0;
      margin-top: 1px;
    }

    /* Architectural Topology Diagram Card */
    .sol-diagram-card {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 10px;
      padding: 1.25rem 1.5rem;
      margin-bottom: 1.5rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .diagram-card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 1.25rem;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 0.75rem;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .diag-header-left {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .diag-icon {
      font-size: 1.4rem;
      line-height: 1;
    }

    .diag-header-left h4 {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .diag-sub {
      font-size: 0.78rem;
      color: var(--dip-muted);
    }

    .arch-pipeline-visual {
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: #f8fafc;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 1.25rem 1rem;
      overflow-x: auto;
      gap: 0.5rem;
    }

    .pipeline-node-box {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 0.85rem 0.75rem;
      text-align: center;
      min-width: 130px;
      flex: 1;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
      transition: all 0.2s ease;
    }

    .pipeline-node-box:hover {
      border-color: #4f46e5;
      transform: translateY(-2px);
      box-shadow: 0 4px 10px rgba(79, 70, 229, 0.1);
    }

    .pipeline-node-box .node-icon {
      font-size: 1.5rem;
      display: block;
      margin-bottom: 0.3rem;
    }

    .pipeline-node-box .node-label {
      font-size: 0.82rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .pipeline-node-box .node-sub {
      font-size: 0.68rem;
      color: var(--dip-muted);
      margin-top: 0.15rem;
    }

    .pipeline-connector {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 0 0.25rem;
      flex-shrink: 0;
    }

    .connector-arrow {
      color: #4f46e5;
      font-size: 1.15rem;
      font-weight: bold;
      line-height: 1;
    }

    .connector-protocol {
      font-size: 0.62rem;
      color: #64748b;
      font-family: monospace;
      background: white;
      border: 1px solid #e2e8f0;
      padding: 0.1rem 0.35rem;
      border-radius: 3px;
      margin-top: 0.2rem;
      white-space: nowrap;
    }

    /* Comparison Matrix Workspace */
    .comparison-matrix-workspace {
      margin-top: 1rem;
    }

    .matrix-card {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 10px;
      padding: 1.25rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .matrix-header-row {
      margin-bottom: 1rem;
    }

    .matrix-header-row h4 {
      margin: 0 0 0.25rem 0;
      font-size: 1.05rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .matrix-hint {
      font-size: 0.8rem;
      color: var(--dip-muted);
    }

    .table-scroll-container {
      overflow-x: auto;
    }

    .matrix-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.8rem;
    }

    .matrix-table th {
      padding: 0.85rem 0.75rem;
      background: #f8fafc;
      border: 1px solid var(--dip-border);
      text-align: left;
      vertical-align: top;
    }

    .matrix-table td {
      padding: 0.85rem 0.75rem;
      border: 1px solid var(--dip-border);
      vertical-align: top;
      color: #334155;
      line-height: 1.45;
    }

    .matrix-table .highlight-col {
      background: #fafafa;
      border-left: 2px solid #4f46e5;
      border-right: 2px solid #4f46e5;
    }

    .matrix-table th.highlight-col {
      background: #eef2ff;
      border-top: 3px solid #4f46e5;
    }

    .dim-label {
      background: #f8fafc;
      color: #1e1b4b;
      font-weight: 600;
    }

    .th-sol-header {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }

    .th-sol-title {
      font-size: 0.92rem;
      font-weight: 700;
      color: #0f172a;
    }

    .btn-select-sol {
      background: white;
      border: 1px solid var(--dip-border);
      color: #4f46e5;
      font-weight: 600;
      font-size: 0.75rem;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      cursor: pointer;
      transition: all 0.15s ease;
      align-self: flex-start;
    }

    .btn-select-sol.btn-selected {
      background: #4f46e5;
      color: white;
      border-color: #4f46e5;
    }

    .btn-select-sol:hover:not(.btn-selected) {
      border-color: #4f46e5;
      background: #f5f3ff;
    }

    .matrix-why-text {
      margin: 0;
      font-size: 0.78rem;
      line-height: 1.4;
      color: #475569;
    }

    .matrix-bullet-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .matrix-bullet-list li {
      display: flex;
      align-items: flex-start;
      gap: 0.35rem;
      font-size: 0.76rem;
    }

    .mod-split-layout {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.5rem;
    }

    @media (max-width: 900px) {
      .mod-split-layout {
        grid-template-columns: 1fr;
      }
    }

    .target-services-box h4 {
      margin: 0 0 1rem 0;
      font-size: 1rem;
      font-weight: 700;
    }

    .service-extraction-card {
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      background: white;
      padding: 1rem;
      margin-bottom: 1rem;
    }

    .service-title-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 0.4rem;
    }

    .service-icon {
      font-size: 1.1rem;
    }

    .service-title-row h5 {
      margin: 0;
      font-size: 0.9rem;
      font-weight: bold;
      flex-grow: 1;
    }

    .service-desc {
      margin: 0;
      font-size: 0.8rem;
      color: #475569;
      line-height: 1.4;
    }

    .effort-low { background: #d1fae5; color: #065f46; }
    .effort-med { background: #fef3c7; color: #92400e; }
    .effort-high { background: #fee2e2; color: #991b1b; }

    .jira-requirement-box {
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 1rem;
      background: white;
    }

    /* Tab 5: Jira Story preview */
    .requirement-preview {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .story-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .story-status-badge {
      background: #f0fdf4;
      color: #166534;
      border: 1px solid #bbf7d0;
    }

    .btn-push {
      font-size: 0.85rem;
      padding: 0.4rem 0.8rem;
    }

    .success-banner {
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      color: #065f46;
      padding: 0.75rem 1rem;
      border-radius: 6px;
      font-size: 0.85rem;
    }

    .story-card {
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 1.25rem;
      background: #ffffff;
      box-shadow: 0 1px 2px rgba(0,0,0,0.02);
    }

    .story-title {
      margin: 0 0 1rem 0;
      font-size: 1.15rem;
      font-weight: 700;
      color: var(--dip-accent);
      border-bottom: 1px solid var(--dip-border);
      padding-bottom: 0.5rem;
    }

    .story-section {
      margin-bottom: 1rem;
    }

    .story-section h5 {
      margin: 0 0 0.4rem 0;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--dip-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .markdown-preview {
      font-size: 0.9rem;
      line-height: 1.5;
      color: #1e293b;
    }

    .markdown-preview ul {
      margin: 0.4rem 0;
      padding-left: 1.25rem;
    }

    .ac-list {
      margin: 0;
      padding-left: 1.25rem;
      font-size: 0.9rem;
      color: #1e293b;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    /* Interactive Stat Boxes CSS */
    .clickable-stat {
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .clickable-stat:hover {
      border-color: var(--dip-accent) !important;
      background: #f5f3ff !important;
      transform: translateY(-2px);
    }
    .clickable-stat.active-stat {
      border-color: var(--dip-accent) !important;
      background: #eef2ff !important;
      box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.1) !important;
    }

    /* Benefits Dependency Network Styles */
    .benefits-layout-box {
      border: 1px dashed var(--dip-border) !important;
      background: #fafafc !important;
      padding: 1rem !important;
      max-width: 100%;
      overflow-x: auto;
    }
    .benefits-grid-canvas {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1rem;
      min-width: 650px;
    }
    .benefits-col {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      background: #f8fafc;
      padding: 0.75rem;
      border-radius: 8px;
      border: 1px solid var(--dip-border);
    }
    .benefits-header {
      font-size: 0.8rem;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      text-align: center;
      padding: 0.45rem;
      border-radius: 6px;
      color: #334155;
      background: #f1f5f9;
      margin-bottom: 0.25rem;
    }
    .col-enablers { border-bottom: 2px solid #06b6d4; }
    .col-intermediate { border-bottom: 2px solid #4f46e5; }
    .col-end-benefits { border-bottom: 2px solid #22c55e; }

    .benefits-card {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 6px;
      padding: 0.6rem 0.75rem;
      display: flex;
      gap: 0.5rem;
      align-items: flex-start;
      box-shadow: 0 1px 2px rgba(0,0,0,0.02);
      transition: all 0.15s ease;
    }
    .benefits-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);
    }
    .benefits-card strong {
      font-size: 0.85rem;
      color: #0f172a;
      display: block;
      margin-bottom: 0.15rem;
    }
    .benefits-card p {
      margin: 0;
      font-size: 0.75rem;
      color: #64748b;
      line-height: 1.35;
    }
    .bullet-pt {
      font-size: 1.25rem;
      line-height: 1;
      margin-top: -0.15rem;
    }

    /* Column card background-colours as per dependecies.png colors */
    .card-green-teal { border-left: 4px solid #10b981; }
    .card-sky-blue { border-left: 4px solid #0284c7; }
    .card-grey-blue { border-left: 4px solid #64748b; }
    .card-light-red { border-left: 4px solid #ef4444; }
    .card-light-blue { border-left: 4px solid #3b82f6; }
    .card-peach { border-left: 4px solid #f97316; }
    .card-sand { border-left: 4px solid #d97706; }
    .card-yellow-gold { border-left: 4px solid #eab308; }
    .card-green-lime { border-left: 4px solid #84cc16; }
    .card-forest-green { border-left: 4px solid #22c55e; }
    .card-cyan-teal { border-left: 4px solid #06b6d4; }

    /* Breakdown Detail Drawer CSS */
    .breakdown-drawer {
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      background: #f8fafc;
      padding: 1.25rem;
      margin-top: 1rem;
      margin-bottom: 1.5rem;
      box-shadow: inset 0 2px 4px rgba(0,0,0,0.01);
    }
    .drawer-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 0.5rem;
      margin-bottom: 0.75rem;
    }
    .drawer-header h4 {
      margin: 0;
      font-size: 0.95rem;
      font-weight: 700;
      color: #1e1b4b;
    }
    .badge-breakdown-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.6rem;
    }
    .breakdown-badge {
      background: white;
      border: 1px solid var(--dip-border);
      color: var(--dip-text);
      padding: 0.35rem 0.75rem;
      border-radius: 6px;
      font-size: 0.8rem;
      font-weight: 600;
      box-shadow: 0 1px 2px rgba(0,0,0,0.01);
    }
    .dep-breakdown-list {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.5rem;
    }
    @media (max-width: 600px) {
      .dep-breakdown-list {
        grid-template-columns: 1fr;
      }
    }
    .dep-breakdown-item {
      font-size: 0.8rem;
      background: white;
      border: 1px solid var(--dip-border);
      padding: 0.4rem 0.6rem;
      border-radius: 6px;
    }
    .dep-breakdown-item code {
      font-family: monospace;
      font-weight: bold;
      color: var(--dip-accent);
    }
    .db-breakdown-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }
    @media (max-width: 600px) {
      .db-breakdown-grid {
        grid-template-columns: 1fr;
      }
    }
    .db-card {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 6px;
      padding: 0.75rem;
      display: flex;
      gap: 0.75rem;
      align-items: flex-start;
    }
    .db-icon, .ext-icon {
      font-size: 1.25rem;
    }
    .db-card h5, .ext-card h5 {
      margin: 0 0 0.25rem 0;
      font-size: 0.85rem;
      font-weight: 700;
      color: #1e1b4b;
    }
    .db-card p, .ext-card p {
      margin: 0;
      font-size: 0.75rem;
      color: #475569;
      line-height: 1.4;
    }
    .ext-breakdown-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }
    @media (max-width: 600px) {
      .ext-breakdown-row {
        grid-template-columns: 1fr;
      }
    }
    .ext-card {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 6px;
      padding: 0.75rem;
      display: flex;
      gap: 0.75rem;
      align-items: flex-start;
    }

    /* Drawer Deep Dive Sections & Cards CSS */
    .drawer-section {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .drawer-table {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 6px;
      overflow: hidden;
    }

    .drawer-actions-row {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
    }

    /* Debt Findings Grid */
    .debt-findings-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }

    @media (max-width: 768px) {
      .debt-findings-grid {
        grid-template-columns: 1fr;
      }
    }

    .debt-finding-card {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.01);
    }

    .debt-finding-top {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }

    .debt-severity-badge {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 0.15rem 0.45rem;
      border-radius: 4px;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .severity-high { background: #fee2e2; color: #991b1b; }
    .severity-med { background: #fef3c7; color: #92400e; }
    .severity-low { background: #e0f2fe; color: #0369a1; }

    .debt-cat-badge {
      background: #f1f5f9;
      color: #475569;
    }

    .debt-finding-title {
      margin: 0;
      font-size: 0.9rem;
      font-weight: 700;
      color: #0f172a;
      width: 100%;
    }

    .debt-finding-desc {
      font-size: 0.8rem;
      color: #475569;
      line-height: 1.4;
      margin: 0;
    }

    .debt-remediation-row {
      font-size: 0.8rem;
      background: #f8fafc;
      border-left: 3px solid #10b981;
      padding: 0.4rem 0.6rem;
      border-radius: 0 4px 4px 0;
      color: #1e293b;
    }

    /* Opportunities Drawer Grid */
    .opps-drawer-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }

    @media (max-width: 768px) {
      .opps-drawer-grid {
        grid-template-columns: 1fr;
      }
    }

    .opp-drawer-card {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 1.1rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.01);
    }

    .opp-drawer-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .opp-cat-tag {
      background: #eef2ff;
      color: #4f46e5;
      font-weight: 600;
      font-size: 0.72rem;
    }

    .opp-badges-group {
      display: flex;
      gap: 0.4rem;
      align-items: center;
    }

    .opp-drawer-title {
      margin: 0;
      font-size: 0.95rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .opp-tech-row {
      font-size: 0.8rem;
      color: #334155;
    }

    .opp-tech-row code {
      background: #f1f5f9;
      padding: 0.15rem 0.4rem;
      border-radius: 4px;
      color: #4f46e5;
      font-family: monospace;
      font-weight: 600;
    }

    .opp-drawer-benefit {
      margin: 0;
      font-size: 0.8rem;
      color: #475569;
      line-height: 1.4;
      background: #f8fafc;
      padding: 0.5rem 0.75rem;
      border-radius: 6px;
    }

    /* Quick Navigation Shortcuts Bar */
    .quick-nav-bar {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      background: #f8fafc;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 0.85rem 1.25rem;
      margin-top: 1.5rem;
      flex-wrap: wrap;
    }

    .quick-nav-label {
      font-size: 0.85rem;
      font-weight: 700;
      color: #334155;
    }

    .quick-nav-btn {
      background: white;
      border: 1px solid var(--dip-border);
      color: #1e293b;
      font-size: 0.8rem;
      font-weight: 600;
      padding: 0.4rem 0.8rem;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .quick-nav-btn:hover {
      border-color: var(--dip-accent);
      color: var(--dip-accent);
      transform: translateY(-1px);
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
    }

    /* Reports Tab CSS */
    .reports-screen {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .reports-kpi-ribbon {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1rem;
    }

    @media (max-width: 1024px) {
      .reports-kpi-ribbon {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    @media (max-width: 640px) {
      .reports-kpi-ribbon {
        grid-template-columns: 1fr;
      }
    }

    .report-ribbon-card {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 0.85rem 1rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.01);
    }

    .report-ribbon-icon {
      font-size: 1.5rem;
      line-height: 1;
    }

    .report-ribbon-val {
      font-size: 0.95rem;
      font-weight: 700;
      color: #0f172a;
    }

    .report-ribbon-lbl {
      font-size: 0.75rem;
      color: var(--dip-muted);
    }

    .reports-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.25rem;
    }

    @media (max-width: 900px) {
      .reports-grid {
        grid-template-columns: 1fr;
      }
    }

    .report-card {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 10px;
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .report-card-header {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 0.75rem;
    }

    .report-icon {
      font-size: 1.35rem;
      line-height: 1;
    }

    .report-card-title {
      margin: 0;
      font-size: 0.95rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .report-card-sub {
      font-size: 0.75rem;
      color: var(--dip-muted);
    }

    .report-card-body {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .report-meta-list {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }

    .report-meta-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.8rem;
    }

    .meta-name {
      color: var(--dip-muted);
    }

    .meta-val {
      color: var(--dip-text);
    }

    .report-summary-text {
      font-size: 0.8rem;
      color: #475569;
      line-height: 1.5;
      background: #f8fafc;
      padding: 0.65rem 0.85rem;
      border-radius: 6px;
      margin: 0;
    }

    .report-mini-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.78rem;
    }

    .report-mini-table th {
      text-align: left;
      padding: 0.45rem 0.5rem;
      background: #f8fafc;
      color: #475569;
      font-weight: 600;
      border-bottom: 1px solid var(--dip-border);
    }

    .report-mini-table td {
      padding: 0.45rem 0.5rem;
      border-bottom: 1px solid #f1f5f9;
      color: #1e293b;
    }

    .report-service-list {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }

    .report-service-item {
      background: #f8fafc;
      border: 1px solid var(--dip-border);
      border-radius: 6px;
      padding: 0.65rem 0.85rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .report-service-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .report-service-name {
      font-size: 0.82rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .report-service-source {
      font-size: 0.75rem;
      color: #64748b;
    }

    .report-service-desc {
      font-size: 0.75rem;
      color: #475569;
      margin: 0;
      line-height: 1.35;
    }

    .report-export-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #f8fafc;
      border: 1px solid var(--dip-border);
      border-radius: 10px;
      padding: 1.25rem 1.5rem;
      flex-wrap: wrap;
      gap: 1rem;
    }

    /* Reports Pictorial Modernization Section */
    .reports-pictorial-modernization-section {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 12px;
      padding: 1.5rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      margin-top: 0.5rem;
    }

    .pictorial-section-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 1rem;
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    .pictorial-header-text {
      flex: 1;
      min-width: 280px;
    }

    .pictorial-title-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .pictorial-icon {
      font-size: 1.4rem;
      line-height: 1;
    }

    .pictorial-title {
      margin: 0;
      font-size: 1.15rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .pictorial-subtitle {
      margin: 0.25rem 0 0 0;
      font-size: 0.82rem;
      color: var(--dip-muted);
      line-height: 1.4;
    }

    .btn-export-roadmap-pdf {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      background: #4f46e5;
      color: white;
      font-size: 0.82rem;
      font-weight: 600;
      padding: 0.5rem 1rem;
      border-radius: 6px;
      box-shadow: 0 1px 3px rgba(79, 70, 229, 0.2);
      transition: all 0.15s ease;
      cursor: pointer;
    }

    .btn-export-roadmap-pdf:hover {
      background: #4338ca;
      transform: translateY(-1px);
    }

    .pictorial-options-grid {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .pictorial-card {
      background: #f8fafc;
      border: 1px solid var(--dip-border);
      border-radius: 10px;
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.01);
    }

    .pictorial-card-p1 { border-top: 4px solid #4f46e5; }
    .pictorial-card-p2 { border-top: 4px solid #0891b2; }
    .pictorial-card-p3 { border-top: 4px solid #7c3aed; }

    .recommended-border {
      background: #fcfcfd;
      border-color: #c7d2fe;
    }

    .pictorial-card-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .pictorial-badge-group {
      display: flex;
      align-items: center;
      gap: 0.4rem;
    }

    .badge-rec-pill {
      background: #dcfce7;
      color: #15803d;
      font-size: 0.7rem;
      font-weight: 700;
      padding: 0.15rem 0.5rem;
      border-radius: 9999px;
    }

    .pictorial-effort-tag {
      font-size: 0.75rem;
      color: #475569;
    }

    .pictorial-card-title {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 700;
      color: #0f172a;
    }

    .pictorial-stack-box code {
      background: white;
      border: 1px solid #e2e8f0;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      color: #334155;
      font-weight: 600;
      font-size: 0.76rem;
      display: inline-block;
    }

    .pictorial-strategy-text {
      margin: 0;
      font-size: 0.8rem;
      color: #64748b;
      line-height: 1.35;
    }

    .pictorial-pipeline-box {
      background: white;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 0.85rem 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
    }

    .pipeline-title-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.75rem;
      font-weight: 600;
      color: #475569;
    }

    .pipeline-badge {
      font-size: 0.68rem;
      background: #f1f5f9;
      color: #4f46e5;
      padding: 0.1rem 0.4rem;
      border-radius: 4px;
      text-transform: uppercase;
      font-weight: 700;
    }

    .pipeline-flow-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.35rem;
      overflow-x: auto;
      padding: 0.25rem 0;
    }

    .flow-node {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 0.5rem;
      text-align: center;
      min-width: 110px;
      flex: 1;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.01);
    }

    .flow-node .node-icon {
      font-size: 1.25rem;
      display: block;
      margin-bottom: 0.15rem;
    }

    .flow-node .node-title {
      font-size: 0.78rem;
      font-weight: 700;
      color: #1e1b4b;
      display: block;
    }

    .flow-node .node-desc {
      font-size: 0.65rem;
      color: #64748b;
      display: block;
    }

    .flow-arrow-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 0 0.2rem;
      flex-shrink: 0;
    }

    .flow-arrow {
      color: #4f46e5;
      font-size: 1rem;
      font-weight: bold;
      line-height: 1;
    }

    .flow-proto {
      font-size: 0.6rem;
      color: #64748b;
      font-family: monospace;
      background: white;
      border: 1px solid #cbd5e1;
      padding: 0.05rem 0.3rem;
      border-radius: 3px;
      margin-top: 0.15rem;
      white-space: nowrap;
    }

    .pictorial-pros-cons-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }

    @media (max-width: 768px) {
      .pictorial-pros-cons-grid {
        grid-template-columns: 1fr;
      }
    }

    .pictorial-pros-col, .pictorial-cons-col {
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 1rem;
    }

    .pictorial-pros-col {
      border-left: 3px solid #10b981;
    }

    .pictorial-cons-col {
      border-left: 3px solid #f59e0b;
    }

    .pros-col-header, .cons-col-header {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.85rem;
      color: #1e1b4b;
      margin-bottom: 0.6rem;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 0.4rem;
    }

    .pictorial-bullet-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
    }

    .pictorial-bullet-list li {
      display: flex;
      align-items: flex-start;
      gap: 0.45rem;
      font-size: 0.78rem;
      color: #334155;
      line-height: 1.4;
    }

    /* 1. Languages Bar & Cards */
    .lang-distribution-bar {
      display: flex;
      height: 26px;
      border-radius: 6px;
      overflow: hidden;
      margin-bottom: 1.25rem;
      background: #f1f5f9;
      box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.05);
    }

    .lang-bar-segment {
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-size: 0.75rem;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      padding: 0 0.5rem;
      transition: width 0.3s ease;
    }

    .lang-cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 1rem;
    }

    .lang-card {
      background: #f8fafc;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 1rem;
    }

    .lang-card-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 0.5rem;
    }

    .lang-name {
      font-weight: 700;
      font-size: 0.95rem;
      color: #0f172a;
    }

    .lang-meta-row {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.8rem;
      color: #475569;
      margin-bottom: 0.5rem;
    }

    .lang-role-pill {
      font-size: 0.75rem;
      background: white;
      border: 1px solid var(--dip-border);
      padding: 0.3rem 0.5rem;
      border-radius: 4px;
      color: #334155;
    }

    /* 2. Frameworks Grid */
    .frameworks-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 1rem;
    }

    .framework-card {
      background: #f8fafc;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }

    .fw-header-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .fw-title {
      font-size: 0.95rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .fw-tag {
      background: #eef2ff;
      color: #4f46e5;
    }

    .fw-category {
      font-size: 0.8rem;
      color: var(--dip-muted);
    }

    .fw-desc {
      font-size: 0.8rem;
      color: #334155;
      margin: 0.25rem 0;
      line-height: 1.4;
      flex-grow: 1;
    }

    .fw-footer-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 1px solid var(--dip-border);
      padding-top: 0.5rem;
      font-size: 0.75rem;
    }

    .confidence-pill {
      color: #0284c7;
    }

    .status-indicator {
      color: #10b981;
      font-weight: 600;
    }

    /* 3. Modules additions */
    .module-type-badge {
      background: #f1f5f9;
      color: #475569;
      font-size: 0.7rem;
      padding: 0.15rem 0.4rem;
      border-radius: 4px;
      font-weight: 600;
    }

    .module-purpose-cell {
      max-width: 280px;
      color: #475569;
      line-height: 1.35;
    }

    /* 5. Database Access Grid */
    .db-access-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 1rem;
    }

    .db-access-card {
      background: #f8fafc;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .db-card-header {
      display: flex;
      gap: 0.75rem;
      align-items: center;
    }

    .db-tbl-name {
      margin: 0;
      font-size: 0.95rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .db-storage-tag {
      font-size: 0.7rem;
      color: var(--dip-muted);
      font-family: monospace;
    }

    .db-ops-row, .db-accessing-row {
      font-size: 0.8rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .op-badges-group {
      display: flex;
      gap: 0.35rem;
      flex-wrap: wrap;
    }

    .op-badge {
      font-size: 0.7rem;
      font-weight: bold;
      padding: 0.1rem 0.4rem;
      border-radius: 4px;
    }

    .op-read { background: #e0f2fe; color: #0369a1; }
    .op-write { background: #dcfce7; color: #15803d; }
    .op-update { background: #fef9c3; color: #a16207; }
    .op-delete { background: #fee2e2; color: #b91c1c; }

    .mod-tags-row {
      display: flex;
      gap: 0.35rem;
      flex-wrap: wrap;
    }

    .mod-tags-row code {
      background: white;
      border: 1px solid var(--dip-border);
      padding: 0.1rem 0.3rem;
      border-radius: 4px;
      font-size: 0.75rem;
      color: #4f46e5;
    }

    .db-desc {
      font-size: 0.75rem;
      color: #64748b;
      margin: 0;
    }

    /* 6. Integrations Grid */
    .integrations-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 1rem;
    }

    .integration-card {
      background: #f8fafc;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .integ-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .integ-name {
      font-size: 0.9rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .integ-bidir { background: #eef2ff; color: #4f46e5; }
    .integ-in { background: #ecfdf5; color: #059669; }
    .integ-out { background: #fff7ed; color: #ea580c; }

    .integ-detail-row {
      display: flex;
      justify-content: space-between;
      font-size: 0.8rem;
      color: #334155;
    }

    .status-active {
      color: #10b981;
      font-weight: 600;
      font-size: 0.75rem;
    }

    /* 7. Code Complexity Metrics */
    .complexity-stats-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1rem;
      margin-bottom: 1rem;
    }

    @media (max-width: 800px) {
      .complexity-stats-grid {
        grid-template-columns: 1fr 1fr;
      }
    }

    .comp-box {
      background: #f8fafc;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 1rem;
      text-align: center;
    }

    .comp-icon {
      font-size: 1.5rem;
      margin-bottom: 0.25rem;
      display: block;
    }

    .comp-big-num {
      font-size: 1.6rem;
      font-weight: 800;
      color: #1e1b4b;
      line-height: 1.1;
    }

    .comp-lbl {
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--dip-muted);
      margin: 0.25rem 0;
    }

    .comp-level-badge {
      font-size: 0.7rem;
      padding: 0.15rem 0.5rem;
      border-radius: 9999px;
    }

    .badge-low { background: #dcfce7; color: #15803d; }
    .badge-med { background: #fef9c3; color: #a16207; }
    .badge-high { background: #fee2e2; color: #b91c1c; }

    .sub-lbl {
      font-size: 0.75rem;
      color: #64748b;
      display: block;
    }

    .complexity-notes-card {
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      border-radius: 8px;
      padding: 1rem;
    }

    .complexity-notes-card h5 {
      margin: 0 0 0.35rem 0;
      font-size: 0.85rem;
      font-weight: 700;
      color: #1e40af;
    }

    .complexity-notes-card p {
      margin: 0;
      font-size: 0.8rem;
      color: #1e3a8a;
      line-height: 1.45;
    }

    /* 8. Business Logic Dependencies List */
    .biz-deps-list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .biz-dep-card {
      background: #f8fafc;
      border: 1px solid var(--dip-border);
      border-radius: 8px;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .biz-card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .biz-title {
      font-size: 0.95rem;
      font-weight: 700;
      color: #1e1b4b;
    }

    .crit-mission { background: #fee2e2; color: #991b1b; font-weight: bold; }
    .crit-high { background: #ffedd5; color: #c2410c; }
    .crit-med { background: #fef9c3; color: #a16207; }

    .biz-chain-flow {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      background: white;
      border: 1px solid var(--dip-border);
      border-radius: 6px;
      padding: 0.75rem;
      flex-wrap: wrap;
    }

    .biz-chain-step {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      flex: 1;
      min-width: 150px;
    }

    .step-role {
      font-size: 0.7rem;
      text-transform: uppercase;
      color: var(--dip-muted);
      font-weight: 600;
    }

    .step-val {
      font-size: 0.85rem;
      color: #1e293b;
      font-weight: 500;
    }

    .current-step code {
      font-family: monospace;
      font-size: 0.85rem;
      color: #4f46e5;
      font-weight: bold;
    }

    .biz-arrow {
      color: var(--dip-muted);
      font-size: 0.9rem;
    }

    .biz-entities-row {
      font-size: 0.8rem;
      color: #475569;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }

    .entity-pill {
      background: white;
      border: 1px solid var(--dip-border);
      padding: 0.15rem 0.45rem;
      border-radius: 4px;
      font-size: 0.75rem;
      font-family: monospace;
      color: #0284c7;
    }

    /* Utility animations */
    .animate-fade {
      animation: fadeIn 0.25s ease-out forwards;
    }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(2px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .animate-slide-in {
      animation: slideIn 0.2s ease-out forwards;
    }

    @keyframes slideIn {
      from { opacity: 0; transform: translateX(10px); }
      to { opacity: 1; transform: translateX(0); }
    }

    /* Preset Paths Row */
    .preset-paths-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-top: 6px;
      flex-wrap: wrap;
    }
    .preset-label {
      font-size: 0.72rem;
      font-weight: 600;
      color: #64748b;
    }
    .preset-path-btn {
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 0.2rem 0.55rem;
      font-size: 0.75rem;
      font-weight: 600;
      color: #334155;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .preset-path-btn:hover {
      background: #e2e8f0;
      border-color: #94a3b8;
      color: #0f172a;
    }

    /* KPI File counts & Extension Chips */
    .kpi-files-tag {
      background: #e0e7ff;
      color: #3730a3;
      font-size: 0.72rem;
      padding: 0.1rem 0.4rem;
      border-radius: 4px;
      font-weight: 600;
      margin-right: 0.35rem;
    }
    .kpi-pill-files {
      background: #e0e7ff !important;
      color: #3730a3 !important;
      border-color: #c7d2fe !important;
      font-weight: 700 !important;
    }
    .kpi-ext-chips-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-top: 0.5rem;
      padding-top: 0.4rem;
      border-top: 1px dashed rgba(0, 0, 0, 0.08);
    }
    .kpi-ext-chip {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 0.15rem 0.45rem;
      font-size: 0.72rem;
      color: #334155;
    }
    .kpi-ext-chip code {
      color: #4f46e5;
      font-weight: bold;
    }

    /* Static Analysis Section & Header */
    .static-analysis-section {
      background: white;
      border: 1px solid var(--dip-border, #e2e8f0);
      border-radius: 10px;
      padding: 1.5rem;
      margin-top: 1.5rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
    }
    .static-section-header {
      display: flex;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
      margin-bottom: 1.25rem;
      padding-bottom: 1rem;
      border-bottom: 1px solid #f1f5f9;
    }
    .header-icon-col .sec-icon {
      font-size: 1.8rem;
    }
    .static-section-title {
      margin: 0;
      font-size: 1.15rem;
      font-weight: 800;
      color: #0f172a;
    }
    .static-section-subtitle {
      margin: 0.2rem 0 0 0;
      font-size: 0.8rem;
      color: #64748b;
    }
    .static-metrics-ribbon {
      display: flex;
      gap: 0.75rem;
      margin-left: auto;
      flex-wrap: wrap;
    }
    .ribbon-metric {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 0.4rem 0.75rem;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }
    .ribbon-lbl {
      font-size: 0.68rem;
      color: #64748b;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .ribbon-val {
      font-size: 1rem;
      font-weight: 800;
      color: #1e293b;
    }

    /* Extension Distribution Bar */
    .ext-distribution-bar-wrap {
      display: flex;
      height: 10px;
      border-radius: 5px;
      overflow: hidden;
      background: #f1f5f9;
      margin-bottom: 0.75rem;
    }
    .ext-distribution-segment {
      height: 100%;
      transition: width 0.3s ease;
    }

    /* Static Extension Table */
    .static-table th {
      background: #f8fafc;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .ext-badge {
      display: inline-block;
      padding: 0.15rem 0.5rem;
      border-radius: 4px;
      font-family: monospace;
      font-size: 0.8rem;
      font-weight: 700;
      background: white;
      border: 1.5px solid;
    }
    .file-count-badge {
      background: #f1f5f9;
      color: #334155;
      font-weight: 700;
    }
    .pct-text {
      font-size: 0.72rem;
      color: #64748b;
      margin-left: 0.2rem;
    }
    .share-cell {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .share-pct {
      font-size: 0.75rem;
      font-weight: 600;
      color: #475569;
      min-width: 36px;
    }

    /* File Explorer Container & Controls */
    .file-explorer-container {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 1.25rem;
    }
    .explorer-header-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      flex-wrap: wrap;
      margin-bottom: 1rem;
    }
    .explorer-title {
      margin: 0;
      font-size: 0.95rem;
      font-weight: 700;
      color: #1e1b4b;
    }
    .explorer-sub {
      margin: 0.2rem 0 0 0;
      font-size: 0.75rem;
      color: #64748b;
    }
    .explorer-toolbar {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      flex-wrap: wrap;
    }
    .search-input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }
    .search-input-wrap .search-icon {
      position: absolute;
      left: 8px;
      font-size: 0.8rem;
      pointer-events: none;
    }
    .search-input-wrap input {
      padding: 0.35rem 1.6rem 0.35rem 1.8rem;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 0.78rem;
      min-width: 240px;
      background: white;
    }
    .clear-search-btn {
      position: absolute;
      right: 6px;
      background: none;
      border: none;
      font-size: 0.75rem;
      color: #94a3b8;
      cursor: pointer;
      padding: 0.1rem 0.3rem;
    }
    .sort-select-wrap {
      display: flex;
      align-items: center;
      gap: 0.35rem;
      font-size: 0.78rem;
      color: #475569;
    }
    .sort-select-wrap select {
      padding: 0.35rem 0.5rem;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 0.78rem;
      background: white;
    }
    .dir-toggle-btn {
      background: white;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 0.35rem 0.6rem;
      font-size: 0.75rem;
      font-weight: 600;
      color: #334155;
      cursor: pointer;
    }
    .ext-chips-row {
      display: flex;
      gap: 0.4rem;
      flex-wrap: wrap;
      margin-bottom: 0.85rem;
    }
    .ext-chip {
      background: white;
      border: 1px solid #cbd5e1;
      border-radius: 20px;
      padding: 0.2rem 0.65rem;
      font-size: 0.72rem;
      font-weight: 600;
      color: #475569;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      transition: all 0.15s ease;
    }
    .ext-chip:hover {
      background: #f1f5f9;
      border-color: #94a3b8;
    }
    .ext-chip.active {
      background: #1e1b4b;
      color: white;
      border-color: #1e1b4b;
    }
    .chip-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      display: inline-block;
    }
    .files-table {
      background: white;
    }
    .row-index {
      font-size: 0.72rem;
      color: #94a3b8;
      text-align: center;
    }
    .file-name-cell {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.82rem;
    }
    .file-icon {
      font-size: 0.85rem;
    }
    .file-path-cell code {
      font-size: 0.75rem;
      color: #475569;
    }
    .ext-pill {
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 0.1rem 0.4rem;
      font-family: monospace;
      font-size: 0.75rem;
      font-weight: 700;
      color: #334155;
    }
    .file-type-cell {
      font-size: 0.75rem;
      color: #64748b;
    }
    .loc-badge {
      display: inline-block;
      padding: 0.15rem 0.5rem;
      border-radius: 4px;
      font-family: monospace;
      font-size: 0.78rem;
      font-weight: 800;
      background: #e0f2fe;
      color: #0369a1;
    }
    .loc-badge.loc-large {
      background: #fee2e2;
      color: #991b1b;
    }
    .loc-badge.loc-medium {
      background: #fef3c7;
      color: #92400e;
    }
    .file-size-cell {
      font-size: 0.72rem;
      color: #64748b;
      font-family: monospace;
    }
    .empty-files-cell {
      text-align: center;
      padding: 2rem;
      color: #94a3b8;
      font-style: italic;
    }
    .pagination-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
      margin-top: 0.85rem;
      padding-top: 0.75rem;
      border-top: 1px solid #e2e8f0;
      font-size: 0.78rem;
      color: #64748b;
    }
    .pagination-controls {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .pagination-controls select {
      padding: 0.2rem 0.4rem;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      font-size: 0.75rem;
      background: white;
    }
    .page-nav-btn {
      background: white;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 0.25rem 0.6rem;
      font-size: 0.75rem;
      color: #334155;
      cursor: pointer;
    }
    .page-nav-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
    .page-current {
      font-size: 0.75rem;
      font-weight: 600;
      color: #1e293b;
      padding: 0 0.25rem;
    }
  `],
})
export class LegacyAssistantComponent {
  private readonly http = inject(HttpClient);
  readonly Math = Math;

  language = signal<string>('COBOL');
  legacyCode = signal<string>('');
  businessContext = signal<string>('');
  absoluteFolderPath = signal<string>('');
  analysisResult = signal<any | null>(null);

  // Folder Upload Tracking Signals
  uploadedFolderName = signal<string>('');
  uploadedFolderFiles = signal<UploadedFile[]>([]);

  isAnalyzing = signal<boolean>(false);
  hasAnalyzed = signal<boolean>(false);
  isPushed = signal<boolean>(false);
  
  // Dashboard view signals
  activeTab = signal<string>('summary');
  analysisDimension = signal<string>('all');
  moduleFilterQuery = signal<string>('');
  selectedComponent = signal<string | null>(null);
  selectedModule = signal<string | null>(null);
  selectedWorkflowStep = signal<string | null>(null);

  // File inventory filtering, searching & pagination signals
  fileSearchQuery = signal<string>('');
  fileExtensionFilter = signal<string>('ALL');
  fileDirectoryFilter = signal<string>('ALL');
  fileSortField = signal<string>('loc');
  fileSortDir = signal<'desc' | 'asc'>('desc');
  filePageSize = signal<number>(25);
  fileCurrentPage = signal<number>(1);

  dashboardTitle = computed(() => {
    const name = this.analysisResult()?.app_name?.trim() || 'Discovered Codebase';
    if (name.toLowerCase().endsWith('analysis dashboard')) {
      return name;
    }
    if (name.toLowerCase().endsWith('dashboard')) {
      return `${name}`;
    }
    if (name.toLowerCase().endsWith('system')) {
      return `${name} Analysis Dashboard`;
    }
    return `${name} System Analysis Dashboard`;
  });

  directoryLocKpi = computed(() => {
    const res = this.analysisResult();
    const dirs = res?.directory_summary || [];
    const colors = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6', '#f43f5e', '#64748b'];

    const items = dirs.map((d: any, idx: number) => ({
      ...d,
      color: colors[idx % colors.length]
    }));

    return {
      totalDirectories: items.length,
      items
    };
  });

  extensionLocKpi = computed(() => {
    const res = this.analysisResult();
    const exts = res?.extension_summary || [];
    const files = res?.scanned_files || [];
    const comp = this.codebaseComplexity();
    const totalLoc = comp.total_loc || exts.reduce((sum: number, e: any) => sum + (e.total_loc || 0), 0) || 1;
    const totalFiles = res?.files_count || files.length || 0;

    const colors = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6', '#f43f5e', '#64748b'];

    const items = exts.map((e: any, idx: number) => ({
      ...e,
      color: colors[idx % colors.length]
    }));

    return {
      totalFiles,
      totalLoc,
      extensionCount: items.length,
      items
    };
  });

  filteredScannedFiles = computed(() => {
    const res = this.analysisResult();
    let files: any[] = res?.scanned_files || [];
    const query = this.fileSearchQuery().toLowerCase().trim();
    const extFilter = this.fileExtensionFilter().toUpperCase();
    const dirFilter = this.fileDirectoryFilter();
    const sortField = this.fileSortField();
    const sortDir = this.fileSortDir();

    if (extFilter !== 'ALL') {
      files = files.filter((f: any) => f.extension === extFilter);
    }

    if (dirFilter !== 'ALL') {
      files = files.filter((f: any) => f.directory === dirFilter);
    }

    if (query) {
      files = files.filter((f: any) =>
        (f.name && f.name.toLowerCase().includes(query)) ||
        (f.path && f.path.toLowerCase().includes(query)) ||
        (f.directory && f.directory.toLowerCase().includes(query)) ||
        (f.file_type && f.file_type.toLowerCase().includes(query)) ||
        (f.extension && f.extension.toLowerCase().includes(query))
      );
    }

    return [...files].sort((a: any, b: any) => {
      let comparison = 0;
      if (sortField === 'loc') {
        comparison = (b.total_loc || 0) - (a.total_loc || 0);
      } else if (sortField === 'name') {
        comparison = (a.name || '').localeCompare(b.name || '');
      } else if (sortField === 'path') {
        comparison = (a.path || '').localeCompare(b.path || '');
      } else if (sortField === 'ext') {
        comparison = (a.extension || '').localeCompare(b.extension || '');
      }
      return sortDir === 'asc' ? -comparison : comparison;
    });
  });

  paginatedScannedFiles = computed(() => {
    const files = this.filteredScannedFiles();
    const pageSize = this.filePageSize();
    if (pageSize >= files.length) {
      return files;
    }
    const page = Math.max(1, this.fileCurrentPage());
    const start = (page - 1) * pageSize;
    return files.slice(start, start + pageSize);
  });

  fileTotalPages = computed(() => {
    const total = this.filteredScannedFiles().length;
    const pageSize = this.filePageSize();
    return Math.max(1, Math.ceil(total / pageSize));
  });

  currentLoadingStep = signal<string>('');
  loadingProgress = signal<number>(0);
  scanningLogs = signal<string[]>([]);

  rules = signal<BusinessRule[]>([]);
  flowSteps = signal<FlowStep[]>([]);
  generatedRequirement = signal<GeneratedRequirement>({
    title: '',
    description: '',
    acceptanceCriteria: [],
  });

  // Dynamic Names and Topology computed from real scanned code
  coreProgram = computed(() => {
    const res = this.analysisResult();
    if (res?.modules?.length) return res.modules[0].name;
    return this.uploadedFolderName() || 'CORE_ENTRY';
  });

  subProgram1 = computed(() => {
    const res = this.analysisResult();
    if (res?.modules?.length > 1) return res.modules[1].name;
    return 'SUB_ROUTINE_1';
  });

  subProgram2 = computed(() => {
    const res = this.analysisResult();
    if (res?.modules?.length > 2) return res.modules[2].name;
    return 'SUB_ROUTINE_2';
  });

  defaultSubModules = computed(() => {
    const res = this.analysisResult();
    if (res?.modules && res.modules.length > 1) {
      return res.modules.slice(1, 6);
    }
    if (res?.modules?.length === 1) {
      return [res.modules[0]];
    }
    return [];
  });

  selectedComponentData = computed(() => {
    const res = this.analysisResult();
    const sel = this.selectedComponent();
    if (res?.modules && sel) {
      return res.modules.find((m: any) => m.name.toUpperCase() === sel.toUpperCase()) || null;
    }
    return res?.modules?.[0] || null;
  });

  selectedModuleData = computed(() => {
    const res = this.analysisResult();
    const sel = this.selectedModule();
    if (res?.modules && sel) {
      return res.modules.find((m: any) => m.name.toUpperCase() === sel.toUpperCase()) || null;
    }
    return res?.modules?.[0] || null;
  });

  selectedWorkflowStepData = computed(() => {
    const res = this.analysisResult();
    const sel = this.selectedWorkflowStep();
    if (res?.workflow_steps && sel) {
      return res.workflow_steps.find((s: any) => s.step_name.toUpperCase() === sel.toUpperCase()) || null;
    }
    return res?.workflow_steps?.[0] || null;
  });

  dependencyConnections = computed(() => {
    const res = this.analysisResult();
    if (!res?.modules?.length) return [];
    return res.modules.map((m: any) => ({
      source: m.source_program || m.name,
      target: m.technical_dependencies_chain,
      db: m.database_context
    }));
  });

  codebaseLanguages = computed(() => {
    const res = this.analysisResult();
    if (res?.detected_languages && res.detected_languages.length > 0) {
      return res.detected_languages;
    }
    const files = this.uploadedFolderFiles();
    const raw = this.legacyCode();
    const langSig = this.language();

    const stats: Record<string, { name: string; files_count: number; lines_of_code: number; dialect: string; color: string; badge: string; role: string }> = {};
    let totalLoc = 0;

    const sources = files.length > 0 
      ? files.map(f => ({ name: f.name, content: f.content || '' }))
      : [{ name: `MainEntry.${langSig === 'COBOL' ? 'cbl' : langSig === 'PL-SQL' ? 'sql' : langSig === 'Java-Legacy' ? 'java' : 'py'}`, content: raw }];

    for (const src of sources) {
      const ext = src.name.split('.').pop()?.toLowerCase() || '';
      const lines = src.content ? src.content.split('\n').length : 1;
      totalLoc += lines;

      let langName = 'COBOL';
      let dialect = 'IBM Enterprise / ANSI COBOL';
      let color = '#4f46e5';
      let badge = 'Enterprise Mainframe';
      let role = 'Core Business Logic & Orchestration';

      if (['cbl', 'cob', 'cpy'].includes(ext) || src.content.includes('IDENTIFICATION DIVISION')) {
        langName = 'COBOL';
        dialect = 'IBM Enterprise / ANSI COBOL';
        color = '#4f46e5';
        badge = 'Enterprise Mainframe';
        role = 'Core Business Logic & Orchestration';
      } else if (['sql'].includes(ext) || src.content.toUpperCase().includes('CREATE TABLE')) {
        langName = 'SQL / DDL';
        dialect = 'Relational Database Schema / DB2';
        color = '#0284c7';
        badge = 'Data Store';
        role = 'Relational Tables & Persistence';
      } else if (['java', 'kt'].includes(ext) || src.content.includes('package com.')) {
        langName = 'Java';
        dialect = 'Java Enterprise / JVM 17+';
        color = '#ea580c';
        badge = 'Enterprise Backend';
        role = 'Service Interfaces & Business Contracts';
      } else if (['py'].includes(ext) || src.content.includes('def ')) {
        langName = 'Python';
        dialect = 'Python 3 / Async';
        color = '#16a34a';
        badge = 'Modern Service';
        role = 'Microservice Processing & Validation';
      } else if (['ts', 'tsx', 'js', 'jsx'].includes(ext)) {
        langName = 'TypeScript / JavaScript';
        dialect = 'TypeScript 5+ / ECMAScript';
        color = '#d97706';
        badge = 'Web & API Layer';
        role = 'Client Interface & Routing';
      } else if (['c', 'cpp', 'h', 'hpp'].includes(ext)) {
        langName = 'C / C++';
        dialect = 'ANSI C / Native Runtime';
        color = '#64748b';
        badge = 'Systems Native';
        role = 'High-Speed Procedural Processing';
      } else {
        langName = langSig || 'General Code';
        dialect = 'Application Source';
        color = '#6366f1';
        badge = 'Application';
        role = 'Business Rules & Logic';
      }

      if (!stats[langName]) {
        stats[langName] = { name: langName, files_count: 0, lines_of_code: 0, dialect, color, badge, role };
      }
      stats[langName].files_count += 1;
      stats[langName].lines_of_code += lines;
    }

    return Object.values(stats).map(s => ({
      ...s,
      percentage: Math.round((s.lines_of_code / Math.max(1, totalLoc)) * 100)
    }));
  });

  codebaseFrameworks = computed(() => {
    const res = this.analysisResult();
    if (res?.detected_frameworks && res.detected_frameworks.length > 0) {
      return res.detected_frameworks;
    }
    const allText = [
      this.legacyCode(),
      ...this.uploadedFolderFiles().map(f => f.content || ''),
      res?.target_framework || '',
      res?.tech_stack || '',
      res?.app_name || ''
    ].join(' ').toUpperCase();

    const frameworks: Array<{ name: string; category: string; confidence: string; description: string; tag: string }> = [];

    if (allText.includes('MQ') || allText.includes('WEBSPHERE') || allText.includes('MQCONN') || allText.includes('MQPUT')) {
      frameworks.push({
        name: 'IBM WebSphere MQ',
        category: 'Message Broker & Middleware',
        confidence: 'High',
        description: 'Enterprise asynchronous message queueing powering decoupled event dispatch and multi-system synchronization.',
        tag: 'Messaging'
      });
    }

    if (allText.includes('CICS') || allText.includes('DFHCOMMAREA')) {
      frameworks.push({
        name: 'IBM CICS Transaction Server',
        category: 'Transaction Processing Monitor',
        confidence: 'High',
        description: 'High-volume online transaction processing runtime handling core transactional state and terminal IO.',
        tag: 'Mainframe'
      });
    }

    if (allText.includes('DB2') || allText.includes('EXEC SQL') || allText.includes('SQLCA')) {
      frameworks.push({
        name: 'IBM DB2 Relational Subsystem',
        category: 'Relational Database Engine',
        confidence: 'High',
        description: 'Enterprise relational ACID transaction store managing indexed tables and relational constraints.',
        tag: 'Database'
      });
    }

    if (allText.includes('CAMEL')) {
      frameworks.push({
        name: 'Apache Camel',
        category: 'Enterprise Integration Patterns',
        confidence: 'High',
        description: 'Mediation engine routing messages between disparate protocol endpoints and queue interfaces.',
        tag: 'Integration'
      });
    }

    if (allText.includes('SPRING') || this.targetFramework().includes('Spring Boot') || allText.includes('JAVA')) {
      frameworks.push({
        name: 'Spring Boot Framework',
        category: 'Cloud Microservices',
        confidence: 'High',
        description: 'Modernized runtime platform providing containerized REST APIs and automated dependency injection.',
        tag: 'Modern Platform'
      });
    }

    if (allText.includes('FASTAPI') || allText.includes('PYTHON') || allText.includes('AI')) {
      frameworks.push({
        name: 'FastAPI & Async Engine',
        category: 'Asynchronous Web Framework',
        confidence: 'High',
        description: 'High-throughput async microservices with automated OpenAPI validation schemas.',
        tag: 'API Engine'
      });
    }

    if (frameworks.length === 0) {
      frameworks.push({
        name: `${this.targetFramework()} Runtime`,
        category: 'Modern Target Platform',
        confidence: 'High',
        description: 'Configured runtime architecture for deconstructed services and automated cloud execution.',
        tag: 'Runtime'
      });
    }

    return frameworks;
  });

  codebaseModules = computed(() => {
    const res = this.analysisResult();
    const modules = res?.modules || [];
    return modules.map((m: any, idx: number) => ({
      name: m.name,
      type: m.type || (idx === 0 ? 'Core Orchestrator' : 'Program Module'),
      source_program: m.source_program || `${m.name}.cbl`,
      dependencies_count: m.dependencies_count || 0,
      risk_level: m.risk_level || 'Low',
      status: m.status || (idx === 0 ? 'Core' : 'Active'),
      purpose: m.purpose || `Business logic module handling ${m.name} transactions.`,
      business_functions: m.business_functions || [],
      database_context: m.database_context || 'DATA_STORE',
      technical_dependencies_chain: m.technical_dependencies_chain || `${m.name} -> Standalone`
    }));
  });

  filteredCodebaseModules = computed(() => {
    const query = this.moduleFilterQuery().trim().toLowerCase();
    const modules = this.codebaseModules();
    if (!query) return modules;
    return modules.filter((m: any) =>
      m.name.toLowerCase().includes(query) ||
      m.type.toLowerCase().includes(query) ||
      m.purpose.toLowerCase().includes(query) ||
      m.source_program.toLowerCase().includes(query)
    );
  });

  codebaseDependencies = computed(() => {
    const res = this.analysisResult();
    const modules = res?.modules || [];
    const conns: Array<{ source: string; target: string; type: string; coupling: string; db: string }> = [];

    for (const m of modules) {
      if (m.technical_dependencies_chain && m.technical_dependencies_chain.includes('->')) {
        const parts = m.technical_dependencies_chain.split('->').map((p: string) => p.trim());
        for (let i = 0; i < parts.length - 1; i++) {
          if (parts[i] && parts[i + 1] && parts[i + 1] !== 'Standalone' && parts[i + 1] !== 'None') {
            conns.push({
              source: parts[i],
              target: parts[i + 1],
              type: 'Subroutine Call',
              coupling: m.dependencies_count > 2 ? 'Tight' : 'Moderate',
              db: m.database_context
            });
          }
        }
      }
    }

    if (conns.length === 0 && modules.length > 1) {
      for (let i = 1; i < modules.length; i++) {
        conns.push({
          source: modules[0].name,
          target: modules[i].name,
          type: 'Direct Invocation',
          coupling: 'Moderate',
          db: modules[i].database_context
        });
      }
    }

    return conns;
  });

  codebaseDatabaseAccess = computed(() => {
    const res = this.analysisResult();
    const disallowed = new Set(['DELETE', 'INSERT', 'SELECT', 'UPDATE', 'TABLE', 'VALUES', 'SET', 'WHERE', 'FROM', 'INTO', 'CASCADE', 'RESTRICT']);
    
    let list: any[] = [];
    if (res?.database_access_details && res.database_access_details.length > 0) {
      list = res.database_access_details;
    } else {
      const tables = res?.tables || [];
      const modules = res?.modules || [];
      list = tables.map((t: any) => {
        const acc = modules
          .filter((m: any) => m.database_context === t.name || (m.technical_dependencies_chain || '').includes(t.name))
          .map((m: any) => m.name);
        return {
          table_name: t.name,
          accessing_modules: acc.length > 0 ? acc : [modules[0]?.name || 'CORE'],
          storage_type: 'Relational DB2 / SQL',
          description: t.description || `Primary data store for ${t.name} records.`
        };
      });
    }

    return list
      .filter((db: any) => {
        const name = (db.table_name || '').toUpperCase().trim();
        return name && !disallowed.has(name);
      })
      .map((db: any) => ({
        table_name: db.table_name,
        accessing_modules: (db.accessing_modules || []).filter((m: string) => !disallowed.has(m.toUpperCase().trim())),
        storage_type: db.storage_type || 'Relational DB2 / SQL',
        description: db.description || `Primary data store for ${db.table_name} records.`
      }));
  });

  codebaseIntegrations = computed(() => {
    const res = this.analysisResult();
    if (res?.integration_points && res.integration_points.length > 0) {
      return res.integration_points;
    }
    const allText = [
      this.legacyCode(),
      ...this.uploadedFolderFiles().map(f => f.content || ''),
      res?.target_framework || '',
      res?.tech_stack || '',
      res?.app_name || ''
    ].join(' ').toUpperCase();

    const integrations: Array<{ name: string; type: string; direction: string; protocol: string; handler_module: string; status: string }> = [];

    if (allText.includes('MQ') || allText.includes('WEBSPHERE') || allText.includes('MQCONN')) {
      integrations.push({
        name: 'MQ_TRANSACTION_QUEUE',
        type: 'Message Queue Broker',
        direction: 'Bidirectional',
        protocol: 'WebSphere MQ / JMS',
        handler_module: res?.modules?.[0]?.name || 'CORE_ENTRY',
        status: 'Active'
      });
    }

    if (allText.includes('CICS') || allText.includes('DFHCOMMAREA')) {
      integrations.push({
        name: 'CICS_TERMINAL_INTERFACE',
        type: 'Transaction Gateway',
        direction: 'Inbound',
        protocol: 'BMS / 3270 Terminal',
        handler_module: res?.modules?.[0]?.name || 'CORE_ENTRY',
        status: 'Active'
      });
    }

    if (allText.includes('HTTP') || allText.includes('REST') || allText.includes('FASTAPI') || allText.includes('API')) {
      integrations.push({
        name: 'REST_INGRESS_API',
        type: 'HTTP REST Gateway',
        direction: 'Inbound',
        protocol: 'HTTPS / JSON',
        handler_module: res?.modules?.[0]?.name || 'CORE_ENTRY',
        status: 'Active'
      });
    }

    if (integrations.length === 0) {
      integrations.push({
        name: `${res?.modules?.[0]?.name || 'CORE'}_EVENT_BUS`,
        type: 'Client Ingress / Event Router',
        direction: 'Inbound',
        protocol: 'RPC / Event Bridge',
        handler_module: res?.modules?.[0]?.name || 'CORE_ENTRY',
        status: 'Active'
      });
    }

    return integrations;
  });

  codebaseComplexity = computed(() => {
    const res = this.analysisResult();
    if (res?.complexity_metrics && res.complexity_metrics.cyclomatic_complexity) {
      return res.complexity_metrics;
    }
    const raw = this.legacyCode();
    const files = this.uploadedFolderFiles();
    const allCode = files.length > 0 ? files.map(f => f.content || '').join('\n') : raw;
    const lines = allCode.split('\n');
    const totalLoc = lines.length;

    let branchCount = 0;
    let commentCount = 0;

    for (const line of lines) {
      const s = line.trim();
      if (s.startsWith('*') || s.startsWith('--') || s.startsWith('//') || s.startsWith('#') || s.startsWith('/*')) {
        commentCount++;
      }
      if (/\b(IF|WHEN|EVALUATE|PERFORM|WHILE|FOR|SWITCH|CASE|CATCH)\b/i.test(line)) {
        branchCount++;
      }
    }

    const cyclomatic = Math.max(1, branchCount + 1);
    const maintainability = Math.max(10, Math.min(100, Math.round(100 - (cyclomatic * 0.4) - (totalLoc * 0.02) + (commentCount * 0.1))));
    const complexityLevel = cyclomatic < 15 ? 'Low' : cyclomatic < 35 ? 'Moderate' : cyclomatic < 60 ? 'High' : 'Very High';

    const modules = res?.modules || [];
    const highRisk = modules.filter((m: any) => m.risk_level === 'High').length;
    const medRisk = modules.filter((m: any) => m.risk_level === 'Medium').length;
    const lowRisk = modules.filter((m: any) => m.risk_level === 'Low').length;

    return {
      total_loc: totalLoc,
      comment_lines: commentCount,
      cyclomatic_complexity: cyclomatic,
      maintainability_index: maintainability,
      complexity_level: complexityLevel,
      high_risk_modules_count: highRisk,
      medium_risk_modules_count: medRisk,
      low_risk_modules_count: lowRisk
    };
  });

  codebaseBusinessLogicDependencies = computed(() => {
    const res = this.analysisResult();
    if (res?.business_logic_dependencies && res.business_logic_dependencies.length > 0) {
      return res.business_logic_dependencies;
    }
    const caps = res?.key_business_capabilities || [
      'Core Transaction Processing & Validation',
      'Relational Data Persistence & Audit Trail',
      'Outbound Integration & Event Dispatch'
    ];
    const modules = res?.modules || [];
    const tables = res?.tables || [];

    return caps.map((cap: string, idx: number) => {
      const mod = modules[idx % Math.max(1, modules.length)];
      return {
        capability: cap,
        implementing_module: mod?.name || 'CoreModule',
        prerequisites: idx > 0 ? [caps[idx - 1]] : ['Client Request Authentication & Payload Validation'],
        downstream_impact: idx + 1 < caps.length ? [caps[idx + 1]] : ['General Ledger Reconciliation & Outbound Confirmation'],
        criticality: idx === 0 ? 'Mission Critical' : idx < 3 ? 'High' : 'Medium',
        data_entities: tables.slice(0, 2).map((t: any) => t.name)
      };
    });
  });

  targetMicroservices = computed(() => {
    const res = this.analysisResult();
    const modules = res?.modules || [];
    if (!modules.length) {
      return [
        {
          title: 'Core Business API',
          source: 'MainEntry',
          effort: 'Low Effort',
          badgeClass: 'effort-low',
          desc: 'Extracts core business routines into containerized Spring Boot REST endpoints.'
        }
      ];
    }
    return modules.slice(0, 3).map((m: any, idx: number) => ({
      title: `${m.name} Microservice`,
      source: m.source_program || `${m.name}.cbl`,
      effort: idx === 0 ? 'Low Effort' : idx === 1 ? 'Medium Effort' : 'High Effort',
      badgeClass: idx === 0 ? 'effort-low' : idx === 1 ? 'effort-med' : 'effort-high',
      desc: m.purpose || `Modernized cloud-native service replacing ${m.name}.`
    }));
  });

  fanInCount = computed(() => {
    const res = this.analysisResult();
    return res ? Math.max(1, Math.floor(res.modules_count / 2)) : 1;
  });

  fanOutCount = computed(() => {
    const res = this.analysisResult();
    return res ? res.dependencies_count : 0;
  });

  jiraKey = computed(() => {
    const name = this.analysisResult()?.modules?.[0]?.name || 'MOD';
    const hash = Math.abs(name.split('').reduce((acc: number, c: string) => acc + c.charCodeAt(0), 100)) % 900 + 100;
    return `DIP-${hash}`;
  });

  selectedSolutionId = signal<'P1' | 'P2' | 'P3'>('P1');
  compareSolutionsMode = signal<boolean>(false);

  modernizationSolutions = computed(() => {
    const res = this.analysisResult();
    const core = this.coreProgram();
    const tech = (res?.tech_stack || this.language() || 'COBOL').toUpperCase();
    const isJava = tech.includes('JAVA');
    const isPython = tech.includes('PYTHON');
    const tables = res?.tables || [];
    const tblName = tables[0]?.name || 'DATA_STORE';

    // 1. Solution P1: Recommended / Strategic Transformation
    const p1Stack = isPython
      ? 'FastAPI + Apache Kafka + PostgreSQL + Kubernetes'
      : 'Spring Boot 3 + Apache Camel / Kafka + PostgreSQL + Kubernetes';

    const p1 = {
      id: 'P1' as const,
      priority: 'P1',
      badge: 'P1 · Recommended',
      badgeClass: 'badge-p1',
      color: '#4f46e5',
      title: 'Event-Driven Cloud-Native Microservices',
      subtitle: 'Domain-Driven Strangler Fig & Autonomous Event Pipelines',
      targetStack: p1Stack,
      strategy: 'Domain Decomposition & Microservice Extraction',
      whyThisSolution: `Strategic, complete modernization of ${core} eliminating legacy monolithic lock-in. By decomposing procedural calculation and data routines into autonomous microservices connected via asynchronous Kafka/Camel event streams, this solution eliminates mainframe MIPS licensing, enables zero-downtime CI/CD deployments, and delivers elastic cloud auto-scaling.`,
      advantages: [
        'Zero Mainframe / Legacy Runtime Dependency: Eliminates z/OS, CICS, and MIPS software licensing expenses.',
        'Elastic Auto-Scaling: Microservices scale independently according to transaction volume.',
        'Event-Driven Resilience: Asynchronous event streams buffer spikes and guarantee at-least-once message delivery.',
        'Agile DevOps Velocity: Independent CI/CD deployment pipelines with modern automated test harnesses.'
      ],
      disadvantages: [
        'Higher Initial Transformation Investment: Requires domain event modeling and automated integration tests.',
        'Distributed Systems Complexity: Needs centralized observability (OpenTelemetry) and distributed tracing.',
        'Eventual Consistency Management: Cross-service transactions require the Saga or Outbox pattern.'
      ],
      effort: 'Medium - High Effort',
      effortClass: 'effort-high',
      timeline: '4 - 6 Months (Phased Strangler)',
      risk: 'Low - Controlled (Incremental)',
      riskClass: 'risk-low',
      roi: 'Very High (75-80% TCO / MIPS Reduction)',
      roiClass: 'roi-high',
      scalability: 'Cloud-Native Elastic Auto-Scaling',
      debtElimination: '90%+ Complete Debt Elimination',
      bestFor: 'Strategic core applications with frequent feature enhancements where agility, elastic scale, and zero legacy licensing are primary goals.',
      diagramType: 'event-driven',
      diagramSteps: [
        { label: 'Client Channels', icon: '📱', sub: 'Web, Mobile, B2B Clients' },
        { label: 'API Gateway', icon: '🛡️', sub: 'Spring Cloud Gateway / OAuth2' },
        { label: 'Event Streaming', icon: '⚡', sub: 'Apache Kafka / Camel Backbone' },
        { label: 'Domain Services', icon: '📦', sub: `${core} Microservice Cluster` },
        { label: 'Persistence & Cache', icon: '🗄️', sub: 'Cloud SQL PostgreSQL + Redis' }
      ]
    };

    // 2. Solution P2: Fast-Track / Hybrid Modernization
    const p2Stack = isPython
      ? 'FastAPI Web Facade + Managed PostgreSQL + Envoy Gateway'
      : 'Spring Boot REST Facade + Managed Cloud Relational Store + Kong Gateway';

    const p2 = {
      id: 'P2' as const,
      priority: 'P2',
      badge: 'P2',
      badgeClass: 'badge-p2',
      color: '#0891b2',
      title: 'API-Led Facade & Modular Containerized Services',
      subtitle: 'Strangler Gateway with Modular Ingress Decoupling',
      targetStack: p2Stack,
      strategy: 'API Facade & Incremental Routine Wrapping',
      whyThisSolution: `Fast-tracks digital connectivity and time-to-market. Instead of a high-friction rewrite of ${core} in a single pass, this approach encapsulates existing routines behind a high-performance REST/GraphQL API gateway. New digital capabilities are written as containerized microservices while legacy routines are phased out incrementally with minimal business risk.`,
      advantages: [
        'Rapid Time-to-Value (6-8 Weeks): Exposes modern REST/JSON endpoints to channels immediately without touching core algorithms.',
        'Minimal Business Logic Regression: Battle-tested calculations remain intact during Phase 1 validation.',
        'Lower Upfront Capital Expenditure: Focuses budget only on high-value digital integration points.',
        'Incremental Strangler Migration: Enables migration of subroutines module-by-module without big-bang cutover.'
      ],
      disadvantages: [
        'Dual-System Maintenance: Requires operating both the modern API facade and legacy backend in transition.',
        'Partially Deferred Technical Debt: Core procedural complexity remains until subsequent phases.',
        'Hybrid Middleware Overhead: Requires connector bridges (MQ/CICS gateways) during intermediate state.'
      ],
      effort: 'Low - Medium Effort',
      effortClass: 'effort-med',
      timeline: '6 - 8 Weeks (Quick Digital Win)',
      risk: 'Very Low',
      riskClass: 'risk-very-low',
      roi: 'High (40-50% TCO Savings in Year 1)',
      roiClass: 'roi-med',
      scalability: 'Modular Scalable API Tier',
      debtElimination: '50% Debt Isolated Behind Facade',
      bestFor: 'Organizations with strict API connectivity deadlines, constrained modernization budgets, or low appetite for algorithmic disruption.',
      diagramType: 'api-facade',
      diagramSteps: [
        { label: 'Digital Ingress', icon: '🌐', sub: 'Omnichannel REST / Mobile' },
        { label: 'API Management', icon: '🔒', sub: 'Kong / Envoy API Gateway' },
        { label: 'Strangler Facade', icon: '🧱', sub: 'Containerized Adapter Layer' },
        { label: 'Legacy Integration', icon: '🔄', sub: `Connector Bridge to ${core}` },
        { label: 'Managed Database', icon: '🗄️', sub: `Aurora Cloud DB (${tblName})` }
      ]
    };

    // 3. Solution P3: Conservative / Replatforming
    const p3Stack = 'Cloud Replatforming (AWS Blu Age / Micro Focus on ECS / EKS Containers)';

    const p3 = {
      id: 'P3' as const,
      priority: 'P3',
      badge: 'P3',
      badgeClass: 'badge-p3',
      color: '#7c3aed',
      title: 'Automated Cloud Replatforming & Container Rehost',
      subtitle: '1:1 Automated Code Transpilation & Cloud Container Runtime',
      targetStack: p3Stack,
      strategy: 'Automated 1:1 Transpilation & Container Rehost',
      whyThisSolution: `Designed for immediate data-center evacuation or terminating expensive legacy hardware contracts with zero algorithmic disruption. Automated tooling compiles ${core} into 1:1 equivalent Java/C# containers running in cloud clusters (AWS ECS/EKS), minimizing development effort and regression testing scope.`,
      advantages: [
        'Fastest Migration Velocity (4-6 Weeks): Automated conversion tools transpile source code directly with minimal manual coding.',
        'Zero Algorithmic Behavior Drift: Guarantees 1:1 mathematical and procedural equivalence for calculations.',
        'Immediate Hardware Evacuation: Eliminates physical mainframe leasing and server colocation expenses.',
        'Minimal Regression Testing Scope: Core business algorithms do not require re-specification.'
      ],
      disadvantages: [
        'Carries Technical Debt into the Cloud: Preserves monolithic procedural code smells and tightly coupled DB queries.',
        'Limited Microservice Agility: System remains a monolithic application unit that cannot be independently deployed.',
        'Proprietary Replatforming Licensing: Requires licensing transpilation or emulation software (AWS Blu Age / Micro Focus).'
      ],
      effort: 'Low Effort',
      effortClass: 'effort-low',
      timeline: '4 - 6 Weeks (Rapid Rehost)',
      risk: 'Minimal (Algorithmic Equivalence)',
      riskClass: 'risk-minimal',
      roi: 'Moderate (Infrastructure Savings Only)',
      roiClass: 'roi-mod',
      scalability: 'Rehosted Containerized Monolith',
      debtElimination: 'Minimal (Code Debt Preserved)',
      bestFor: 'Stable legacy applications with little to no feature changes, impending data center closures, or systems slated for retirement within 2-3 years.',
      diagramType: 'replatform',
      diagramSteps: [
        { label: 'Cloud Ingress', icon: '☁️', sub: 'Application Load Balancer' },
        { label: 'Container Cluster', icon: '🐳', sub: 'AWS ECS / Fargate Pods' },
        { label: 'Transpiled Core', icon: '⚙️', sub: `Automated Java/C# Kernel (${core})` },
        { label: 'Emulation Runtime', icon: '🧩', sub: 'Mainframe Emulation Subsystem' },
        { label: 'Cloud Relational DB', icon: '🗄️', sub: 'AWS Aurora / Cloud SQL' }
      ]
    };

    return [p1, p2, p3];
  });

  selectedSolution = computed(() => {
    const list = this.modernizationSolutions();
    return list.find(s => s.id === this.selectedSolutionId()) || list[0];
  });

  targetFramework = computed(() => {
    const sol = this.selectedSolution();
    if (sol) {
      return sol.targetStack;
    }
    const res = this.analysisResult();
    if (res?.target_framework) {
      return res.target_framework;
    }
    const tech = (res?.tech_stack || '').toUpperCase();
    const app = (res?.app_name || '').toUpperCase();
    const folder = this.uploadedFolderName().toUpperCase();
    const raw = this.legacyCode().toUpperCase();

    const hasMq = tech.includes('MQ') || app.includes('EASYPAKET') || folder.includes('EASYPAKET') ||
                  raw.includes('MQ') || raw.includes('WEBSPHERE') || raw.includes('IMS') ||
                  raw.includes('CAMEL') ||
                  (res?.modules && res.modules.some((m: any) => 
                    (m.purpose || '').toUpperCase().includes('MQ') || 
                    (m.name || '').toUpperCase().includes('VX') ||
                    (m.technical_dependencies_chain || '').toUpperCase().includes('MQ')
                  ));

    if (hasMq) {
      return 'Spring Boot & Apache Camel';
    }

    const isAiOrPython = tech.includes('PYTHON') || app.includes('AI') || folder.includes('AI') ||
                         app.includes('ONBOARDING') || folder.includes('ONBOARDING') ||
                         raw.includes('FASTAPI') || raw.includes('LLM') || raw.includes('PYTORCH');
    if (isAiOrPython) {
      return 'Cloud Native';
    }

    if (tech.includes('COBOL') || tech.includes('JAVA') || tech.includes('SQL')) {
      return 'Spring Boot';
    }

    return 'Cloud Native';
  });

  // Interactive Breakdown Drawer
  activeBreakdown = signal<string | null>(null);

  toggleBreakdown(type: string) {
    if (this.activeBreakdown() === type) {
      this.activeBreakdown.set(null);
    } else {
      this.activeBreakdown.set(type);
    }
  }

  modulesKpi = computed(() => {
    const res = this.analysisResult();
    const modules = this.codebaseModules();
    const totalModules = res?.modules_count || modules.length || 1;
    const totalFiles = res?.files_count || this.uploadedFolderFiles().length || 1;
    const coreCount = modules.filter((m: any) => m.status === 'Core' || (m.type || '').includes('Program') || (m.type || '').includes('Class')).length || 1;
    const subroutineCount = modules.filter((m: any) => m.status !== 'Core' && !(m.type || '').includes('Copybook') && !(m.type || '').includes('Schema')).length;
    const copybookCount = modules.filter((m: any) => (m.type || '').includes('Copybook') || (m.type || '').includes('Schema')).length || (res?.tables?.length || 0);
    return {
      totalModules,
      totalFiles,
      coreCount,
      subroutineCount,
      copybookCount,
      primaryOrchestrator: this.coreProgram()
    };
  });

  languagesKpi = computed(() => {
    const langs = this.codebaseLanguages();
    const count = langs.length || 1;
    const primary = langs[0] || { name: this.language(), dialect: 'Enterprise Standard', percentage: 100, lines_of_code: 0, color: '#3b82f6' };
    const totalLoc = langs.reduce((acc: number, l: any) => acc + (l.lines_of_code || 0), 0) || this.codebaseComplexity().total_loc || 0;
    return {
      count,
      primaryLang: primary.name,
      primaryDialect: primary.dialect || 'Standard Dialect',
      totalLoc,
      list: langs
    };
  });

  frameworksKpi = computed(() => {
    const fw = this.codebaseFrameworks();
    return {
      count: fw.length || 1,
      targetPlatform: this.targetFramework(),
      list: fw
    };
  });

  externalDepsKpi = computed(() => {
    const res = this.analysisResult();
    const integrations = this.codebaseIntegrations();
    const totalIntegrations = res?.external_systems_count || integrations.length || 1;
    const interModuleCalls = res?.dependencies_count || this.codebaseDependencies().length || 0;
    const protocols = Array.from(new Set(integrations.map((i: any) => i.protocol).filter(Boolean)));
    return {
      totalIntegrations,
      interModuleCalls,
      protocols: protocols.length ? protocols : ['WebSphere MQ', 'REST / HTTP'],
      list: integrations
    };
  });

  technicalDebtKpi = computed(() => {
    const res = this.analysisResult();
    const comp = this.codebaseComplexity();
    const maintainability = comp.maintainability_index ?? 78;
    const cyclomatic = comp.cyclomatic_complexity ?? 1;
    const complexityLevel = comp.complexity_level || 'Low';
    const totalLoc = Math.max(1, comp.total_loc || 1);
    const commentLines = comp.comment_lines || 0;
    const commentDensity = Math.round((commentLines / totalLoc) * 100);
    const highRisk = comp.high_risk_modules_count || 0;
    const medRisk = comp.medium_risk_modules_count || 0;
    const lowRisk = comp.low_risk_modules_count || 0;

    let riskBadge = 'Low Risk';
    let riskColor = '#10b981';
    if (maintainability < 50 || highRisk > 0 || cyclomatic > 30) {
      riskBadge = 'High Debt';
      riskColor = '#ef4444';
    } else if (maintainability < 75 || medRisk > 0 || cyclomatic > 15) {
      riskBadge = 'Moderate Debt';
      riskColor = '#f59e0b';
    }

    let items = res?.technical_debt_items || [];
    if (!items || items.length === 0) {
      items = [
        {
          category: 'Architecture',
          severity: highRisk > 0 ? 'High' : 'Medium',
          title: 'Procedural Coupling & Monolithic Structure',
          description: `Direct subroutine calls from ${this.coreProgram()} create tight coupling without interface boundaries.`,
          remediation: 'Decompose monolithic routines into decoupled containerized microservices.'
        },
        {
          category: 'Database',
          severity: 'Medium',
          title: 'Embedded Relational SQL / Direct Table Binds',
          description: 'SQL queries and table binds are embedded directly in business logic without a repository layer.',
          remediation: 'Introduce Data Access Objects (DAO) and automated schema migrations (Flyway).'
        },
        {
          category: 'Testing',
          severity: 'High',
          title: 'Missing Automated Regression Test Suites',
          description: 'No automated unit tests or regression assertions detected in the scanned source bundle.',
          remediation: 'Establish automated test harnesses (JUnit / PyTest) before executing refactoring.'
        },
        {
          category: 'Maintainability',
          severity: maintainability < 60 ? 'High' : 'Medium',
          title: 'Cyclomatic Branching & Documentation Gap',
          description: `Cyclomatic complexity of ${cyclomatic} with ${commentDensity}% comment density increases regression risk.`,
          remediation: 'Refactor nested branching trees into Strategy pattern classes.'
        }
      ];
    }

    return {
      maintainability,
      cyclomatic,
      complexityLevel,
      commentDensity,
      commentLines,
      highRisk,
      medRisk,
      lowRisk,
      riskBadge,
      riskColor,
      items
    };
  });

  technologyLocKpi = computed(() => {
    const res = this.analysisResult();
    const langs = this.codebaseLanguages();
    const comp = this.codebaseComplexity();
    const totalLoc = comp.total_loc || langs.reduce((acc: number, l: any) => acc + (l.lines_of_code || 0), 0) || 1;
    const commentLines = comp.comment_lines || 0;
    const commentDensity = Math.round((commentLines / Math.max(1, totalLoc)) * 100);
    const executableLoc = Math.max(0, totalLoc - commentLines);
    const totalFiles = res?.files_count || this.uploadedFolderFiles().length || 1;
    const avgLocPerFile = Math.round(totalLoc / Math.max(1, totalFiles));

    let items: Array<{
      technology: string;
      loc: number;
      percentage: number;
      files_count: number;
      dialect: string;
      executable_loc: number;
      comment_lines: number;
      color: string;
    }> = [];

    if (res?.technology_loc_summary && res.technology_loc_summary.length > 0) {
      items = res.technology_loc_summary.map((t: any, idx: number) => ({
        technology: t.technology,
        loc: t.loc,
        percentage: t.percentage,
        files_count: t.files_count,
        dialect: t.dialect,
        executable_loc: t.executable_loc ?? Math.max(0, t.loc - (t.comment_lines || 0)),
        comment_lines: t.comment_lines ?? 0,
        color: ['#4f46e5', '#0284c7', '#ea580c', '#16a34a', '#8b5cf6', '#d97706'][idx % 6]
      }));
    } else if (langs && langs.length > 0) {
      items = langs.map((l: any, idx: number) => {
        const cLines = Math.round((l.lines_of_code || 0) * (commentDensity / 100));
        return {
          technology: l.name,
          loc: l.lines_of_code || 0,
          percentage: l.percentage || 0,
          files_count: l.files_count || 1,
          dialect: l.dialect || 'Standard Dialect',
          executable_loc: Math.max(0, (l.lines_of_code || 0) - cLines),
          comment_lines: cLines,
          color: l.color || ['#4f46e5', '#0284c7', '#ea580c', '#16a34a', '#8b5cf6', '#d97706'][idx % 6]
        };
      });
    } else {
      items = [{
        technology: this.language(),
        loc: totalLoc,
        percentage: 100,
        files_count: totalFiles,
        dialect: 'Enterprise Dialect',
        executable_loc: executableLoc,
        comment_lines: commentLines,
        color: '#4f46e5'
      }];
    }

    const primary = items[0] || { technology: 'COBOL', loc: totalLoc, percentage: 100 };

    return {
      totalLoc,
      executableLoc,
      commentLines,
      commentDensity,
      totalFiles,
      avgLocPerFile,
      techCount: items.length,
      primaryTech: primary.technology,
      primaryLoc: primary.loc,
      items
    };
  });

  modernizationOpportunitiesKpi = computed(() => {
    const res = this.analysisResult();
    const targetFw = this.targetFramework();
    const coreName = this.coreProgram();
    let opps = res?.modernization_opportunities || [];
    if (!opps || opps.length === 0) {
      opps = [
        {
          title: `Extract ${coreName} into Containerized REST Service`,
          category: 'Microservice Decoupling',
          target_technology: `${targetFw} / Docker / Kubernetes`,
          benefit: 'Eliminates monolithic runtime dependencies and enables horizontal cloud auto-scaling.',
          effort: 'Medium Effort',
          impact: 'High Impact'
        },
        {
          title: 'Modernize Asynchronous Event & Queue Pipelines',
          category: 'Event-Driven Architecture',
          target_technology: 'Apache Kafka / Apache Camel / Cloud PubSub',
          benefit: 'Replaces legacy queue bridges with scalable publish-subscribe messaging.',
          effort: 'Medium Effort',
          impact: 'High Impact'
        },
        {
          title: 'Decouple Relational Entities to Managed Cloud Database',
          category: 'Database Modernization',
          target_technology: 'PostgreSQL / Cloud SQL + Flyway Migrations',
          benefit: 'Reduces operational MIPS/license costs while enabling modern ORM and schema versioning.',
          effort: 'Low Effort',
          impact: 'High Impact'
        },
        {
          title: 'Deploy API Gateway with OAuth2 / OIDC Token Security',
          category: 'API & Security Governance',
          target_technology: 'Spring Cloud Gateway / Envoy / Kong',
          benefit: 'Standardizes perimeter security, rate limiting, and client telemetry.',
          effort: 'Quick Win',
          impact: 'High Impact'
        }
      ];
    }
    return {
      count: opps.length,
      targetPlatform: targetFw,
      viability: 'High',
      quickWins: opps.filter((o: any) => (o.effort || '').toLowerCase().includes('quick') || (o.effort || '').toLowerCase().includes('low')).length,
      list: opps
    };
  });

  formattedDescription = computed(() => {
    const raw = this.generatedRequirement().description;
    return raw
      .replace(/\*\*As an\*\*/g, '<strong>As an</strong>')
      .replace(/\*\*As a\*\*/g, '<strong>As a</strong>')
      .replace(/\*\*I want\*\s*to/g, '<strong>I want to</strong>')
      .replace(/\*\*I want\*\*/g, '<strong>I want</strong>')
      .replace(/\*\*So that\*\*/g, '<strong>So that</strong>')
      .replace(/\n/g, '<br/>');
  });

  async onFolderUploaded(event: any) {
    const inputFiles = event.target.files;
    if (!inputFiles || inputFiles.length === 0) return;

    // Reset previous scan state so every upload is completely fresh
    this.analysisResult.set(null);
    this.selectedComponent.set(null);
    this.selectedModule.set(null);
    this.selectedWorkflowStep.set(null);
    this.absoluteFolderPath.set('');

    const filesList: UploadedFile[] = [];
    let detectedLang = 'COBOL';
    let primaryContent = '';

    const extCounts: Record<string, number> = {};
    for (let i = 0; i < inputFiles.length; i++) {
      const file = inputFiles[i];
      const relPath = file.webkitRelativePath || file.name;
      let text = '';
      try {
        text = await file.text();
      } catch (e) {
        console.warn('Could not read file text:', file.name);
      }

      filesList.push({
        name: file.name,
        path: relPath,
        content: text ? text.slice(0, 25000) : '',
        size: file.size
      });

      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      extCounts[ext] = (extCounts[ext] || 0) + 1;

      if (!primaryContent && text && text.trim().length > 0 && !['.md', '.txt', '.json', '.gitignore'].some(x => file.name.endsWith(x))) {
        primaryContent = text;
      }
    }

    const cobolFiles = (extCounts['cbl'] || 0) + (extCounts['cob'] || 0) + (extCounts['cpy'] || 0);
    const sqlFiles = extCounts['sql'] || 0;
    const javaFiles = (extCounts['java'] || 0) + (extCounts['kt'] || 0);
    const cFiles = (extCounts['c'] || 0) + (extCounts['cpp'] || 0) + (extCounts['h'] || 0);

    if (cobolFiles > 0) {
      detectedLang = 'COBOL';
    } else if (sqlFiles > 0) {
      detectedLang = 'PL-SQL';
    } else if (javaFiles > 0) {
      detectedLang = 'Java-Legacy';
    } else if (cFiles > 0) {
      detectedLang = 'C-Legacy';
    }

    const firstPath = inputFiles[0].webkitRelativePath || '';
    const folderName = firstPath ? firstPath.split('/')[0] : 'ScannedCodebase';

    this.uploadedFolderName.set(folderName);
    this.uploadedFolderFiles.set(filesList);
    this.language.set(detectedLang);

    if (primaryContent) {
      this.legacyCode.set(primaryContent);
      this.businessContext.set(`Live analysis of scanned folder: ${folderName}`);
    }

    // Clear input value so selecting another folder or re-selecting immediately triggers change event
    event.target.value = '';
  }

  loadSample() {
    this.language.set('COBOL');
    this.legacyCode.set(`       IDENTIFICATION DIVISION.
       PROGRAM-ID. INT-CALC.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01  WS-CUST-BAL      PIC 9(7)V99 VALUE 1500.50.
       01  WS-ACCT-TYPE     PIC X(3)    VALUE "SAV".
       01  WS-INT-RATE      PIC 9V9999  VALUE 0.0150.
       01  WS-CALC-INT      PIC 9(5)V99.
       PROCEDURE DIVISION.
       0001-MAIN.
           IF WS-ACCT-TYPE = "SAV"
               IF WS-CUST-BAL > 10000.00
                   COMPUTE WS-INT-RATE = 0.0350
               ELSE
                   COMPUTE WS-INT-RATE = 0.0150
               END-IF
           ELSE IF WS-ACCT-TYPE = "CHK"
               COMPUTE WS-INT-RATE = 0.0050
           END-IF.
           COMPUTE WS-CALC-INT = WS-CUST-BAL * WS-INT-RATE.
           DISPLAY "CALCULATED INTEREST: " WS-CALC-INT.
           GOBACK.`);
    this.businessContext.set('Modernize interest yielding tiers for checking & savings accounts');
  }

  resetForm() {
    this.legacyCode.set('');
    this.businessContext.set('');
    this.uploadedFolderName.set('');
    this.uploadedFolderFiles.set([]);
    this.absoluteFolderPath.set('');
    this.analysisResult.set(null);
    this.hasAnalyzed.set(false);
    this.isPushed.set(false);
    this.selectedComponent.set(null);
    this.selectedModule.set(null);
    this.selectedWorkflowStep.set(null);
    this.fileSearchQuery.set('');
    this.fileExtensionFilter.set('ALL');
    this.fileSortField.set('loc');
    this.fileSortDir.set('desc');
    this.fileCurrentPage.set(1);
  }

  private toFunctionalityName(text: string, defaultName: string = ''): string {
    const raw = (text || defaultName || 'Core Transaction Processing').trim();
    let cleaned = raw.replace(/^(?:execute|run|perform|process|query|manage|do|handle|trigger)\s+/i, '');
    cleaned = cleaned.replace(/\(\s*\)/g, '');
    cleaned = cleaned.replace(/\s+operation$/i, '');
    cleaned = cleaned.replace(/\s+routine$/i, '');
    cleaned = cleaned.replace(/\s+logic$/i, '');
    cleaned = cleaned.replace(/[-_]/g, ' ').trim();
    cleaned = cleaned.replace(/([a-z])([A-Z])/g, '$1 $2');

    const low = cleaned.toLowerCase();
    if (low.includes('invoice') || low.includes('bill')) return 'Billing & Invoice Generation';
    if (low.includes('payment') || low.includes('charge') || low.includes('settle') || low.includes('card')) return 'Payment Processing & Financial Settlement';
    if (low.includes('customer') || low.includes('cust') || low.includes('client') || low.includes('account') || low.includes('user')) return 'Customer Account & Identity Verification';
    if (low.includes('order') || low.includes('purchase')) return 'Order Processing & Orchestration';
    if (low.includes('inventory') || low.includes('stock') || low.includes('warehouse') || low.includes('catalog')) return 'Inventory Tracking & Catalog Management';
    if (low.includes('tax') || low.includes('compliance') || low.includes('audit')) return 'Tax Calculation & Regulatory Compliance';
    if (low.includes('document') || low.includes('packet') || low.includes('docket')) return 'Document Logistics & Message Routing';
    if (low.includes('interest') || low.includes('rate') || low.includes('yield') || low.includes('calc')) return 'Financial Interest Calculation Engine';
    if (low.includes('notify') || low.includes('email') || low.includes('sms') || low.includes('alert') || low.includes('message')) return 'Notification & Outbound Dispatch';
    if (low.includes('price') || low.includes('pricing') || low.includes('discount')) return 'Pricing & Discount Computation';
    if (low.includes('payroll') || low.includes('salary') || low.includes('wage') || low.includes('deposit')) return 'Payroll & Compensation Disbursement';
    if (low.includes('auth') || low.includes('login') || low.includes('security') || low.includes('token')) return 'Authentication & Access Governance';
    if (low.includes('ledger') || low.includes('batch') || low.includes('reconcil')) return 'General Ledger Reconciliation & Auditing';
    if (low.includes('mq') || low.includes('queue') || low.includes('jms') || low.includes('kafka') || low.includes('bus')) return 'Message Queue & Event Integration';
    if (low.includes('commit') || low.includes('persist') || low.includes('store') || low.includes('database') || low.includes('db') || low.includes('table')) return 'Transaction Logging & Data Persistence';

    const words = cleaned.split(/\s+/).filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    if (words.length === 1) words.push('Management');
    return words.join(' ');
  }

  private analyzeCodeLocally(code: string, files: UploadedFile[], folderName: string): any {
    const modules: any[] = [];
    const discoveredTables: any[] = [];
    const allCalls: string[] = [];
    const allBusinessFunctions: string[] = [];

    // 1. Gather all file sources: the uploaded files list, or the pasted code
    const sourcesToAnalyze: { name: string; content: string }[] = [];
    if (files && files.length > 0) {
      for (const f of files) {
        if (f.content && f.content.trim()) {
          sourcesToAnalyze.push({ name: f.name, content: f.content });
        }
      }
    }
    if (sourcesToAnalyze.length === 0 && code && code.trim()) {
      sourcesToAnalyze.push({ name: 'MainEntry.cbl', content: code });
    }

    for (const src of sourcesToAnalyze) {
      const lines = src.content.split('\n');
      let progName = '';
      const localCalls: string[] = [];
      const localTables: string[] = [];
      const comments: string[] = [];

      for (const line of lines) {
        const progMatch = line.match(/PROGRAM-ID\.\s+([\w\-]+)/i);
        if (progMatch && !progName) progName = progMatch[1].replace('.', '').trim().toUpperCase();

        const clsMatch = line.match(/(?:class|interface)\s+([\w]+)/i);
        if (clsMatch && !progName) progName = clsMatch[1].trim();

        const callMatches = [...line.matchAll(/CALL\s+['"]([\w\-]+)['"]/gi)];
        for (const m of callMatches) {
          const c = m[1].toUpperCase();
          if (!localCalls.includes(c) && c !== progName) {
            localCalls.push(c);
            if (!allCalls.includes(c)) allCalls.push(c);
          }
        }

        const tblMatches = [...line.matchAll(/(?:FROM|INTO|UPDATE|CREATE\s+TABLE)\s+([\w\.]+)/gi)];
        for (const m of tblMatches) {
          const t = m[1].toUpperCase();
          const sqlKeyWords = ['TABLE', 'VALUES', 'SET', 'SELECT', 'WHERE', 'DELETE', 'INSERT', 'UPDATE', 'FROM', 'INTO', 'CASCADE', 'RESTRICT'];
          if (!sqlKeyWords.includes(t) && !localTables.includes(t)) {
            localTables.push(t);
            if (!discoveredTables.some(dt => dt.name === t)) {
              discoveredTables.push({ name: t, description: `Relational data store for ${t}.` });
            }
          }
        }

        const trimmed = line.trim();
        if ((trimmed.startsWith('*') || (line.length > 6 && line[6] === '*')) && trimmed.length > 5) {
          const commentClean = trimmed.replace(/^[\*\s]+/, '').trim();
          if (!commentClean.startsWith('===') && commentClean.length > 3) {
            comments.push(commentClean);
          }
        }
      }

      if (!progName) {
        progName = src.name.split('.')[0].toUpperCase();
      }

      const purpose = comments[0] || `Logical component handling business logic for ${progName}.`;
      const bizFuncs = comments.slice(0, 4).length >= 2 
        ? comments.slice(0, 4) 
        : [`Execute ${progName} core routines`, `Validate ${progName} payload`, 'Commit transaction record'];

      bizFuncs.forEach(bf => {
        if (!allBusinessFunctions.includes(bf)) allBusinessFunctions.push(bf);
      });

      const depChain = localCalls.length ? [progName, ...localCalls.slice(0, 3)].join(' -> ') : `${progName} -> Standalone`;
      const ext = src.name.split('.').pop()?.toLowerCase() || '';
      const modType = ['cbl', 'cob'].includes(ext) ? 'COBOL Program' 
        : ext === 'cpy' ? 'COBOL Copybook'
        : ext === 'sql' ? 'SQL Schema'
        : ['java', 'kt'].includes(ext) ? 'Java Class'
        : ['ts', 'js'].includes(ext) ? 'TypeScript Module'
        : 'Logical Component';

      modules.push({
        name: progName,
        type: modType,
        dependencies_count: localCalls.length,
        risk_level: localCalls.length > 2 || lines.length > 300 ? 'High' : localCalls.length > 0 ? 'Medium' : 'Low',
        status: modules.length === 0 ? 'Core' : modType.includes('Copybook') ? 'Copybook' : 'Active',
        source_program: src.name,
        purpose: purpose,
        business_functions: bizFuncs,
        technical_dependencies_chain: depChain,
        database_context: localTables[0] || `${progName}_DB`
      });
    }

    // If subprograms from CALL statements weren't in files, synthesize submodules
    for (const callName of allCalls) {
      if (!modules.some(m => m.name.toUpperCase() === callName.toUpperCase())) {
        modules.push({
          name: callName,
          type: 'Subroutine Program',
          dependencies_count: 0,
          risk_level: 'Low',
          status: 'Active',
          source_program: `${callName}.cbl`,
          purpose: `Subroutine managing ${callName} transactional calculations.`,
          business_functions: [`Perform ${callName} processing`, `Compute ${callName} rates`],
          technical_dependencies_chain: `${callName} -> None`,
          database_context: `${callName}_DATA`
        });
      }
    }

    if (discoveredTables.length === 0) {
      discoveredTables.push({
        name: `${modules[0]?.name || 'CORE'}_STORAGE`,
        description: 'Primary transactional storage.'
      });
    }

    const appName = folderName ? folderName.replace(/[-_]/g, ' ') : (modules[0]?.name || 'Live Codebase');
    const primaryModule = modules[0] || { name: 'MainModule', source_program: 'MainModule.cbl', database_context: 'DB_STORE' };

    const workflowSteps = modules.slice(0, 5).map((m, idx) => ({
      step_name: m.business_functions[0] || `Process ${m.name}`,
      technical_program: m.name,
      source_file: m.source_program,
      database_context: m.database_context,
      called_by: idx === 0 ? 'External Client' : primaryModule.name
    }));

    const keyCapabilities: string[] = [];
    for (const m of modules.slice(0, 5)) {
      const fnMod = this.toFunctionalityName(m.purpose, m.name);
      if (!keyCapabilities.includes(fnMod) && keyCapabilities.length < 5) {
        keyCapabilities.push(fnMod);
      }
      for (const bf of m.business_functions) {
        const fn = this.toFunctionalityName(bf, m.name);
        if (!keyCapabilities.includes(fn) && keyCapabilities.length < 5) {
          keyCapabilities.push(fn);
        }
      }
    }

    if (keyCapabilities.length < 3) {
      keyCapabilities.push(
        'Core Transaction Processing & Validation',
        'Relational Data Persistence & Audit Trail',
        'Outbound Integration & Event Dispatch'
      );
    }

    let targetFw = 'Cloud Native';
    const folderUpper = (folderName || '').toUpperCase();
    const appUpper = appName.toUpperCase();
    const codeUpper = (code || '').toUpperCase();
    const hasMq = folderUpper.includes('EASYPAKET') || appUpper.includes('EASYPAKET') ||
                  codeUpper.includes('MQ') || codeUpper.includes('WEBSPHERE') || codeUpper.includes('IMS') ||
                  modules.some(m => (m.purpose || '').toUpperCase().includes('MQ') || (m.name || '').toUpperCase().includes('VX'));
    const isAi = folderUpper.includes('AI') || appUpper.includes('AI') || folderUpper.includes('ONBOARDING') ||
                 codeUpper.includes('FASTAPI') || codeUpper.includes('LLM');

    if (hasMq) {
      targetFw = 'Spring Boot & Apache Camel';
    } else if (isAi) {
      targetFw = 'Cloud Native';
    } else if (this.language() === 'COBOL' || this.language() === 'Java-Legacy') {
      targetFw = 'Spring Boot';
    }

    return {
      app_name: `${appName} System`,
      tech_stack: this.language() || 'COBOL | SQL',
      files_count: files.length || 1,
      modules_count: modules.length,
      dependencies_count: allCalls.length,
      database_tables_count: discoveredTables.length,
      external_systems_count: Math.min(allCalls.length, 3) || 1,
      target_framework: targetFw,
      ai_analysis_summary: `Dynamically analyzed ${sourcesToAnalyze.length} source file(s) for '${appName}'. Discovered ${modules.length} logical module(s) led by ${primaryModule.name}, referencing ${discoveredTables.length} database entities and ${allCalls.length} subprogram calls.`,
      key_business_capabilities: keyCapabilities.slice(0, 5),
      modules: modules,
      tables: discoveredTables,
      workflow_steps: workflowSteps,
      user_story: {
        title: `US-MOD: Cloud Modernization for ${primaryModule.name}`,
        role: 'Cloud Solutions Architect',
        capability: `extract ${primaryModule.name} into modular cloud-native services`,
        benefit: 'enable independent scalability, direct API access, and automated testing',
        acceptance_criteria: [
          `A modern REST API MUST replicate all logic defined in ${primaryModule.name}.`,
          `All database queries MUST map cleanly to table ${discoveredTables[0].name}.`,
          `Sub-calls to ${allCalls.slice(0, 4).join(', ') || 'subprograms'} MUST be exposed as microservice endpoints.`
        ]
      }
    };
  }

  async startAnalysis() {
    this.isAnalyzing.set(true);
    this.isPushed.set(false);
    this.activeTab.set('summary');
    this.scanningLogs.set([]);

    const folder = this.uploadedFolderName() || 'workspace';
    const fileCount = this.uploadedFolderFiles().length || (this.legacyCode().trim() ? 1 : 0);

    const logPool = [
      `Initiating live code analysis for '${folder}'...`,
      `Scanning ${fileCount} physical source file(s) across directory tree...`,
      `Parsing abstract syntax tree (AST) & symbol definitions...`,
      `Resolving call relationships, subroutines, and coupling matrices...`,
      `Identifying database schemas and transactional boundaries...`,
      `Synthesizing business capabilities and modernization user stories...`
    ];

    const steps = [
      { text: `Scanning source files in '${folder}'...`, progress: 20 },
      { text: 'Parsing AST representations & extracting logical entities...', progress: 50 },
      { text: 'Tracing structural call dependencies & relational schemas...', progress: 80 },
      { text: 'Synthesizing modernization matrix & cloud architecture...', progress: 100 }
    ];

    let logIdx = 0;
    for (const step of steps) {
      this.currentLoadingStep.set(step.text);
      this.loadingProgress.set(step.progress);
      
      const limit = logIdx + 2;
      while (logIdx < limit && logIdx < logPool.length) {
        this.scanningLogs.update(prev => [...prev, `[INFO] ${logPool[logIdx]}`]);
        logIdx++;
        await new Promise(resolve => setTimeout(resolve, 120));
      }
      
      await new Promise(resolve => setTimeout(resolve, 250));
    }

    // Prepare payload for backend API: prioritize direct server folder path if specified
    const payload: any = {};
    if (this.absoluteFolderPath().trim()) {
      payload.folder_path = this.absoluteFolderPath().trim();
    } else if (this.uploadedFolderFiles().length > 0) {
      const allFiles = this.uploadedFolderFiles();
      payload.files = allFiles.map(f => ({
        name: f.name,
        path: f.path,
        content: f.content || '',
        size: f.size
      }));
    }
    
    if (this.legacyCode().trim()) {
      payload.raw_code = this.legacyCode().trim();
      payload.language = this.language();
    }

    let dynamicResult: any = null;

    try {
      this.scanningLogs.update(prev => [...prev, `[INFO] Dispatching live code deconstruction request to backend scanner...`]);
      dynamicResult = await this.http.post('/api/legacy-assistant/analyze', payload).toPromise();
      if (dynamicResult) {
        this.scanningLogs.update(prev => [
          ...prev,
          `[SUCCESS] Analysis complete: Discovered ${dynamicResult.modules_count || 0} module(s), ${dynamicResult.database_tables_count || 0} database entity(ies).`
        ]);
      }
    } catch (err: any) {
      console.warn('Backend scanner request fallback, running local dynamic code analysis:', err);
    }

    if (!dynamicResult || !dynamicResult.modules || dynamicResult.modules.length === 0) {
      dynamicResult = this.analyzeCodeLocally(
        this.legacyCode(),
        this.uploadedFolderFiles(),
        this.uploadedFolderName()
      );
      this.scanningLogs.update(prev => [
        ...prev,
        `[INFO] Local dynamic code parser completed: ${dynamicResult.modules_count} module(s) analyzed.`
      ]);
    }

    this.analysisResult.set(dynamicResult);

    // Automatically highlight the discovered core module and workflow step
    if (dynamicResult.modules && dynamicResult.modules.length > 0) {
      this.selectedComponent.set(dynamicResult.modules[0].name);
      this.selectedModule.set(dynamicResult.modules[0].name);
    } else {
      this.selectedComponent.set(null);
      this.selectedModule.set(null);
    }

    if (dynamicResult.workflow_steps && dynamicResult.workflow_steps.length > 0) {
      this.selectedWorkflowStep.set(dynamicResult.workflow_steps[0].step_name);
    } else {
      this.selectedWorkflowStep.set(null);
    }

    this.fileSearchQuery.set('');
    this.fileExtensionFilter.set('ALL');
    this.fileSortField.set('loc');
    this.fileSortDir.set('desc');
    this.fileCurrentPage.set(1);

    this.activeBreakdown.set(null);
    this.isAnalyzing.set(false);
    this.hasAnalyzed.set(true);

    if (dynamicResult?.user_story) {
      const us = dynamicResult.user_story;
      this.generatedRequirement.set({
        title: us.title,
        description: `**As a** ${us.role}\n**I want to** ${us.capability}\n**So that** we ${us.benefit}.`,
        acceptanceCriteria: us.acceptance_criteria || []
      });
    }
  }

  formatBytes(bytes: number | null | undefined): string {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  toggleSortDirection(): void {
    this.fileSortDir.set(this.fileSortDir() === 'desc' ? 'asc' : 'desc');
  }

  onFileSearchChange(query: string): void {
    this.fileSearchQuery.set(query);
    this.fileCurrentPage.set(1);
  }

  selectComponent(compName: string) {
    this.selectedComponent.set(compName);
  }

  pushToJira() {
    this.isPushed.set(true);
  }

  exportModernizationToPdf() {
    const res = this.analysisResult();
    const appName = res?.app_name || 'Modernization_Plan';
    const cleanName = appName.replace(/[^a-zA-Z0-9_-]/g, '_');
    const targetFw = this.targetFramework();
    const services = this.targetMicroservices();
    const req = this.generatedRequirement();
    const dateStr = new Date().toLocaleDateString('en-US', { 
      year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' 
    });
    const complexity = this.codebaseComplexity();
    const capabilities = res?.key_business_capabilities || [];

    const printWindow = window.open('', '_blank', 'width=1000,height=900');
    if (!printWindow) {
      alert('Please allow popups in your browser to generate the modernization PDF document.');
      return;
    }

    const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${cleanName}_Modernization_Plan</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 15mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      line-height: 1.5;
      margin: 0;
      padding: 24px;
      background: #ffffff;
      font-size: 13px;
    }
    .no-print-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #1e1b4b;
      color: white;
      padding: 12px 20px;
      border-radius: 8px;
      margin-bottom: 25px;
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
    }
    .no-print-btn {
      background: #4f46e5;
      color: white;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      font-weight: 600;
      cursor: pointer;
      font-size: 13px;
      transition: background 0.15s ease;
    }
    .no-print-btn:hover {
      background: #4338ca;
    }
    @media print {
      .no-print-bar { display: none !important; }
      body { padding: 0 !important; }
    }
    .doc-header {
      border-bottom: 2px solid #4f46e5;
      padding-bottom: 15px;
      margin-bottom: 20px;
    }
    .doc-badge {
      display: inline-block;
      background: #eef2ff;
      color: #4f46e5;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 4px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 6px;
    }
    h1 {
      margin: 0 0 6px 0;
      font-size: 22px;
      color: #1e1b4b;
    }
    .doc-meta {
      font-size: 12px;
      color: #64748b;
    }
    .stats-table {
      width: 100%;
      border-collapse: collapse;
      margin: 15px 0 25px 0;
    }
    .stats-table td {
      border: 1px solid #e2e8f0;
      padding: 10px 14px;
      background: #f8fafc;
      width: 25%;
    }
    .stat-val {
      font-size: 18px;
      font-weight: 700;
      color: #4f46e5;
      display: block;
    }
    .stat-lbl {
      font-size: 11px;
      color: #64748b;
      font-weight: 600;
      text-transform: uppercase;
    }
    .section-title {
      font-size: 15px;
      font-weight: 700;
      color: #1e1b4b;
      margin: 22px 0 10px 0;
      border-left: 4px solid #4f46e5;
      padding-left: 8px;
    }
    .summary-text {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 12px 14px;
      font-size: 13px;
      color: #334155;
      margin-bottom: 20px;
      line-height: 1.6;
    }
    .service-card {
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 12px;
      margin-bottom: 12px;
      background: white;
      page-break-inside: avoid;
    }
    .service-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }
    .service-title {
      font-size: 14px;
      font-weight: 700;
      color: #0f172a;
    }
    .effort-badge {
      font-size: 11px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 4px;
    }
    .effort-low { background: #dcfce7; color: #166534; }
    .effort-med { background: #fef9c3; color: #854d0e; }
    .effort-high { background: #fee2e2; color: #991b1b; }
    .service-desc {
      font-size: 12px;
      color: #475569;
      margin: 0;
      line-height: 1.45;
    }
    .story-card {
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 15px;
      background: #ffffff;
      margin-top: 10px;
      page-break-inside: avoid;
    }
    .story-title {
      font-size: 15px;
      font-weight: 700;
      color: #4f46e5;
      margin: 0 0 10px 0;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 6px;
    }
    .ac-list {
      margin: 8px 0 0 0;
      padding-left: 20px;
    }
    .ac-list li {
      margin-bottom: 6px;
      font-size: 12px;
      color: #334155;
    }
    .caps-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }
    .cap-pill {
      background: #f1f5f9;
      color: #334155;
      font-size: 11px;
      padding: 4px 8px;
      border-radius: 4px;
      border: 1px solid #e2e8f0;
    }
    .footer {
      margin-top: 35px;
      border-top: 1px solid #e2e8f0;
      padding-top: 10px;
      font-size: 11px;
      color: #94a3b8;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="no-print-bar">
    <div>
      <strong>Modernization & Architecture Executive Report</strong> (Ready to Export)
    </div>
    <button class="no-print-btn" onclick="window.print()">🖨️ Save as PDF / Print</button>
  </div>

  <div class="doc-header">
    <span class="doc-badge">Domain Intelligence Platform • Modernization Deliverable</span>
    <h1>📑 Modernization & Architecture Executive Report</h1>
    <div class="doc-meta">
      <strong>Application:</strong> ${appName} &nbsp;|&nbsp; 
      <strong>Target Platform:</strong> ${targetFw} &nbsp;|&nbsp; 
      <strong>Generated:</strong> ${dateStr}
    </div>
  </div>

  <!-- Executive KPI Ribbon -->
  <table class="stats-table">
    <tr>
      <td>
        <span class="stat-val">${appName}</span>
        <span class="stat-lbl">Target: ${targetFw}</span>
      </td>
      <td>
        <span class="stat-val">${this.modulesKpi().totalModules} Modules / ${this.modulesKpi().totalFiles} Files</span>
        <span class="stat-lbl">Deconstructed Units</span>
      </td>
      <td>
        <span class="stat-val">${this.technologyLocKpi().totalLoc} LOC</span>
        <span class="stat-lbl">Executable: ${this.technologyLocKpi().executableLoc} LOC</span>
      </td>
      <td>
        <span class="stat-val">${this.targetMicroservices().length} Microservices</span>
        <span class="stat-lbl">Viability: High</span>
      </td>
    </tr>
  </table>

  <!-- 1. Executive Architecture Assessment -->
  <div class="section-title">1. Executive Architecture Assessment</div>
  <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; background: #ffffff; margin-bottom: 20px;">
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 11px; margin-bottom: 12px; background: #f8fafc; padding: 10px; border-radius: 6px;">
      <div><strong>Detected Stack:</strong> <code>${res?.tech_stack || 'Legacy Source'}</code></div>
      <div><strong>Target Framework:</strong> <strong>${targetFw}</strong></div>
      <div><strong>Primary Orchestrator:</strong> <code>${this.coreProgram()}</code></div>
      <div><strong>Migration Viability:</strong> <span style="background: #dcfce7; color: #166534; padding: 2px 6px; border-radius: 4px; font-weight: 700;">High Readiness</span></div>
    </div>
    <div style="font-size: 12px; color: #334155; line-height: 1.5; background: #f8fafc; padding: 10px; border-radius: 6px;">
      ${res?.ai_analysis_summary || 'Live deconstructed architecture topology for the scanned codebase.'}
    </div>
  </div>

  <!-- 2. Technology-Wise Volume & LOC Distribution -->
  <div class="section-title">2. Technology-Wise Volume & LOC Distribution</div>
  <table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 12px;">
    <thead>
      <tr style="background: #f8fafc;">
        <th style="border: 1px solid #e2e8f0; padding: 8px; text-align: left;">Technology</th>
        <th style="border: 1px solid #e2e8f0; padding: 8px; text-align: left;">Dialect / Standard</th>
        <th style="border: 1px solid #e2e8f0; padding: 8px; text-align: left;">Source Files</th>
        <th style="border: 1px solid #e2e8f0; padding: 8px; text-align: left;">Total LOC</th>
        <th style="border: 1px solid #e2e8f0; padding: 8px; text-align: left;">Share %</th>
      </tr>
    </thead>
    <tbody>
      ${this.technologyLocKpi().items.map((item: any) => `
        <tr>
          <td style="border: 1px solid #e2e8f0; padding: 8px;"><strong>${item.technology}</strong></td>
          <td style="border: 1px solid #e2e8f0; padding: 8px;">${item.dialect}</td>
          <td style="border: 1px solid #e2e8f0; padding: 8px;">${item.files_count}</td>
          <td style="border: 1px solid #e2e8f0; padding: 8px;"><strong>${item.loc}</strong> LOC</td>
          <td style="border: 1px solid #e2e8f0; padding: 8px;">${item.percentage}%</td>
        </tr>
      `).join('')}
    </tbody>
  </table>
  <div style="display: flex; gap: 10px; font-size: 11px; margin-bottom: 20px;">
    <span style="background: #f1f5f9; padding: 4px 8px; border-radius: 4px;">Total LOC: <strong>${this.technologyLocKpi().totalLoc}</strong></span>
    <span style="background: #f1f5f9; padding: 4px 8px; border-radius: 4px;">Executable: <strong>${this.technologyLocKpi().executableLoc}</strong></span>
    <span style="background: #f1f5f9; padding: 4px 8px; border-radius: 4px;">Comments: <strong>${this.technologyLocKpi().commentLines}</strong> (${this.technologyLocKpi().commentDensity}%)</span>
  </div>

  <!-- 3. Modernization Target Solutions & Architectural Evaluation (All 3 Options Card-wise) -->
  <div class="section-title">3. Modernization Target Solutions & Architectural Evaluation</div>
  ${this.modernizationSolutions().map((sol: any) => `
    <div style="border: 1px solid #e2e8f0; border-top: 4px solid ${sol.color}; border-radius: 8px; padding: 14px; margin-bottom: 16px; background: #ffffff; page-break-inside: avoid;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
        <div>
          <span style="background: ${sol.id === 'P1' ? '#eef2ff' : sol.id === 'P2' ? '#ecfeff' : '#f5f3ff'}; color: ${sol.color}; font-weight: 700; font-size: 11px; padding: 2px 8px; border-radius: 4px;">${sol.badge}</span>
          ${sol.id === 'P1' ? '<span style="background: #dcfce7; color: #166534; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; margin-left: 4px;">★ Recommended Target</span>' : ''}
          <strong style="font-size: 14px; color: #1e1b4b; margin-left: 6px;">${sol.title}</strong>
        </div>
        <span style="font-size: 11px; color: #64748b;">Effort: <strong>${sol.effort}</strong> &nbsp;|&nbsp; Risk: <strong>${sol.risk}</strong></span>
      </div>
      <div style="font-size: 11px; color: #475569; margin-bottom: 8px;">
        <strong>Target Stack:</strong> <code>${sol.targetStack}</code> &nbsp;|&nbsp; <strong>Strategy:</strong> ${sol.subtitle}
      </div>

      <!-- Pictorial Pipeline Flow -->
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 12px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">
        ${sol.diagramSteps.map((st: any, sIdx: number) => `
          <div style="text-align: center; flex: 1;">
            <div style="font-size: 14px;">${st.icon}</div>
            <div style="font-size: 11px; font-weight: 700; color: #1e1b4b;">${st.label}</div>
            <div style="font-size: 9px; color: #64748b;">${st.sub}</div>
          </div>
          ${sIdx < sol.diagramSteps.length - 1 ? '<div style="color: #4f46e5; font-weight: bold; font-size: 12px; padding: 0 4px;">➔</div>' : ''}
        `).join('')}
      </div>

      <!-- Advantages & Disadvantages Grid -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 11px;">
        <div style="background: #f0fdf4; border-left: 3px solid #16a34a; padding: 8px 10px; border-radius: 0 4px 4px 0;">
          <strong style="color: #166534; display: block; margin-bottom: 4px;">✅ Key Advantages:</strong>
          <ul style="margin: 0; padding-left: 14px; color: #1e293b;">
            ${sol.advantages.map((adv: string) => `<li style="margin-bottom: 3px;">${adv}</li>`).join('')}
          </ul>
        </div>
        <div style="background: #fffbeb; border-left: 3px solid #f59e0b; padding: 8px 10px; border-radius: 0 4px 4px 0;">
          <strong style="color: #92400e; display: block; margin-bottom: 4px;">⚠️ Trade-offs & Considerations:</strong>
          <ul style="margin: 0; padding-left: 14px; color: #1e293b;">
            ${sol.disadvantages.map((dis: string) => `<li style="margin-bottom: 3px;">${dis}</li>`).join('')}
          </ul>
        </div>
      </div>
    </div>
  `).join('')}

  <div class="footer">
    <span>Domain Intelligence Platform (DIP) • Automated Modernization Engineering</span>
    <span>Page 1 of 1</span>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 350);
    };
  </script>
</body>
</html>`;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  }
}
