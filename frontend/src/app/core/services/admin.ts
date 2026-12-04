import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Page<T> {
  items: T[];
  total: number;
  totalPages: number;
  page: number;
}

@Injectable({ providedIn: 'root' })
export class AdminService {

  private apiUrl = `${environment.apiUrl}/api/v1/admin`;

  constructor(private http: HttpClient) {}

  getStats(): Observable<any> {
    return this.http.get(`${this.apiUrl}/stats`);
  }

  getUsers(params: { q?: string; role?: string; page?: number; limit?: number }): Observable<Page<any>> {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') {
        httpParams = httpParams.set(k, String(v));
      }
    });
    return this.http.get<any[]>(`${this.apiUrl}/users`, { params: httpParams, observe: 'response' }).pipe(
      map((res) => ({
        items: res.body ?? [],
        total: Number(res.headers.get('X-Total-Count') ?? 0),
        totalPages: Number(res.headers.get('X-Total-Pages') ?? 1),
        page: Number(res.headers.get('X-Page') ?? 1)
      }))
    );
  }

  updateUser(id: string, changes: { role?: string; isActive?: boolean }): Observable<any> {
    return this.http.patch(`${this.apiUrl}/users/${id}`, changes);
  }
}
