import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'login', children: [] }]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
  });

  it('adds the Bearer token to API requests', () => {
    localStorage.setItem('token', 'abc');
    http.get('/api/v1/x').subscribe();
    const req = ctrl.expectOne('/api/v1/x');
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc');
    req.flush({});
  });

  it('refreshes the access token once on 401 and retries the request', () => {
    localStorage.setItem('token', 'expired');
    localStorage.setItem('refreshToken', 'r1');
    let result: any;
    http.get('/api/v1/secure').subscribe((r) => (result = r));

    ctrl.expectOne('/api/v1/secure').flush({}, { status: 401, statusText: 'Unauthorized' });

    const refresh = ctrl.expectOne((r) => r.url.endsWith('/auth/refresh'));
    expect(refresh.request.body).toEqual({ refreshToken: 'r1' });
    refresh.flush({ token: 'fresh', refreshToken: 'r2' });

    const retry = ctrl.expectOne('/api/v1/secure');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer fresh');
    retry.flush({ ok: true });

    expect(result).toEqual({ ok: true });
    expect(localStorage.getItem('refreshToken')).toBe('r2');
  });

  it('clears the session when the refresh token is rejected', () => {
    localStorage.setItem('token', 'expired');
    localStorage.setItem('refreshToken', 'bad');
    http.get('/api/v1/secure').subscribe({ error: () => {} });

    ctrl.expectOne('/api/v1/secure').flush({}, { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne((r) => r.url.endsWith('/auth/refresh')).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });
});
