import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: 'Admin' | 'Agent' | 'Buyer';
  phone: string;
}

@Injectable({
  providedIn: 'root'
})
export class Auth {

  private apiUrl = `${environment.apiUrl}/api/v1/auth`;

  constructor(private http: HttpClient) {}

  signup(user: {
    name: string;
    email: string;
    password: string;
    role: string;
    phone: string;
  }): Observable<any> {
    return this.http.post(`${this.apiUrl}/signup`, user);
  }

  login(email: string, password: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/login`, { email, password });
  }

  refresh(): Observable<any> {
    return this.http
      .post<any>(`${this.apiUrl}/refresh`, { refreshToken: this.getRefreshToken() })
      .pipe(tap((res) => this.saveSession(res)));
  }

  getProfile(): Observable<any> {
    return this.http.get(`${this.apiUrl}/profile`);
  }

  getAgents(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/agents`);
  }

  // ---------- session storage ----------

  saveSession(res: { token: string; refreshToken?: string; user?: SessionUser }): void {
    localStorage.setItem('token', res.token);
    if (res.refreshToken) {
      localStorage.setItem('refreshToken', res.refreshToken);
    }
    if (res.user) {
      localStorage.setItem('user', JSON.stringify(res.user));
    }
  }

  // kept for backwards compatibility with older components
  saveToken(token: string): void {
    localStorage.setItem('token', token);
  }

  getToken(): string | null {
    return localStorage.getItem('token');
  }

  getRefreshToken(): string | null {
    return localStorage.getItem('refreshToken');
  }

  getUser(): SessionUser | null {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
      return null;
    }
  }

  getRole(): string | null {
    return this.getUser()?.role ?? null;
  }

  hasRole(...roles: string[]): boolean {
    const role = this.getRole();
    return !!role && roles.includes(role);
  }

  isLoggedIn(): boolean {
    return !!localStorage.getItem('token') || !!localStorage.getItem('refreshToken');
  }

  homeRoute(): string {
    switch (this.getRole()) {
      case 'Admin': return '/admin/dashboard';
      case 'Agent': return '/agent/dashboard';
      default: return '/customer/dashboard';
    }
  }

  clearSession(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    localStorage.removeItem('favorites');
  }

  logout(): void {
    const refreshToken = this.getRefreshToken();
    if (refreshToken) {
      this.http.post(`${this.apiUrl}/logout`, { refreshToken }).subscribe({ error: () => {} });
    }
    this.clearSession();
  }
}
