export const ORDER_STATUSES = [
  'NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED', 'APPROVED',
  'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED', 'CANCELLED', 'UNAVAILABLE', 'FAILED_DELIVERY'
] as const;
export type OrderStatus = typeof ORDER_STATUSES[number];
export type UserRole = 'ADMIN' | 'PHARMACY' | 'DELIVERY' | 'CUSTOMER';
export const TERMINAL_STATUSES: readonly OrderStatus[] = ['DELIVERED', 'CANCELLED', 'UNAVAILABLE'];
