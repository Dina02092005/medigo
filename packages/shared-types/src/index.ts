export const ORDER_STATUSES = [
  'NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED', 'APPROVED',
  'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED', 'CANCELLED', 'UNAVAILABLE', 'FAILED_DELIVERY'
] as const;
export type OrderStatus = typeof ORDER_STATUSES[number];
export type UserRole = 'ADMIN' | 'PHARMACY' | 'DELIVERY' | 'CUSTOMER';
export const TERMINAL_STATUSES: readonly OrderStatus[] = ['DELIVERED', 'CANCELLED', 'UNAVAILABLE'];

export const PAYOUT_STATUSES = ['PENDING', 'PROCESSING', 'PAID', 'FAILED', 'DISPUTED'] as const;
export type PayoutStatus = typeof PAYOUT_STATUSES[number];

export const DISPUTE_STATUSES = ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'] as const;
export type DisputeStatus = typeof DISPUTE_STATUSES[number];

export const DISPUTE_REASONS = ['INCORRECT_AMOUNT', 'MISSING_PAYOUT', 'DELAYED_SETTLEMENT', 'OTHER'] as const;
export type DisputeReason = typeof DISPUTE_REASONS[number];
