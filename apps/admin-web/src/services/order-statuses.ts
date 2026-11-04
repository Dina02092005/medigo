export const orderStatuses = [
  'PRESCRIPTION_SUBMITTED',
  'NEEDS_DETAILS',
  'PHARMACY_ASSIGNED',
  'ESTIMATED',
  'READY',
  'IN_DELIVERY',
  'DELIVERED',
  'FAILED_DELIVERY',
  'UNAVAILABLE',
  'CANCELLED',
] as const;

const statusGroups: Record<(typeof orderStatuses)[number], readonly string[]> = {
  PRESCRIPTION_SUBMITTED: ['PRESCRIPTION_SUBMITTED', 'NEW', 'ADMIN_REVIEW'],
  NEEDS_DETAILS: ['NEEDS_DETAILS'],
  PHARMACY_ASSIGNED: ['PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'ASSIGNED', 'REVIEWING'],
  ESTIMATED: ['ESTIMATED', 'QUOTATION_RECEIVED', 'ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL'],
  READY: ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED'],
  IN_DELIVERY: ['IN_DELIVERY', 'PICKED_UP', 'OUT_FOR_DELIVERY'],
  DELIVERED: ['DELIVERED'],
  FAILED_DELIVERY: ['FAILED_DELIVERY'],
  UNAVAILABLE: ['UNAVAILABLE', 'PHARMACY_UNAVAILABLE'],
  CANCELLED: ['CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED'],
};

export function statusesForFilter(status: string) {
  return statusGroups[status as keyof typeof statusGroups];
}

export function formatOrderStatus(status: string) {
  const labels: Record<string, string> = {
    PRESCRIPTION_SUBMITTED: 'Prescription Submitted',
    NEEDS_DETAILS: 'Needs Details',
    ADMIN_REVIEW: 'Admin Review',
    PHARMACY_ASSIGNED: 'Assigned to Pharmacy',
    AWAITING_PHARMACY_QUOTATION: 'Awaiting Pharmacy Quotation',
    QUOTATION_RECEIVED: 'Quotation Received',
    ADMIN_APPROVED_QUOTATION: 'Admin Approved Quotation',
    AWAITING_CUSTOMER_APPROVAL: 'Awaiting Customer Approval',
    CUSTOMER_APPROVED: 'Customer Approved',
    PAYMENT_PENDING: 'Payment Pending',
    PAYMENT_SUCCESSFUL: 'Payment Successful',
    PREPARING: 'Preparing',
    READY_FOR_PICKUP: 'Ready for Pickup',
    WAITING_FOR_DELIVERY_PARTNER: 'Waiting for Delivery Partner',
    DELIVERY_ACCEPTED: 'Delivery Accepted',
    PICKED_UP: 'Picked Up',
    OUT_FOR_DELIVERY: 'Out for Delivery',
    DELIVERED: 'Delivery Completed',
    CUSTOMER_REJECTED: 'Customer Rejected',
    ADMIN_REJECTED: 'Admin Rejected',
    PHARMACY_UNAVAILABLE: 'Pharmacy Unavailable',
    PAYMENT_FAILED: 'Payment Failed',
    CANCELLED: 'Cancelled',
    REFUND_PENDING: 'Refund Pending',
    REFUNDED: 'Refunded',
    NEW: 'New Request',
    ASSIGNED: 'Assigned',
    REVIEWING: 'Reviewing',
    ESTIMATED: 'Estimated',
    APPROVED: 'Approved',
    READY: 'Ready for Delivery',
    IN_DELIVERY: 'In Delivery',
    FAILED_DELIVERY: 'Delivery Failed',
    UNAVAILABLE: 'Unavailable',
  };
  return labels[status] || status.replaceAll('_', ' ');
}
