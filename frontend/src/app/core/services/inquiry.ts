import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class InquiryService {

  private apiUrl = `${environment.apiUrl}/api/v1/inquiries`;

  constructor(private http: HttpClient) {}

  createInquiry(propertyId: string, message: string): Observable<any> {
    return this.http.post(this.apiUrl, { property: propertyId, message });
  }

  getMyInquiries(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/my`);
  }

  getReceived(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/received`);
  }

  updateStatus(id: string, status: string): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}/status`, { status });
  }
}
