import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { Navbar } from '../../../shared/components/navbar/navbar';
import { Footer } from '../../../shared/components/footer/footer';

import { PropertyService } from '../../../core/services/property';
import { InquiryService } from '../../../core/services/inquiry';
import { AppointmentService } from '../../../core/services/appointment';
import { Auth } from '../../../core/services/auth';
import { imageUrl } from '../../../core/utils/image-url';
import * as L from 'leaflet';

@Component({
  selector: 'app-property-details',
  standalone: true,

  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    Navbar,
    Footer
  ],

  templateUrl: './property-details.html',
  styleUrl: './property-details.css'
})
export class PropertyDetails implements OnInit {

  property: any = null;

  selectedImage = '';

  propertyImages: string[] = [];

  isFavorite = false;

  isLoading = true;

  showInquiryForm = false;

  inquiryMessage = '';

  inquirySent = false;

  isSendingInquiry = false;

  // viewing request + map
  showViewingForm = false;
  viewingDate = '';
  viewingNote = '';
  viewingMessage = '';
  viewingError = '';
  isBookingViewing = false;
  private map: L.Map | null = null;

  constructor(
    private route: ActivatedRoute,
    private propertyService: PropertyService,
    private inquiryService: InquiryService,
    private appointmentService: AppointmentService,
    public auth: Auth,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {

    const id = this.route.snapshot.paramMap.get('id');

    console.log('DETAILS PAGE ID:', id);

    if (!id) {
      this.isLoading = false;
      return;
    }

    this.propertyService.getPropertyById(id).subscribe({

      next: (data) => {

        console.log('PROPERTY FROM API:', data);

        this.property = data;
        this.isFavorite = this.propertyService.isFavorite(data._id);
        setTimeout(() => this.initMap(), 0);

        this.propertyImages = [];

        // Main image
        if (data.image) {
          this.propertyImages.push(
            imageUrl(data.image)
          );
        }

        // Additional images
        if (data.images && data.images.length > 0) {

          data.images.forEach((image: string) => {

            this.propertyImages.push(
              imageUrl(image)
            );

          });

        }

        // Select first image
        if (this.propertyImages.length > 0) {
          this.selectedImage = this.propertyImages[0];
        }

        this.isLoading = false;

        this.cdr.detectChanges();

        console.log('PROPERTY SET:', this.property);
        console.log('PROPERTY IMAGES:', this.propertyImages);

      },

      error: (error) => {

        console.error('PROPERTY API ERROR:', error);

        this.isLoading = false;

        this.cdr.detectChanges();

      }

    });
  }

  selectImage(image: string): void {

    this.selectedImage = image;

  }

  toggleFavorite(): void {

    if (!this.property) {
      return;
    }

    if (this.isFavorite) {

      this.propertyService.removeFromFavorites(
        this.property._id
      );

      this.isFavorite = false;

    } else {

      this.propertyService.addToFavorites(
        this.property
      );

      this.isFavorite = true;
    }
  }

  contactAgent(): void {

    this.showInquiryForm = true;

    this.inquirySent = false;

  }

  closeInquiry(): void {

    this.showInquiryForm = false;

    this.inquiryMessage = '';

  }

  sendInquiry(): void {

    if (
      !this.property ||
      !this.inquiryMessage.trim()
    ) {
      return;
    }

    this.isSendingInquiry = true;

    this.inquiryService.createInquiry(
      this.property._id,
      this.inquiryMessage.trim()
    ).subscribe({

      next: (response) => {

        console.log('Inquiry created:', response);

        this.isSendingInquiry = false;

        this.inquirySent = true;

        this.inquiryMessage = '';

        this.cdr.detectChanges();

      },

      error: (error) => {

        console.error('Inquiry error:', error);

        this.isSendingInquiry = false;

        this.cdr.detectChanges();

      }

    });
  }

  // =========================
  // Agent helpers
  // =========================

  get agentId(): string {
    const owner = this.property?.createdBy;
    return typeof owner === 'object' ? owner?._id : owner;
  }

  // =========================
  // Viewing request (ViewingAppointment)
  // =========================

  openViewingForm(): void {
    this.showViewingForm = true;
    this.viewingMessage = '';
    this.viewingError = '';
  }

  bookViewing(): void {
    if (!this.property || !this.viewingDate) {
      this.viewingError = 'Please choose a date and time.';
      return;
    }

    this.isBookingViewing = true;
    this.viewingError = '';

    this.appointmentService
      .book(this.property._id, new Date(this.viewingDate).toISOString(), this.viewingNote.trim() || undefined)
      .subscribe({
        next: () => {
          this.isBookingViewing = false;
          this.viewingMessage = 'Viewing request sent! The agent will confirm it shortly.';
          this.viewingDate = '';
          this.viewingNote = '';
          this.cdr.detectChanges();
        },
        error: (error) => {
          this.isBookingViewing = false;
          this.viewingError = error.error?.errors?.[0]?.message || error.error?.message || 'Could not book the viewing.';
          this.cdr.detectChanges();
        }
      });
  }

  // =========================
  // Map (Leaflet + OpenStreetMap)
  // =========================

  private initMap(): void {
    const coords = this.property?.coordinates;
    const el = document.getElementById('property-map');

    if (!el || !coords?.lat || !coords?.lng) {
      return;
    }

    this.map?.remove();
    this.map = L.map(el).setView([coords.lat, coords.lng], 14);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(this.map);

    L.circleMarker([coords.lat, coords.lng], { radius: 10, color: '#1d4ed8', fillOpacity: 0.7 })
      .addTo(this.map)
      .bindPopup(this.property.title);
  }
}
