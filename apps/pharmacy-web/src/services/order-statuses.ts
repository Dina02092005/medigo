export const orderStatuses = [
  'PHARMACY_ASSIGNED',
  'AWAITING_PHARMACY_QUOTATION',
  'QUOTATION_RECEIVED',
  'ADMIN_APPROVED_QUOTATION',
  'AWAITING_CUSTOMER_APPROVAL',
  'CUSTOMER_APPROVED',
  'PAYMENT_PENDING',
  'PAYMENT_SUCCESSFUL',
  'PREPARING',
  'READY_FOR_PICKUP',
  'WAITING_FOR_DELIVERY_PARTNER',
  'DELIVERY_ACCEPTED',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'PHARMACY_UNAVAILABLE',
  'ASSIGNED',
  'REVIEWING',
  'NEEDS_DETAILS',
  'ESTIMATED',
  'APPROVED',
  'READY',
  'IN_DELIVERY',
  'UNAVAILABLE',
  'CANCELLED',
  'FAILED_DELIVERY',
] as const;

export const REQUIRED_WORKFLOW_STATUSES = [
  'PRESCRIPTION_SUBMITTED',
  'ADMIN_REVIEW',
  'PHARMACY_ASSIGNED',
  'AWAITING_PHARMACY_QUOTATION',
  'QUOTATION_RECEIVED',
  'ADMIN_APPROVED_QUOTATION',
  'AWAITING_CUSTOMER_APPROVAL',
  'CUSTOMER_APPROVED',
  'PAYMENT_PENDING',
  'PAYMENT_SUCCESSFUL',
  'PREPARING',
  'READY_FOR_PICKUP',
  'WAITING_FOR_DELIVERY_PARTNER',
  'DELIVERY_ACCEPTED',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
] as const;

export function formatOrderStatus(
  status: string,
  paymentStatus?: string | null,
  note?: string | null,
  verificationStatus?: string | null
): string {
  const normStatus = (status || '').toUpperCase().trim();
  const normPayment = (paymentStatus || '').toUpperCase().trim();
  const normNote = (note || '').toLowerCase();
  const normVerification = (verificationStatus || '').toUpperCase().trim();

  if (normVerification === 'REJECTED' || normStatus === 'UNAVAILABLE' || normStatus === 'PHARMACY_UNAVAILABLE') {
    return 'Pharmacy Unavailable';
  }
  if (normVerification === 'VERIFICATION_REQUIRED' || normStatus === 'NEEDS_DETAILS') {
    return 'Verification Required';
  }

  const map: Record<string, string> = {
    PRESCRIPTION_SUBMITTED: 'Prescription Submitted',
    ADMIN_REVIEW: 'Admin Review',
    PHARMACY_ASSIGNED: 'Prescription Assigned',
    AWAITING_PHARMACY_QUOTATION: 'Quotation Required',
    QUOTATION_RECEIVED: 'Quotation Submitted (In Admin Review)',
    ADMIN_APPROVED_QUOTATION: 'Approved by Admin',
    AWAITING_CUSTOMER_APPROVAL: 'Awaiting Customer Approval',
    CUSTOMER_APPROVED: 'Customer Approved (Awaiting Payment)',
    PAYMENT_PENDING: 'Payment Pending',
    PAYMENT_SUCCESSFUL: 'Paid - Ready for Prep',
    PREPARING: 'Preparing Medicines',
    READY_FOR_PICKUP: 'Ready for Pickup',
    WAITING_FOR_DELIVERY_PARTNER: 'Waiting for Delivery Partner',
    DELIVERY_ACCEPTED: 'Delivery Partner Assigned',
    PICKED_UP: 'Package Picked Up',
    OUT_FOR_DELIVERY: 'Out for Delivery',
    DELIVERED: 'Delivery Completed',
    CUSTOMER_REJECTED: 'Customer Declined Quotation',
    ADMIN_REJECTED: 'Admin Rejected',
    PAYMENT_FAILED: 'Payment Failed',
    CANCELLED: 'Cancelled',
    NEW: 'Prescription Uploaded',
    ASSIGNED: 'Assigned to Pharmacy',
    REVIEWING: 'Pharmacy Reviewing',
    ESTIMATED: 'Estimate Ready',
    APPROVED: normPayment === 'PAID' ? 'Paid' : 'Payment Pending',
    READY: 'Ready for Pickup',
    IN_DELIVERY: 'Out for Delivery',
  };

  if (map[normStatus]) return map[normStatus];
  if (normStatus === 'CANCELLED') {
    if (normNote.includes('expired')) return 'Expired';
    if (normNote.includes('estimate') || normNote.includes('declined')) return 'Estimate Rejected';
    return 'Cancelled';
  }
  return status.replaceAll('_', ' ');
}
