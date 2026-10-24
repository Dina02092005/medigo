export const orderStatuses = [
  'READY',
  'NEW',
  'ASSIGNED',
  'ESTIMATED',
  'IN_DELIVERY',
  'DELIVERED',
  'FAILED_DELIVERY',
] as const;

export function formatOrderStatus(status: string) {
  if (status === 'READY' || status === 'APPROVED') return 'ORDER APPROVED';
  if (status === 'IN_DELIVERY') return 'ORDER PICKED UP';
  return status.replaceAll('_', ' ');
}
