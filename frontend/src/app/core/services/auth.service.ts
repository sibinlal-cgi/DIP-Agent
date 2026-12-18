import { Injectable, signal } from '@angular/core';

export interface CurrentUser {
  id: string;
  displayName: string;
  email: string | null;
}

const STORAGE_KEY = 'dip.currentDeveloper';

/**
 * Phase 4's lightweight stand-in for real SSO — no auth, just a picked
 * identity persisted locally, sent as X-Developer-Id (see auth.interceptor)
 * instead of a bearer token. Swapping in real SSO (angular-oauth2-oidc)
 * later only needs to change how `currentUser` gets set here and how the
 * interceptor attaches it — no feature code depends on the mechanism.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly currentUser = signal<CurrentUser | null>(this.readStored());
  readonly isAuthenticated = signal(this.currentUser() !== null);

  setCurrentUser(user: CurrentUser): void {
    this.currentUser.set(user);
    this.isAuthenticated.set(true);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  }

  logout(): void {
    this.currentUser.set(null);
    this.isAuthenticated.set(false);
    localStorage.removeItem(STORAGE_KEY);
  }

  private readStored(): CurrentUser | null {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as CurrentUser;
    } catch {
      return null;
    }
  }
}
