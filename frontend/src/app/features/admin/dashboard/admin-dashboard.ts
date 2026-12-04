import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Chart, registerables } from 'chart.js';
import { Navbar } from '../../../shared/components/navbar/navbar';
import { Footer } from '../../../shared/components/footer/footer';
import { AdminService } from '../../../core/services/admin';

Chart.register(...registerables);

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [FormsModule, Navbar, Footer],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.css'
})
export class AdminDashboard implements OnInit, OnDestroy {

  stats = signal<any>(null);
  users = signal<any[]>([]);
  totalUsers = signal(0);
  totalPages = signal(1);
  error = signal('');

  page = 1;
  search = '';
  roleFilter = '';

  private charts: Chart[] = [];
  private timer: any;

  constructor(private admin: AdminService) {}

  ngOnInit(): void {
    this.admin.getStats().subscribe({
      next: (stats) => {
        this.stats.set(stats);
        setTimeout(() => this.drawCharts(stats), 0);
      },
      error: () => this.error.set('Could not load analytics.')
    });

    this.loadUsers();
  }

  ngOnDestroy(): void {
    this.charts.forEach((c) => c.destroy());
  }

  // ---------- charts ----------

  private drawCharts(s: any): void {
    this.charts.forEach((c) => c.destroy());
    this.charts = [];

    const palette = ['#1d4ed8', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#14b8a6', '#64748b'];
    const labels = (rows: any[]) => rows.map((r) => r.label);
    const values = (rows: any[]) => rows.map((r) => r.value);
    const make = (id: string, type: 'bar' | 'line' | 'doughnut', rows: any[], label: string) => {
      const el = document.getElementById(id) as HTMLCanvasElement | null;
      if (!el) { return; }
      this.charts.push(new Chart(el, {
        type,
        data: {
          labels: labels(rows),
          datasets: [{
            label,
            data: values(rows),
            backgroundColor: type === 'line' ? 'rgba(29,78,216,.15)' : palette,
            borderColor: type === 'line' ? '#1d4ed8' : undefined,
            fill: type === 'line',
            tension: 0.3
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: type === 'doughnut' } },
          scales: type === 'doughnut' ? {} : { y: { beginAtZero: true } }
        }
      }));
    };

    make('chartLocation', 'bar', s.propertiesByLocation, 'Listings');
    make('chartPrice', 'bar', s.avgPriceByType, 'Average price');
    make('chartMonth', 'line', s.appointmentsByMonth, 'Viewings');
    make('chartRoles', 'doughnut', s.usersByRole, 'Users');
  }

  summary(rows: any[] | undefined): string {
    return (rows ?? []).map((r) => `${r.label}: ${r.value}`).join(', ') || 'No data yet';
  }

  // ---------- users table (server-side pagination + filters) ----------

  loadUsers(): void {
    this.admin.getUsers({ q: this.search, role: this.roleFilter, page: this.page, limit: 8 }).subscribe({
      next: (res) => {
        this.users.set(res.items);
        this.totalUsers.set(res.total);
        this.totalPages.set(res.totalPages);
      },
      error: () => this.error.set('Could not load users.')
    });
  }

  onFilterChange(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.page = 1;
      this.loadUsers();
    }, 250);
  }

  goTo(page: number): void {
    if (page < 1 || page > this.totalPages()) { return; }
    this.page = page;
    this.loadUsers();
  }

  changeRole(user: any, role: string): void {
    this.admin.updateUser(user._id, { role }).subscribe({
      next: () => this.loadUsers(),
      error: (e) => alert(e.error?.message || 'Could not change the role.')
    });
  }

  toggleActive(user: any): void {
    this.admin.updateUser(user._id, { isActive: !user.isActive }).subscribe({
      next: () => this.loadUsers(),
      error: (e) => alert(e.error?.message || 'Could not update the account.')
    });
  }
}
