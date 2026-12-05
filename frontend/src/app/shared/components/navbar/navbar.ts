import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Auth } from '../../../core/services/auth';
import { MessageService } from '../../../core/services/message';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css'
})
export class Navbar implements OnInit, OnDestroy {

  unread = signal(0);

  private sub?: Subscription;

  constructor(
    public auth: Auth,
    private router: Router,
    private messages: MessageService
  ) {}

  ngOnInit(): void {
    if (!this.auth.isLoggedIn()) {
      return;
    }

    this.messages.connect();

    this.messages.getNotificationList().subscribe({
      next: (items) => this.unread.set(items.filter((n) => !n.readAt).length),
      error: () => {}
    });

    this.sub = this.messages.incomingNotification$.subscribe(() => this.unread.update((n) => n + 1));

    if (!environment.realtime) {
      this.sub.add(
        interval(30000).subscribe(() =>
          this.messages.getNotificationList().subscribe({
            next: (items) => this.unread.set(items.filter((n) => !n.readAt).length),
            error: () => {}
          })
        )
      );
    }
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  logout(): void {
    this.auth.logout();
    this.messages.disconnect();
    this.router.navigate(['/login']);
  }
}
