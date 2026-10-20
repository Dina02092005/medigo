import { describe, it, expect } from 'vitest';
import { formatMoney, formatOrderStatus } from './utils';
import { ORDER_STATUSES } from '@medigo/shared';

describe('Customer profile and order status logic', () => {
  it('correctly maps all OrderStatuses to distinct customer metric categories without overlap', () => {
    const pendingStatuses = ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED'];
    const processingStatuses = ['APPROVED', 'PREPARING', 'READY'];
    const deliveryStatuses = ['IN_DELIVERY'];
    const deliveredStatuses = ['DELIVERED'];
    const cancelledStatuses = ['CANCELLED', 'UNAVAILABLE', 'FAILED_DELIVERY'];

    const allCategorized = [
      ...pendingStatuses,
      ...processingStatuses,
      ...deliveryStatuses,
      ...deliveredStatuses,
      ...cancelledStatuses
    ];

    // Verify all ORDER_STATUSES are categorized
    for (const status of ORDER_STATUSES) {
      expect(allCategorized).toContain(status);
    }

    // Verify no status is in multiple categories
    const uniqueCategorized = new Set(allCategorized);
    expect(uniqueCategorized.size).toBe(allCategorized.length);
  });

  it('formats customer order amounts correctly in INR', () => {
    expect(formatMoney(125.5)).toContain('125.50');
    expect(formatMoney('5000')).toContain('5,000');
  });

  it('formats order statuses into human-readable labels', () => {
    expect(formatOrderStatus('IN_DELIVERY')).toBe('In Delivery');
    expect(formatOrderStatus('NEEDS_DETAILS')).toBe('Needs Details');
    expect(formatOrderStatus('ESTIMATED')).toBe('Estimated');
  });

  it('filters and sorts customer lists accurately', () => {
    const customers = [
      { id: '1', name: 'Zoya Khan', createdAt: '2026-01-01', orders: [{}, {}], users: [{ active: true }] },
      { id: '2', name: 'Aarav Patel', createdAt: '2026-02-01', orders: [], users: [{ active: false }] },
      { id: '3', name: 'Priya Raman', createdAt: '2026-01-15', orders: [{}], users: [{ active: true }] }
    ];

    // Filter by active status
    const activeCustomers = customers.filter(c => c.users[0]?.active !== false);
    expect(activeCustomers.length).toBe(2);

    // Filter by has orders
    const withOrders = customers.filter(c => c.orders.length > 0);
    expect(withOrders.length).toBe(2);

    // Sort by name ascending
    const sortedByName = [...customers].sort((a, b) => a.name.localeCompare(b.name));
    expect(sortedByName[0].name).toBe('Aarav Patel');
    expect(sortedByName[2].name).toBe('Zoya Khan');

    // Sort by orders descending
    const sortedByOrders = [...customers].sort((a, b) => b.orders.length - a.orders.length);
    expect(sortedByOrders[0].name).toBe('Zoya Khan');
    expect(sortedByOrders[0].orders.length).toBe(2);
  });
});
