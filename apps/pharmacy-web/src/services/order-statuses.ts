export const orderStatuses = [
  'ASSIGNED',
  'REVIEWING',
  'NEEDS_DETAILS',
  'ESTIMATED',
  'APPROVED',
  'PREPARING',
  'READY',
  'IN_DELIVERY',
  'DELIVERED',
  'UNAVAILABLE',
  'CANCELLED',
  'FAILED_DELIVERY',
] as const;

export const REQUIRED_WORKFLOW_STATUSES = [
  'Prescription Uploaded',
  'Awaiting Pharmacy Review',
  'Pharmacy Reviewing',
  'Verification Required',
  'Estimate Ready',
  'Awaiting Customer Confirmation',
  'Confirmed',
  'Payment Pending',
  'Paid',
  'Rejected',
  'Expired',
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

  if (normVerification === 'REJECTED' || normStatus === 'UNAVAILABLE') {
    return 'Rejected';
  }
  if (normVerification === 'VERIFICATION_REQUIRED' || normStatus === 'NEEDS_DETAILS') {
    return 'Verification Required';
  }

  switch (normStatus) {
    case 'NEW':
      return 'Prescription Uploaded';
    case 'ASSIGNED':
      return 'Awaiting Pharmacy Review';
    case 'REVIEWING':
      return 'Pharmacy Reviewing';
    case 'NEEDS_DETAILS':
      return 'Verification Required';
    case 'ESTIMATED':
      return 'Estimate Ready';
    case 'APPROVED':
      return normPayment === 'PAID' ? 'Paid' : 'Payment Pending';
    case 'PREPARING':
    case 'READY':
      return normPayment === 'PAID' ? 'Paid' : 'Confirmed';
    case 'IN_DELIVERY':
      return 'Out for Delivery';
    case 'DELIVERED':
      return 'Delivered';
    case 'CANCELLED':
      if (normNote.includes('expired')) return 'Expired';
      if (normNote.includes('estimate') || normNote.includes('declined')) {
        return 'Estimate Rejected';
      }
      return 'Cancelled';
    default:
      return status.replaceAll('_', ' ');
  }
}
