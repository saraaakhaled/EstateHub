import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { authGuard, roleGuard } from './auth.guard';
import { Auth } from '../services/auth';

describe('route guards', () => {
  let auth: Auth;
  let router: Router;

  const run = (guard: any) => TestBed.runInInjectionContext(() => guard({} as any, {} as any));

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideRouter([])] });
    auth = TestBed.inject(Auth);
    router = TestBed.inject(Router);
  });

  it('authGuard redirects anonymous users to /login', () => {
    const result = run(authGuard) as UrlTree;
    expect(router.serializeUrl(result)).toBe('/login');
  });

  it('authGuard lets logged-in users through', () => {
    auth.saveSession({ token: 't' });
    expect(run(authGuard)).toBe(true);
  });

  it('roleGuard blocks a Buyer from an Admin route and sends them to their home', () => {
    auth.saveSession({ token: 't', user: { id: '1', name: 'b', email: 'b@b.com', role: 'Buyer', phone: '1' } });
    const result = run(roleGuard('Admin')) as UrlTree;
    expect(router.serializeUrl(result)).toBe('/customer/dashboard');
  });

  it('roleGuard allows a matching role', () => {
    auth.saveSession({ token: 't', user: { id: '1', name: 'a', email: 'a@a.com', role: 'Agent', phone: '1' } });
    expect(run(roleGuard('Agent', 'Admin'))).toBe(true);
  });
});
