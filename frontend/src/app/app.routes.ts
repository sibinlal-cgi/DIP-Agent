import { Routes } from '@angular/router';

import { Phase2WorkspaceComponent } from './features/phase2-workspace/phase2-workspace.component';
import { Phase3WorkspaceComponent } from './features/phase3-workspace/phase3-workspace.component';
import { Phase4WorkspaceComponent } from './features/phase4-workspace/phase4-workspace.component';
import { Phase5WorkspaceComponent } from './features/phase5-workspace/phase5-workspace.component';
import { WorkspaceComponent } from './features/workspace/workspace.component';
import { LegacyAssistantComponent } from './features/legacy-assistant/legacy-assistant.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'phase-2' },
  { path: 'phase-1', component: WorkspaceComponent },
  { path: 'phase-2', component: Phase2WorkspaceComponent },
  { path: 'legacy-assistant', component: LegacyAssistantComponent },
  { path: 'phase-3', component: Phase3WorkspaceComponent },
  { path: 'phase-4', component: Phase4WorkspaceComponent },
  { path: 'phase-5', component: Phase5WorkspaceComponent },
];
