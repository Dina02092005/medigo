import React from 'react';
import type { CartItem, Pharmacy, Address, Order, NavItem } from '../types';
import {
  Building2,
  MapPin,
  FileText,
  CreditCard,
  Truck,
  RotateCcw,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Package,
} from '../components/Icons';

export interface CheckoutProps {
  medicineCart: CartItem[];
  selectedPharmacy: Pharmacy;
  selectedAddress: Address | null;
  prescriptionFile: File | null;
  activeEstimateOrder: Order | null;
  paymentMethod: 'COD' | 'ONLINE';
  checkoutNotes: string;
  busy: boolean;
  onSetPaymentMethod: (method: 'COD' | 'ONLINE') => void;
  onSetCheckoutNotes: (notes: string) => void;
  onSubmitCartOrder: (e?: React.FormEvent | React.MouseEvent) => void;
  onConfirmEstimateCheckout: (e?: React.FormEvent | React.MouseEvent) => void;
  onNavigate: (nav: NavItem, param?: string) => void;
  onOpenAddressManager: () => void;
}

export const Checkout: React.FC<CheckoutProps> = ({
  medicineCart,
  selectedPharmacy,
  selectedAddress,
  prescriptionFile,
  activeEstimateOrder,
  paymentMethod,
  checkoutNotes,
  busy,
  onSetPaymentMethod,
  onSetCheckoutNotes,
  onSubmitCartOrder,
  onConfirmEstimateCheckout,
  onNavigate,
  onOpenAddressManager,
}) => {
  // Check whether an approved estimate is ready for payment
  const isRejected =
    activeEstimateOrder?.prescriptionVerificationStatus === 'REJECTED' ||
    ['UNAVAILABLE', 'PHARMACY_UNAVAILABLE', 'ADMIN_REJECTED', 'CUSTOMER_REJECTED'].includes(activeEstimateOrder?.status || '');

  const hasApprovedEstimate =
    activeEstimateOrder != null &&
    (
      activeEstimateOrder.status === 'APPROVED' ||
      activeEstimateOrder.status === 'CUSTOMER_APPROVED' ||
      activeEstimateOrder.status === 'ESTIMATED' ||
      activeEstimateOrder.status === 'ADMIN_APPROVED_QUOTATION' ||
      activeEstimateOrder.status === 'AWAITING_CUSTOMER_APPROVAL' ||
      activeEstimateOrder.status === 'AWAITING_PAYMENT' ||
      activeEstimateOrder.status === 'PAYMENT_PENDING' ||
      activeEstimateOrder.status === 'PAYMENT_FAILED' ||
      Boolean(activeEstimateOrder.estimates && activeEstimateOrder.estimates.length > 0)
    );

  const isVerificationRequired =
    !hasApprovedEstimate &&
    (activeEstimateOrder?.prescriptionVerificationStatus === 'VERIFICATION_REQUIRED' ||
     activeEstimateOrder?.status === 'NEEDS_DETAILS');

  // REJECTED PRESCRIPTION PAYMENT GUARD
  if (isRejected) {
    return (
      <div style={{ width: '100%', margin: 0 }}>
        <div className="page-header-row">
          <div>
            <h1 className="page-heading">Payment Blocked</h1>
            <p className="page-subheading">Prescription rejected by licensed pharmacy staff.</p>
          </div>
        </div>
        <div style={{ textAlign: 'center', padding: '60px 24px', background: 'var(--color-card)', borderRadius: 16, border: '1px solid #fecaca', maxWidth: 680, margin: '20px auto' }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fee2e2', color: '#b91c1c', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 18px', fontSize: 28 }}>
            ✕
          </div>
          <h2 style={{ margin: '0 0 10px', fontSize: 20, fontWeight: 700, color: '#991b1b' }}>
            Prescription Rejected — Payment Disabled
          </h2>
          <p style={{ margin: '0 auto 20px', fontSize: 14, color: '#475569', lineHeight: 1.6, maxWidth: 520 }}>
            The pharmacy reviewed your document and determined it cannot be accepted as a valid medical prescription. Ordinary handwritten notes, shopping lists, or expired prescriptions cannot proceed to payment.
          </p>
          {activeEstimateOrder?.rejectionReason && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '12px 16px', maxWidth: 480, margin: '0 auto 24px', textAlign: 'left' }}>
              <strong style={{ fontSize: 12, color: '#991b1b', textTransform: 'uppercase' }}>Pharmacist Rejection Reason:</strong>
              <div style={{ fontSize: 13, color: '#b91c1c', marginTop: 3 }}>{activeEstimateOrder.rejectionReason}</div>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 14 }}>
            <button type="button" className="btn-primary" onClick={() => onNavigate('upload-rx')}>
              Upload Valid Prescription
            </button>
            <button type="button" className="btn-outline" onClick={() => onNavigate('requests')}>
              View Requests
            </button>
          </div>
        </div>
      </div>
    );
  }

  // UNVERIFIED PRESCRIPTION PAYMENT GUARD
  if (isVerificationRequired) {
    return (
      <div style={{ width: '100%', margin: 0 }}>
        <div className="page-header-row">
          <div>
            <h1 className="page-heading">Verification Required</h1>
            <p className="page-subheading">Prescription must be verified by pharmacy staff before payment.</p>
          </div>
        </div>
        <div style={{ textAlign: 'center', padding: '60px 24px', background: 'var(--color-card)', borderRadius: 16, border: '1px solid #fde68a', maxWidth: 680, margin: '20px auto' }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fef3c7', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 18px', fontSize: 28 }}>
            ⚠️
          </div>
          <h2 style={{ margin: '0 0 10px', fontSize: 20, fontWeight: 700, color: '#92400e' }}>
            Pharmacist Verification Required — Payment Locked
          </h2>
          <p style={{ margin: '0 auto 20px', fontSize: 14, color: '#475569', lineHeight: 1.6, maxWidth: 520 }}>
            Your prescription is marked as "Verification Required". Payment cannot proceed until authorized pharmacy personnel establish the validity of the document and issue an approved estimate.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 14 }}>
            <button type="button" className="btn-primary" onClick={() => onNavigate('requests')}>
              Check Request Status
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isApprovedEstimate =
    hasApprovedEstimate &&
    !isRejected &&
    !isVerificationRequired;


  // CASE 1: No approved estimate ready for payment
  if (!isApprovedEstimate) {
    return (
      <div style={{ width: '100%', margin: 0 }}>
        <div className="page-header-row">
          <div>
            <h1 className="page-heading">Checkout &amp; Payment</h1>
            <p className="page-subheading">Payment is unlocked only after reviewing and accepting a pharmacy quotation.</p>
          </div>
        </div>

        <div style={{ textAlign: 'center', padding: '60px 24px', background: 'var(--color-card)', borderRadius: 16, border: '1px solid var(--color-border)', maxWidth: 680, margin: '20px auto' }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#FEF3C7', color: '#B45309', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 18px' }}>
            <ShieldCheck size={32} />
          </div>
          <h2 style={{ margin: '0 0 10px', fontSize: 20, fontWeight: 700, color: '#132E22' }}>
            {medicineCart.length > 0 ? 'Send Request to Pharmacy First' : 'No Approved Estimate for Payment'}
          </h2>
          <p style={{ margin: '0 auto 22px', fontSize: 14, color: '#4B6357', lineHeight: 1.6 }}>
            {medicineCart.length > 0
              ? 'You do not pay upfront for medicines. Please open your Cart and click "Send Request to Pharmacy". The pharmacy will review stock, confirm quantities, and send you an itemized quotation. Once you accept the estimate, you can complete payment here.'
              : 'Payment is only available after a pharmacy reviews your medicine request and you accept their itemized price quotation.'}
          </p>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
            {medicineCart.length > 0 && (
              <button
                type="button"
                className="btn-primary"
                style={{ width: 'auto', padding: '11px 24px' }}
                onClick={() => onNavigate('cart')}
              >
                Go to Cart to Send Request
              </button>
            )}
            <button
              type="button"
              className={medicineCart.length > 0 ? 'btn-outline' : 'btn-primary'}
              style={{ width: 'auto', padding: '11px 24px' }}
              onClick={() => onNavigate('requests')}
            >
              View My Requests
            </button>
            <button
              type="button"
              className="btn-outline"
              style={{ width: 'auto', padding: '11px 24px' }}
              onClick={() => onNavigate('pharmacies')}
            >
              Partner Shops
            </button>
          </div>
        </div>
      </div>
    );
  }

  // CASE 2: Approved Estimate Checkout (Customer accepted estimate -> Proceeds to Payment)
  const order = activeEstimateOrder;
  const currentEstimate = order.estimates?.[0];
  const pharmacyName = order.pharmacyAssignments?.[0]?.pharmacy?.name || selectedPharmacy.name;

  // Separate delivery charges line item from medicine items
  const deliveryItem = currentEstimate?.items?.find((i) =>
    i.description.toLowerCase().includes('delivery')
  );
  const medicineItems = currentEstimate?.items?.filter(
    (i) => !i.description.toLowerCase().includes('delivery')
  ) || order.items || [];

  const deliveryFee = deliveryItem
    ? Number(deliveryItem.unitPrice) || 0
    : (order.deliveryCharge !== undefined && order.deliveryCharge !== null ? Number(order.deliveryCharge) : 0);
  const platformMargin = order.platformMargin ? Number(order.platformMargin) : 0;
  const medicinesSubtotal = medicineItems.reduce(
    (sum, item) => sum + (Number(item.lineTotal) || Number(item.unitPrice) * item.quantity || 0),
    0
  ) || Number(order.retailPrice) || Number(order.partnerPrice) || 0;

  const checkoutTotal = order.finalTotal
    ? String(Number(order.finalTotal).toFixed(2))
    : order.customerPayable
    ? String(Number(order.customerPayable).toFixed(2))
    : currentEstimate?.customerTotal
    ? String(Number(currentEstimate.customerTotal).toFixed(2))
    : currentEstimate?.total
    ? String(Number(currentEstimate.total).toFixed(2))
    : (medicinesSubtotal + deliveryFee + platformMargin).toFixed(2);

  return (
    <div style={{ width: '100%', margin: 0 }}>
      <div style={{ marginBottom: 12, fontSize: 13, color: 'var(--color-text-muted)' }}>
        <span style={{ cursor: 'pointer', color: 'var(--color-primary)' }} onClick={() => onNavigate('requests')}>My Requests</span> / <span>{order.publicId}</span> / <strong>Payment</strong>
      </div>

      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Payment Confirmation · {order.publicId}</h1>
          <p className="page-subheading">
            Estimate accepted from <strong>{pharmacyName}</strong>. Choose your payment method to confirm order preparation.
          </p>
        </div>
        <span
          className="status-badge"
          style={{
            fontSize: 12.5,
            padding: '6px 14px',
            backgroundColor: '#e0e7ff',
            color: '#3730a3',
            fontWeight: 700,
          }}
        >
          Estimate Accepted · Awaiting Payment
        </span>
      </div>

      <form onSubmit={onConfirmEstimateCheckout}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 380px', gap: 24, alignItems: 'start' }}>
          <div>
            {/* Delivery Destination */}
            <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5 }}>
                  DELIVERY DESTINATION
                </span>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
                  onClick={onOpenAddressManager}
                >
                  Change Address
                </button>
              </div>
              <strong style={{ fontSize: 15 }}>
                {selectedAddress?.label || 'Delivery Address'}
                {selectedAddress?.receiverName ? ` · ${selectedAddress.receiverName}` : ''}
              </strong>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                {selectedAddress?.line1 || '12, Gandhi Street'}, {selectedAddress?.area || 'Adyar'}, {selectedAddress?.city || 'Chennai'} {selectedAddress?.postalCode || ''}
              </div>
              {selectedAddress?.receiverPhone && (
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
                  Phone: {selectedAddress.receiverPhone}
                </div>
              )}
            </div>

            {/* Fulfilling Pharmacy */}
            <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 18 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5, display: 'block', marginBottom: 8 }}>
                DISPENSING PHARMACY
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: 'var(--color-primary-light)', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Building2 size={20} />
                </div>
                <div>
                  <strong style={{ fontSize: 14.5 }}>{pharmacyName}</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                    Licensed Pharmacist Quote Verified · Order ID: {order.publicId}
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Method Selection */}
            <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 18 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 700 }}>Select Payment Method</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label
                  style={{
                    border: paymentMethod === 'ONLINE' ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                    borderRadius: 12,
                    padding: '14px 16px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    backgroundColor: paymentMethod === 'ONLINE' ? 'var(--color-primary-light)' : '#ffffff',
                  }}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'ONLINE'}
                    onChange={() => onSetPaymentMethod('ONLINE')}
                  />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: paymentMethod === 'ONLINE' ? 'var(--color-primary-dark)' : 'inherit' }}>
                      UPI / Online Payment
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>Pay ₹{checkoutTotal} securely now</div>
                  </div>
                </label>

                <label
                  style={{
                    border: paymentMethod === 'COD' ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                    borderRadius: 12,
                    padding: '14px 16px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    backgroundColor: paymentMethod === 'COD' ? 'var(--color-primary-light)' : '#ffffff',
                  }}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'COD'}
                    onChange={() => onSetPaymentMethod('COD')}
                  />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: paymentMethod === 'COD' ? 'var(--color-primary-dark)' : 'inherit' }}>
                      Cash on Delivery (COD)
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>Pay ₹{checkoutTotal} when delivered</div>
                  </div>
                </label>
              </div>
            </div>

            {/* Delivery Note for Delivery Partner */}
            <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20 }}>
              <label className="form-label" style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 8, display: 'block' }}>
                Delivery Note for Partner (Optional)
              </label>
              <textarea
                className="form-input"
                rows={2}
                placeholder="e.g. Ring doorbell, leave with security, call on arrival..."
                value={checkoutNotes}
                onChange={(e) => onSetCheckoutNotes(e.target.value)}
              />
            </div>
          </div>

          {/* Right Column: Itemized Estimate Summary */}
          <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 22 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 700 }}>Approved Estimate Breakdown</h3>

            {medicineItems.length > 0 ? (
              <div style={{ maxHeight: 220, overflowY: 'auto', marginBottom: 14, paddingRight: 4 }}>
                {medicineItems.map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f5f8f5', fontSize: 13 }}>
                    <div style={{ flex: 1, paddingRight: 10 }}>
                      <strong style={{ color: 'var(--color-text-primary)' }}>{item.description}</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                        Qty: {item.quantity} × ₹{item.unitPrice}
                      </div>
                    </div>
                    <div style={{ fontWeight: 700, color: 'var(--color-primary)', whiteSpace: 'nowrap' }}>
                      ₹{item.lineTotal || (Number(item.unitPrice) * item.quantity).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 14 }}>
                Custom prescription medications verified by pharmacist.
              </div>
            )}

            <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 12, marginTop: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 8 }}>
                <span>Medicines Subtotal:</span>
                <span>₹{medicinesSubtotal > 0 ? medicinesSubtotal.toFixed(2) : checkoutTotal}</span>
              </div>
              {platformMargin > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 8 }}>
                  <span>Platform Fee &amp; Healthcare Handling:</span>
                  <span style={{ fontWeight: 600 }}>₹{platformMargin.toFixed(2)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 8 }}>
                <span>Delivery Charges:</span>
                <span style={{ color: deliveryFee > 0 ? 'var(--color-text-primary)' : 'var(--color-primary)', fontWeight: 600 }}>
                  {deliveryFee > 0 ? `₹${deliveryFee.toFixed(2)}` : 'FREE (Express Neighborhood Delivery)'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 14 }}>
                <span>GST &amp; Safety Seal:</span>
                <span style={{ color: 'var(--color-text-muted)' }}>Included</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, fontWeight: 700, borderTop: '2px solid var(--color-border)', paddingTop: 12, marginBottom: 18 }}>
                <span>Total Payable:</span>
                <span style={{ color: 'var(--color-primary)' }}>₹{checkoutTotal}</span>
              </div>
            </div>

            <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #86efac', borderRadius: 10, padding: 12, marginBottom: 18, fontSize: 12, color: '#166534', display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={18} style={{ flexShrink: 0 }} />
              <span>Pharmacy estimate approved. Payment initiates live medicine packaging and delivery partner dispatch.</span>
            </div>

            <button
              type="submit"
              className="btn-primary"
              style={{ width: '100%', padding: '12px 20px', fontSize: 14.5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              disabled={busy}
            >
              <span>{busy ? 'Confirming Payment…' : paymentMethod === 'ONLINE' ? `Pay ₹${checkoutTotal} & Confirm Order` : `Confirm COD Order (₹${checkoutTotal})`}</span>
              <ArrowRight size={16} />
            </button>

            <button
              type="button"
              className="btn-outline"
              style={{ width: '100%', marginTop: 10, padding: '9px 16px', fontSize: 13 }}
              onClick={() => onNavigate('requests')}
            >
              Back to Requests
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Checkout;
