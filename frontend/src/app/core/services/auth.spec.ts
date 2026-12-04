import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Auth } from './auth';

const session = (role: 'Admin' | 'Agent' | 'Buyer') => ({
  token: 'access',
  refreshToken: 'refresh',
  user: { id: '1', name: 'T', email: 't@t.com', role, phone: '1' }
});

describe('Auth service', () => {
  let auth: Auth;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(Auth);
    http = TestBed.inject(HttpTestingController);
  });

  it('stores the session and reports login state', () => {
    expect(auth.isLoggedIn()).toBe(false);
    auth.saveSession(session('Buyer'));
    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.getToken()).toBe('access');
    expect(auth.getRefreshToken()).toBe('refresh');
    expect(auth.getRole()).toBe('Buyer');
  });

  it('routes each role to its own home', () => {
    auth.saveSession(session('Admin'));
    expect(auth.homeRoute()).toBe('/admin/dashboard');
    auth.saveSession(session('Agent'));
    expect(auth.homeRoute()).toBe('/agent/dashboard');
    auth.saveSession(session('Buyer'));
    expect(auth.homeRoute()).toBe('/customer/dashboard');
  });

  it('hasRole checks against the stored user', () => {
    auth.saveSession(session('Agent'));
    expect(auth.hasRole('Agent', 'Admin')).toBe(true);
    expect(auth.hasRole('Admin')).toBe(false);
  });

  it('logout revokes the refresh token on the server and clears storage', () => {
    auth.saveSession(session('Buyer'));
    auth.logout();
    const req = http.expectOne((r) => r.url.endsWith('/auth/logout'));
    expect(req.request.body).toEqual({ refreshToken: 'refresh' });
    req.flush({});
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('user')).toBeNull();
  });
});
