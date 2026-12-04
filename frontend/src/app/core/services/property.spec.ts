import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { PropertyService } from './property';

describe('PropertyService', () => {
  let service: PropertyService;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(PropertyService);
    ctrl = TestBed.inject(HttpTestingController);
  });

  it('sends filters as query params and skips empty ones', () => {
    service.getPropertiesPage({ q: 'villa', type: 'Villa', minPrice: 1000, maxPrice: null, page: 2 }).subscribe();
    const req = ctrl.expectOne((r) => r.url.endsWith('/api/v1/properties'));
    expect(req.request.params.get('q')).toBe('villa');
    expect(req.request.params.get('minPrice')).toBe('1000');
    expect(req.request.params.has('maxPrice')).toBe(false);
    req.flush([]);
  });

  it('reads pagination totals from response headers', () => {
    let page: any;
    service.getPropertiesPage({ page: 2 }).subscribe((p) => (page = p));
    ctrl.expectOne((r) => r.url.endsWith('/api/v1/properties')).flush([{ _id: '1' }], {
      headers: { 'X-Total-Count': '25', 'X-Total-Pages': '3', 'X-Page': '2' }
    });
    expect(page).toEqual({ items: [{ _id: '1' }], total: 25, totalPages: 3, page: 2 });
  });

  it('adding a favorite updates the local cache and calls the API', () => {
    service.addToFavorites({ _id: 'p1', title: 'x' });
    expect(service.isFavorite('p1')).toBe(true);
    ctrl.expectOne((r) => r.method === 'POST' && r.url.endsWith('/favorites/p1')).flush({});

    service.removeFromFavorites('p1');
    expect(service.isFavorite('p1')).toBe(false);
    ctrl.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/favorites/p1')).flush({});
  });
});
