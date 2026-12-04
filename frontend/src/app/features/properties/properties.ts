import {
  Component,
  OnInit,
  ChangeDetectorRef
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { PropertyCard } from '../../shared/components/property-card/property-card';
import { Navbar } from '../../shared/components/navbar/navbar';
import { Footer } from '../../shared/components/footer/footer';

import { PropertyService } from '../../core/services/property';


@Component({
  selector: 'app-properties',
  standalone: true,

  imports: [
    FormsModule,
    PropertyCard,
    Navbar,
    Footer
  ],

  templateUrl: './properties.html',
  styleUrl: './properties.css'
})
export class Properties implements OnInit {

  properties: any[] = [];

  filteredProperties: any[] = [];

  searchText = '';

  selectedType = 'All Types';

  selectedLocation = 'All Locations';

  selectedPrice = 'Any Price';


  constructor(
    private propertyService: PropertyService,
    private route: ActivatedRoute,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}


  // =========================
  // Init
  // =========================

  ngOnInit(): void {

    const params =
      this.route.snapshot.queryParams;


    this.searchText =
      params['search'] || '';


    this.selectedType =
      params['type'] || 'All Types';


    this.selectedLocation =
      params['location'] || 'All Locations';


    this.selectedPrice =
      params['price'] || 'Any Price';


    this.loadProperties();
  }


  // =========================
  // Load Properties (server-side filters + pagination)
  // =========================

  page = 1;

  totalPages = 1;

  totalCount = 0;

  sortBy = 'newest';

  private searchTimer: any;

  private buildFilters() {

    const filters: any = {
      page: this.page,
      limit: 9,
      sort: this.sortBy
    };

    if (this.searchText.trim()) {
      filters.q = this.searchText.trim();
    }

    if (this.selectedType !== 'All Types') {
      filters.type = this.selectedType;
    }

    if (this.selectedLocation !== 'All Locations') {
      filters.location = this.selectedLocation;
    }

    const ranges: Record<string, [number | null, number | null]> = {
      'Under $100k': [null, 100000],
      '$100k - $300k': [100000, 300000],
      '$300k - $500k': [300000, 500000],
      '$500k+': [500000, null]
    };

    const range = ranges[this.selectedPrice];

    if (range) {
      filters.minPrice = range[0];
      filters.maxPrice = range[1];
    }

    return filters;
  }

  loadProperties(): void {

    this.propertyService
      .getPropertiesPage(this.buildFilters())
      .subscribe({

        next: (result) => {

          this.properties = result.items;

          this.filteredProperties = result.items;

          this.totalCount = result.total;

          this.totalPages = result.totalPages;

          this.cdr.detectChanges();
        },

        error: () => {

          this.properties = [];

          this.filteredProperties = [];

          this.totalCount = 0;

          this.totalPages = 1;

          this.cdr.detectChanges();
        }

      });
  }


  // =========================
  // Filters (any change goes back to page 1 and re-queries the API)
  // =========================

  applyFilters(): void {

    clearTimeout(this.searchTimer);

    this.searchTimer = setTimeout(() => {

      this.page = 1;

      this.loadProperties();

    }, 250);
  }


  goToPage(page: number): void {

    if (page < 1 || page > this.totalPages) {
      return;
    }

    this.page = page;

    this.loadProperties();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }


  clearFilters(): void {

    this.searchText = '';

    this.selectedType = 'All Types';

    this.selectedLocation = 'All Locations';

    this.selectedPrice = 'Any Price';

    this.sortBy = 'newest';

    this.page = 1;

    this.loadProperties();
  }


  // =========================
  // Edit Property
  // =========================

  editProperty(id: string): void {


    this.router.navigate([
      '/edit-property',
      id
    ]);
  }


  // =========================
  // Delete Property
  // =========================

  deleteProperty(id: string): void {

    const confirmed =
      window.confirm(
        'Are you sure you want to delete this property?'
      );


    if (!confirmed) {
      return;
    }


    this.propertyService
      .deleteProperty(id)
      .subscribe({

        next: (response) => {


          // Remove property from local arrays

          this.properties =
            this.properties.filter(
              (property) =>
                property._id !== id
            );


          this.filteredProperties =
            this.filteredProperties.filter(
              (property) =>
                property._id !== id
            );

          this.totalCount = Math.max(0, this.totalCount - 1);


          this.cdr.detectChanges();

        },


        error: (error) => {

          console.error(
            'Delete property error:',
            error
          );


          if (
            error.status === 403
          ) {

            alert(
              'You can only delete your own properties.'
            );

          }

          else if (
            error.status === 401
          ) {

            alert(
              'Your session has expired. Please login again.'
            );

          }

          else {

            alert(
              'Failed to delete property.'
            );

          }

        }

      });

  }

}