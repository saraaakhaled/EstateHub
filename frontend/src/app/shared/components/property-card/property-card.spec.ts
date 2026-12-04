import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { PropertyCard } from './property-card';

const makeToken = (userId: string) => `x.${btoa(JSON.stringify({ userId }))}.y`;

describe('PropertyCard ownership', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ imports: [PropertyCard], providers: [provideRouter([])] });
  });

  const create = (createdBy: any) => {
    const fixture = TestBed.createComponent(PropertyCard);
    fixture.componentRef.setInput('property', { _id: 'p', title: 'T', listingType: 'Sale', price: 1, createdBy });
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  it('recognises the owner when createdBy is a populated object', () => {
    localStorage.setItem('token', makeToken('u1'));
    expect(create({ _id: 'u1', name: 'Agent' }).isOwner()).toBe(true);
  });

  it('recognises the owner when createdBy is a plain id', () => {
    localStorage.setItem('token', makeToken('u1'));
    expect(create('u1').isOwner()).toBe(true);
  });

  it('is false for other users and true for admins', () => {
    localStorage.setItem('token', makeToken('u2'));
    expect(create({ _id: 'u1' }).isOwner()).toBe(false);
    localStorage.setItem('user', JSON.stringify({ role: 'Admin' }));
    expect(create({ _id: 'u1' }).isOwner()).toBe(true);
  });
});
