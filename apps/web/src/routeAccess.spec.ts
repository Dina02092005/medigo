import { describe, expect, it } from 'vitest';
import { canAccessRoute, homePathFor } from './routeAccess';

describe('role-based route access', () => {
  it('keeps customer sessions out of operations-only pages', () => {
    expect(canAccessRoute('CUSTOMER', ['ADMIN'])).toBe(false);
    expect(canAccessRoute('CUSTOMER', ['ADMIN', 'DELIVERY'])).toBe(false);
    expect(canAccessRoute('CUSTOMER', ['ADMIN', 'PHARMACY', 'DELIVERY', 'CUSTOMER'])).toBe(true);
  });

  it('returns customers to Orders rather than the admin dashboard', () => {
    expect(homePathFor('CUSTOMER')).toBe('/orders');
    expect(homePathFor('ADMIN')).toBe('/dashboard');
    expect(homePathFor(undefined)).toBe('/orders');
  });
});
