import { Component, OnDestroy, OnInit, signal, ElementRef, ViewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Navbar } from '../../shared/components/navbar/navbar';
import { MessageService } from '../../core/services/message';
import { Auth } from '../../core/services/auth';

@Component({
  selector: 'app-messages',
  standalone: true,
  imports: [DatePipe, FormsModule, Navbar],
  templateUrl: './messages.html',
  styleUrl: './messages.css'
})
export class Messages implements OnInit, OnDestroy {

  conversations = signal<any[]>([]);
  thread = signal<any[]>([]);
  active = signal<{ _id: string; name: string } | null>(null);
  draft = '';
  error = signal('');

  @ViewChild('scroller') scroller?: ElementRef<HTMLElement>;

  private sub = new Subscription();

  constructor(
    private messages: MessageService,
    private route: ActivatedRoute,
    public auth: Auth
  ) {}

  ngOnInit(): void {
    this.messages.connect();
    this.loadConversations();

    const withId = this.route.snapshot.queryParamMap.get('with');
    if (withId) {
      this.open({ _id: withId, name: 'Conversation' });
    }

    // No WebSocket (e.g. Vercel serverless): poll every 8s instead
    if (!environment.realtime) {
      this.sub.add(
        interval(8000).subscribe(() => {
          this.loadConversations();
          const current = this.active();
          if (current) {
            this.messages.getThread(current._id).subscribe((t) => {
              if (t.length !== this.thread().length) {
                this.thread.set(t);
                this.scrollDown();
              }
            });
          }
        })
      );
    }

    // Real-time: new messages pushed over the WebSocket
    this.sub.add(
      this.messages.incomingMessage$.subscribe((m) => {
        if (this.active()?._id === m.sender) {
          this.thread.update((t) => [...t, m]);
          this.messages.getThread(m.sender).subscribe(); // marks as read on the server
          this.scrollDown();
        }
        this.loadConversations();
      })
    );
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  loadConversations(): void {
    this.messages.getConversations().subscribe({
      next: (c) => {
        this.conversations.set(c);
        const current = this.active();
        const match = current && c.find((x) => x.user?._id === current._id);
        if (match && current?.name === 'Conversation') {
          this.active.set({ _id: match.user._id, name: match.user.name });
        }
      },
      error: () => this.error.set('Could not load conversations.')
    });
  }

  open(user: { _id: string; name: string }): void {
    this.active.set(user);
    this.messages.getThread(user._id).subscribe({
      next: (t) => {
        this.thread.set(t);
        this.scrollDown();
        this.loadConversations();
      },
      error: () => this.error.set('Could not load messages.')
    });
  }

  send(): void {
    const to = this.active();
    const body = this.draft.trim();
    if (!to || !body) { return; }

    this.messages.send(to._id, body).subscribe({
      next: (m) => {
        this.thread.update((t) => [...t, m]);
        this.draft = '';
        this.scrollDown();
        this.loadConversations();
      },
      error: (e) => this.error.set(e.error?.message || 'Message not sent.')
    });
  }

  isMine(m: any): boolean {
    return m.sender === this.auth.getUser()?.id;
  }

  private scrollDown(): void {
    setTimeout(() => {
      const el = this.scroller?.nativeElement;
      if (el) { el.scrollTop = el.scrollHeight; }
    }, 0);
  }
}
