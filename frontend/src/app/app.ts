import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Router, NavigationEnd } from '@angular/router';

interface PhaseNavLink {
  path: string;
  label: string;
  disabled?: boolean;
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly router = inject(Router);
  currentTitle = 'Business Workflow Explainer';

  readonly phases: PhaseNavLink[] = [
    { path: '/phase-2', label: 'Business Workflow Explainer' },
    { path: '/phase-1', label: 'Requirement Simplifier' },
    { path: '/legacy-assistant', label: 'Legacy Modernization Advisor' },
    { path: '/phase-4', label: 'Domain Learning Adviser' },
  ];

  constructor() {
    // Listen for navigation changes to update the top-bar title dynamically
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        const activePhase = this.phases.find(p => event.urlAfterRedirects.startsWith(p.path));
        if (activePhase) {
          this.currentTitle = activePhase.label;
        } else {
          this.currentTitle = 'Domain Intelligence Platform';
        }
      }
    });
  }
}
