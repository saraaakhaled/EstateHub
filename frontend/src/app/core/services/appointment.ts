import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AppointmentService {

  private apiUrl = `${environment.apiUrl}/api/v1/appointments`;

  constructor(private http: HttpClient) {}

  book(property: string, date: string, note?: string): Observable<any> {
    return this.http.post(this.apiUrl, { property, date, note });
  }

  getMine(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/my`);
  }

  getReceived(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/received`);
  }

  updateStatus(id: string, status: 'Confirmed' | 'Cancelled' | 'Completed'): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}/status`, { status });
  }
}
