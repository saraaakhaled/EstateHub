import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../services/auth';

export const authGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);

  return auth.isLoggedIn() ? true : router.createUrlTree(['/login']);
};

// UX-only guard. The API enforces the same roles in its middleware.
export const roleGuard = (...roles: string[]): CanActivateFn => () => {
  const auth = inject(Auth);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    return router.createUrlTree(['/login']);
  }
  return auth.hasRole(...roles) ? true : router.createUrlTree([auth.homeRoute()]);
};
