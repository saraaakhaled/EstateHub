import { describe, it, expect } from 'vitest';
import { imageUrl, PLACEHOLDER_IMAGE } from './image-url';
import { environment } from '../../../environments/environment';

describe('imageUrl', () => {
  it('returns a placeholder when there is no image', () => {
    expect(imageUrl('')).toBe(PLACEHOLDER_IMAGE);
    expect(imageUrl(undefined)).toBe(PLACEHOLDER_IMAGE);
  });

  it('keeps absolute (Cloudinary) URLs untouched', () => {
    expect(imageUrl('https://res.cloudinary.com/demo/a.jpg')).toBe('https://res.cloudinary.com/demo/a.jpg');
  });

  it('prefixes legacy filenames with the API uploads path', () => {
    expect(imageUrl('123.png')).toBe(`${environment.apiUrl}/uploads/123.png`);
  });
});
