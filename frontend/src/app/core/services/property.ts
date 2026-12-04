import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Page } from './admin';

export interface PropertyFilters {
  q?: string;
  type?: string;
  location?: string;
  listingType?: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  bedrooms?: number | null;
  sort?: string;
  page?: number;
  limit?: number;
  mine?: string;
  amenities?: string;
}

@Injectable({
  providedIn: 'root'
})
export class PropertyService {

  private apiUrl = `${environment.apiUrl}/api/v1/properties`;

  private favoritesKey = 'favorites';

  constructor(private http: HttpClient) {}

  private toParams(filters: PropertyFilters = {}): HttpParams {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });
    return params;
  }

  // =========================
  // Properties (public)
  // =========================

  // Plain array (kept for existing components). Pass filters to filter on the server.
  getProperties(filters: PropertyFilters = {}): Observable<any[]> {
    return this.http.get<any[]>(this.apiUrl, { params: this.toParams(filters) });
  }

  // Server-side pagination: totals come from the X-Total-* response headers.
  getPropertiesPage(filters: PropertyFilters = {}): Observable<Page<any>> {
    return this.http
      .get<any[]>(this.apiUrl, { params: this.toParams(filters), observe: 'response' })
      .pipe(
        map((res) => ({
          items: res.body ?? [],
          total: Number(res.headers.get('X-Total-Count') ?? 0),
          totalPages: Number(res.headers.get('X-Total-Pages') ?? 1),
          page: Number(res.headers.get('X-Page') ?? 1)
        }))
      );
  }

  getPropertyById(id: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/${id}`);
  }

  getAmenities(): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiUrl}/api/v1/amenities`);
  }

  // =========================
  // Create / Update / Delete (Agent, Admin)
  // =========================

  createProperty(property: any, images: File[]): Observable<any> {

    const formData = new FormData();

    ['title', 'description', 'price', 'propertyType', 'listingType', 'location', 'bedrooms', 'bathrooms', 'area', 'lat', 'lng']
      .forEach((field) => {
        if (property[field] !== undefined && property[field] !== null && property[field] !== '') {
          formData.append(field, property[field]);
        }
      });

    if (Array.isArray(property.amenities) && property.amenities.length > 0) {
      formData.append('amenities', property.amenities.join(','));
    }

    if (images.length > 0) {
      formData.append('image', images[0]);
      images.slice(1).forEach((image) => formData.append('images', image));
    }

    return this.http.post<any>(this.apiUrl, formData);
  }

  updateProperty(id: string, property: any): Observable<any> {
    return this.http.patch<any>(`${this.apiUrl}/${id}`, property);
  }

  deleteProperty(id: string): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`);
  }

  // =========================
  // Favorites
  // The server is the source of truth; localStorage is a per-session cache
  // so existing components can keep reading favorites synchronously.
  // =========================

  syncFavorites(): Observable<any[]> {
    return this.http
      .get<any[]>(`${environment.apiUrl}/api/v1/favorites`)
      .pipe(tap((favorites) => localStorage.setItem(this.favoritesKey, JSON.stringify(favorites))));
  }

  getFavorites(): any[] {
    try {
      return JSON.parse(localStorage.getItem(this.favoritesKey) || '[]');
    } catch {
      localStorage.removeItem(this.favoritesKey);
      return [];
    }
  }

  addToFavorites(property: any): void {
    const favorites = this.getFavorites();

    if (!favorites.some((item: any) => item._id === property._id)) {
      favorites.push(property);
      localStorage.setItem(this.favoritesKey, JSON.stringify(favorites));
    }

    this.http
      .post(`${environment.apiUrl}/api/v1/favorites/${property._id}`, {})
      .subscribe({ error: (e) => console.error('Could not save favorite', e) });
  }

  removeFromFavorites(id: string): void {
    const updated = this.getFavorites().filter((item: any) => item._id !== id);
    localStorage.setItem(this.favoritesKey, JSON.stringify(updated));

    this.http
      .delete(`${environment.apiUrl}/api/v1/favorites/${id}`)
      .subscribe({ error: (e) => console.error('Could not remove favorite', e) });
  }

  isFavorite(id: string): boolean {
    return this.getFavorites().some((item: any) => item._id === id);
  }
}
