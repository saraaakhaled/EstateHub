import { Component } from '@angular/core';
import { Auth } from '../../../core/services/auth';
import {
  Router,
  RouterLink,
  RouterLinkActive
} from '@angular/router';

@Component({
  selector: 'app-dashboard-sidebar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive
  ],
  templateUrl: './dashboard-sidebar.html',
  styleUrl: './dashboard-sidebar.css'
})
export class DashboardSidebar {

  menuItems = [

    {
      label: 'Home',
      icon: '⌂',
      route: '/home'
    },

    {
      label: 'Properties',
      icon: '▣',
      route: '/properties'
    },

    {
      label: 'Dashboard',
      icon: '⌂',
      route: '/customer/dashboard'
    },

    {
      label: 'Profile',
      icon: '◉',
      route: '/customer/profile'
    },

    {
      label: 'Favorite Properties',
      icon: '♡',
      route: '/customer/favorites'
    },

    {
      label: 'My Inquiries & Viewings',
      icon: '✉',
      route: '/customer/inquiries'
    },

    {
      label: 'Messages',
      icon: '💬',
      route: '/messages'
    }

  ];

  constructor(
    private router: Router,
    private auth: Auth
  ) {}

  logout(): void {

    this.auth.logout();

    this.router.navigate(['/login']);

  }

}