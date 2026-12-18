import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';

import { AuthService } from '../services/auth.service';

// Attaches the picked developer identity (Phase 4's lightweight stand-in for
// real SSO) as a header instead of a bearer token. Swapping in real SSO
// later only needs to change this file — feature code never reads identity
// directly, it always goes through this header, backend-side.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const developerId = auth.currentUser()?.id;
  if (!developerId) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { 'X-Developer-Id': developerId } }));
};
