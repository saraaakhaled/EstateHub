import {
  Component,
  input,
  output
} from '@angular/core';

import { RouterLink } from '@angular/router';
import { imageUrl } from '../../../core/utils/image-url';

@Component({
  selector: 'app-property-card',
  standalone: true,

  imports: [
    RouterLink
  ],

  templateUrl: './property-card.html',
  styleUrl: './property-card.css'
})
export class PropertyCard {

  property = input.required<any>();

  edit = output<string>();

  imageSrc(): string {
    return imageUrl(this.property().image);
  }


  delete = output<string>();


  // =========================
  // Check if property belongs
  // to current Agent
  // =========================

  isOwner(): boolean {

    try {
      if (JSON.parse(localStorage.getItem('user') || 'null')?.role === 'Admin') {
        return true;
      }
    } catch {
      // ignore corrupted user cache
    }


    const token =
      localStorage.getItem('token');

    if (!token) {
      return false;
    }

    try {

      const payload =
        JSON.parse(
          atob(
            token.split('.')[1]
          )
        );

      const currentUserId =
        payload.userId;

      const createdBy = this.property().createdBy;

      const ownerId =
        typeof createdBy === 'object'
          ? createdBy?._id
          : createdBy;

      return (
        String(ownerId) ===
        String(currentUserId)
      );

    } catch (error) {

      console.error(
        'Invalid token',
        error
      );

      return false;
    }
  }


  // =========================
  // Edit
  // =========================

  onEdit(): void {

    this.edit.emit(
      this.property()._id
    );
  }


  // =========================
  // Delete
  // =========================

  onDelete(): void {

    this.delete.emit(
      this.property()._id
    );
  }

}