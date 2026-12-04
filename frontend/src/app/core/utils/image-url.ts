import { environment } from '../../../environments/environment';

export const PLACEHOLDER_IMAGE = 'assets/images/property-placeholder.jpg';

// Cloudinary (and seed) images are absolute URLs; legacy/dev images are plain filenames served by the API.
export function imageUrl(image?: string | null): string {
  if (!image) {
    return PLACEHOLDER_IMAGE;
  }
  if (/^https?:\/\//i.test(image)) {
    return image;
  }
  return `${environment.apiUrl}/uploads/${image}`;
}
