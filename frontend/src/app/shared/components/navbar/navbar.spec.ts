import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Navbar } from './navbar';
import { MessageService } from '../../../core/services/message';

describe('Navbar', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    vi.spyOn(TestBed.inject(MessageService), 'connect').mockImplementation(() => {});
  });

  const text = () => {
    const fixture = TestBed.createComponent(Navbar);
    fixture.detectChanges();
    return fixture.nativeElement.textContent as string;
  };

  it('shows Login / Sign Up to anonymous visitors', () => {
    const t = text();
    expect(t).toContain('Login');
    expect(t).toContain('Sign Up');
    expect(t).not.toContain('List Your Property');
  });

  it('shows "List Your Property" only to agents', () => {
    localStorage.setItem('token', 't');
    localStorage.setItem('user', JSON.stringify({ role: 'Agent' }));
    expect(text()).toContain('List Your Property');
    TestBed.inject(HttpTestingController).match(() => true).forEach((r) => r.flush([]));
  });

  it('hides it from buyers and shows Favorites instead', () => {
    localStorage.setItem('token', 't');
    localStorage.setItem('user', JSON.stringify({ role: 'Buyer' }));
    const t = text();
    expect(t).not.toContain('List Your Property');
    expect(t).toContain('Favorites');
    TestBed.inject(HttpTestingController).match(() => true).forEach((r) => r.flush([]));
  });
});
