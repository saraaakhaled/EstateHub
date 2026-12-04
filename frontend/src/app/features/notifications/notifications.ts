import { Component, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Navbar } from '../../shared/components/navbar/navbar';
import { MessageService } from '../../core/services/message';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [DatePipe, RouterLink, Navbar],
  template: `
    <app-navbar />
    <main style="max-width:800px;margin:32px auto;padding:0 16px 64px;">
      <h1>Notifications</h1>
      @for (n of items(); track n._id) {
        <a [routerLink]="n.link || '/'" style="display:block;padding:14px;margin-bottom:8px;border:1px solid #e5e7eb;border-radius:10px;text-decoration:none;color:#111827;background:#fff;"
           [style.borderLeft]="n.readAt ? '1px solid #e5e7eb' : '4px solid #1d4ed8'">
          <strong>{{ n.text }}</strong><br />
          <small style="color:#4b5563;">{{ n.createdAt | date: 'MMM d, h:mm a' }}</small>
        </a>
      } @empty {
        <p style="color:#4b5563;">You're all caught up.</p>
      }
    </main>
  `
})
export class Notifications implements OnInit {

  items = signal<any[]>([]);

  constructor(private messages: MessageService) {}

  ngOnInit(): void {
    this.messages.getNotificationList().subscribe({
      next: (list) => {
        this.items.set(list);
        this.messages.markNotificationsRead().subscribe({ error: () => {} });
      },
      error: () => {}
    });
  }
}
