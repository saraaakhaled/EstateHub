import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class MessageService {

  private apiUrl = `${environment.apiUrl}/api/v1`;
  private socket: Socket | null = null;

  readonly incomingMessage$ = new Subject<any>();
  readonly incomingNotification$ = new Subject<any>();

  constructor(private http: HttpClient) {}

  // Opens the real-time connection (idempotent). Safe to call after every login / page load.
  connect(): void {
    const token = localStorage.getItem('token');
    if (!environment.realtime || !token || this.socket?.connected) {
      return;
    }
    this.disconnect();
    this.socket = io(environment.apiUrl, { auth: { token }, transports: ['websocket', 'polling'] });
    this.socket.on('message:new', (m) => this.incomingMessage$.next(m));
    this.socket.on('notification:new', (n) => this.incomingNotification$.next(n));
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
  }

  getConversations(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/messages/conversations`);
  }

  getThread(userId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/messages/with/${userId}`);
  }

  send(recipient: string, body: string, property?: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/messages`, { recipient, body, property });
  }

  getNotificationList(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/notifications`);
  }

  markNotificationsRead(): Observable<any> {
    return this.http.patch(`${this.apiUrl}/notifications/read-all`, {});
  }

}
