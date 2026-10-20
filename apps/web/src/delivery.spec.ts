import { describe, expect, it } from 'vitest';

describe('delivery management logic', () => {
  function getPartnerStatusKey(partner: { active: boolean; assignments?: Array<{ active: boolean; order?: { status: string } }> }) {
    if (!partner.active) return 'OFFLINE';
    const activeCount = (partner.assignments || []).filter(
      (a) => a.active && ['READY', 'IN_DELIVERY'].includes(a.order?.status || '')
    ).length;
    return activeCount > 0 ? 'ON_DELIVERY' : 'AVAILABLE';
  }

  function isOverdue(order: { status: string; createdAt: string; statusHistory?: Array<{ createdAt: string }> }, nowMs: number) {
    if (!['READY', 'IN_DELIVERY'].includes(order.status)) return false;
    const lastUpdate = order.statusHistory?.[0]?.createdAt || order.createdAt;
    const ageMinutes = (nowMs - new Date(lastUpdate).getTime()) / 60000;
    return ageMinutes > 45;
  }

  it('correctly categorizes partner status as AVAILABLE, ON_DELIVERY, or OFFLINE', () => {
    expect(getPartnerStatusKey({ active: false })).toBe('OFFLINE');
    expect(getPartnerStatusKey({ active: true, assignments: [] })).toBe('AVAILABLE');
    expect(
      getPartnerStatusKey({
        active: true,
        assignments: [{ active: true, order: { status: 'IN_DELIVERY' } }]
      })
    ).toBe('ON_DELIVERY');
    expect(
      getPartnerStatusKey({
        active: true,
        assignments: [{ active: false, order: { status: 'DELIVERED' } }]
      })
    ).toBe('AVAILABLE');
  });

  it('accurately detects overdue deliveries exceeding 45 minutes', () => {
    const now = new Date('2026-10-21T10:00:00Z').getTime();
    const recentOrder = {
      status: 'IN_DELIVERY',
      createdAt: '2026-10-21T09:40:00Z' // 20 mins ago
    };
    const overdueOrder = {
      status: 'IN_DELIVERY',
      createdAt: '2026-10-21T09:00:00Z' // 60 mins ago
    };
    const completedOldOrder = {
      status: 'DELIVERED',
      createdAt: '2026-10-21T08:00:00Z'
    };

    expect(isOverdue(recentOrder, now)).toBe(false);
    expect(isOverdue(overdueOrder, now)).toBe(true);
    expect(isOverdue(completedOldOrder, now)).toBe(false);
  });

  it('filters awaiting assignment orders strictly for READY orders with no active partner', () => {
    const orders = [
      { id: '1', status: 'NEW', deliveryAssignments: [] },
      { id: '2', status: 'READY', deliveryAssignments: [] },
      { id: '3', status: 'READY', deliveryAssignments: [{ active: true, partnerId: 'p1' }] },
      { id: '4', status: 'IN_DELIVERY', deliveryAssignments: [{ active: true, partnerId: 'p1' }] },
      { id: '5', status: 'DELIVERED', deliveryAssignments: [{ active: false, partnerId: 'p1' }] }
    ];

    const awaiting = orders.filter(
      (o) => o.status === 'READY' && (!o.deliveryAssignments || !o.deliveryAssignments.some((a) => a.active))
    );

    expect(awaiting.length).toBe(1);
    expect(awaiting[0].id).toBe('2');
  });
});
