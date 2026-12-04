import { Component, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Navbar } from '../../../shared/components/navbar/navbar';
import { Footer } from '../../../shared/components/footer/footer';
import { InquiryService } from '../../../core/services/inquiry';
import { AppointmentService } from '../../../core/services/appointment';

@Component({
  selector: 'app-agent-inquiries',
  standalone: true,
  imports: [DatePipe, RouterLink, Navbar, Footer],
  templateUrl: './agent-inquiries.html',
  styleUrl: './agent-inquiries.css'
})
export class AgentInquiries implements OnInit {

  inquiries = signal<any[]>([]);
  viewings = signal<any[]>([]);
  tab = signal<'inquiries' | 'viewings'>('inquiries');
  error = signal('');

  readonly inquiryStatuses = ['Pending', 'Contacted', 'Viewing Scheduled', 'Closed'];

  constructor(
    private inquiryService: InquiryService,
    private appointmentService: AppointmentService
  ) {}

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.inquiryService.getReceived().subscribe({
      next: (d) => this.inquiries.set(d),
      error: () => this.error.set('Could not load inquiries.')
    });
    this.appointmentService.getReceived().subscribe({
      next: (d) => this.viewings.set(d),
      error: () => this.error.set('Could not load viewings.')
    });
  }

  setInquiryStatus(id: string, status: string): void {
    this.inquiryService.updateStatus(id, status).subscribe({
      next: () => this.reload(),
      error: (e) => this.error.set(e.error?.message || 'Update failed')
    });
  }

  setViewingStatus(id: string, status: 'Confirmed' | 'Cancelled' | 'Completed'): void {
    this.appointmentService.updateStatus(id, status).subscribe({
      next: () => this.reload(),
      error: (e) => this.error.set(e.error?.message || 'Update failed')
    });
  }
}
