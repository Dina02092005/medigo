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
  const isCartCheckout = medicineCart.length > 0;
  const isEstimateCheckout = !isCartCheckout && activeEstimateOrder != null;

  // CASE 1: Empty Checkout State
  if (!isCartCheckout && !isEstimateCheckout) {
    return (
      <div style={{ width: '100%', margin: 0 }}>
        <div className="page-header-row">
          <div>
            <h1 className="page-heading">Checkout</h1>
            <p className="page-subheading">No pending order or items in cart ready for checkout.</p>
          </div>
        </div>

        <div style={{ textAlign: 'center', padding: '60px 20px', background: '#FFFFFF', borderRadius: 16, border: '1px solid #D9E2DC' }}>
          <div style={{ width: 60, height: 60, borderRadius: '50%', background: '#EBF5EE', color: '#146C43', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <Package size={30} />
          </div>
          <h2 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700, color: '#132E22' }}>
            No Active Order for Checkout
          </h2>
          <p style={{ margin: '0 auto 20px', maxWidth: 440, fontSize: 13.5, color: '#64748B', lineHeight: 1.5 }}>
            To place an order, choose medicines from our catalog, attach a prescription slip, or approve a pharmacy estimate.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
            <button type="button" className="btn-primary" style={{ width: 'auto' }} onClick={() => onNavigate('medicines')}>
              Browse Medicines
            </button>
            <button type="button" className="btn-outline" style={{ width: 'auto' }} onClick={() => onNavigate('requests')}>
              View My Requests
            </button>
          </div>
        </div>
      </div>
    );
  }

  // CASE 2: Cart Items Checkout (Workflow: Cart -> Checkout -> Order Placement)
  if (isCartCheckout) {
    const totalItemsCount = medicineCart.reduce((sum, item) => sum + item.quantity, 0);

    return (
      <div style={{ width: '100%', margin: 0 }}>
        <div className="page-header-row">
          <div>
            <h1 className="page-heading">Checkout &amp; Order Placement</h1>
            <p className="page-subheading">
              Confirm your delivery address, fulfiller pharmacy, and order notes to place your medicine request.
            </p>
          </div>
        </div>

        <form onSubmit={onSubmitCartOrder}>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 380px', gap: 24, alignItems: 'start' }}>
            {/* Left Column: Delivery destination, fulfillment pharmacy, notes */}
            <div>
              {/* Delivery Destination */}
              <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5 }}>DELIVERY DESTINATION</span>
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
                    onClick={onOpenAddressManager}
                  >
                    Change Address
                  </button>
                </div>
                {selectedAddress ? (
                  <div>
                    <strong style={{ fontSize: 15 }}>
                      {selectedAddress.label}
                      {selectedAddress.receiverName ? ` · ${selectedAddress.receiverName}` : ''}
                    </strong>
                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                      {selectedAddress.line1}, {selectedAddress.area}, {selectedAddress.city} {selectedAddress.postalCode}
                    </div>
                    {selectedAddress.receiverPhone && (
                      <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
                        Phone: {selectedAddress.receiverPhone}
                      </div>
                    )}
                  </div>
                ) : (
                  <button type="button" className="btn-outline" onClick={onOpenAddressManager}>
                    + Add Delivery Address
                  </button>
                )}
              </div>

              {/* Fulfilling Pharmacy */}
              <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5 }}>FULFILLING PHARMACY</span>
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
                    onClick={() => onNavigate('pharmacies')}
                  >
                    Change Pharmacy
                  </button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: 'var(--color-primary-light)', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Building2 size={20} />
                  </div>
                  <div>
                    <strong style={{ fontSize: 14.5 }}>{selectedPharmacy.name}</strong>
                    <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                      {selectedPharmacy.area}, Chennai · Verified State Licensed Retailer
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment Method Preference */}
              <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 18 }}>
                <h3 style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 600 }}>Payment Method Preference</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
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
                      <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>Pay when medicines arrive at your door</div>
                    </div>
                  </label>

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
                      <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>Pay online upon pharmacist quote</div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Special Instructions for Dispensing Pharmacist */}
              <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20 }}>
                <label className="form-label" style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 8, display: 'block' }}>
                  Special Dispensing &amp; Delivery Instructions (Optional)
                </label>
                <textarea
                  className="form-input"
                  rows={2}
                  placeholder="e.g. Please deliver by evening; substitute brand if original unavailable; ring bell..."
                  value={checkoutNotes}
                  onChange={(e) => onSetCheckoutNotes(e.target.value)}
                />
              </div>
            </div>

            {/* Right Column: Order Items Summary & Confirmation */}
            <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 22 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Order Items ({totalItemsCount})</h3>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
                  onClick={() => onNavigate('cart')}
                >
                  Edit Cart
                </button>
              </div>

              <div style={{ maxHeight: 260, overflowY: 'auto', marginBottom: 16, paddingRight: 4 }}>
                {medicineCart.map((item) => (
                  <div key={item.medicine.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f5f8f5', fontSize: 13 }}>
                    <div>
                      <strong style={{ color: 'var(--color-text-primary)' }}>{item.medicine.name}</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                        {item.medicine.strength || 'Standard'} · {item.medicine.dosageForm}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontWeight: 700, color: 'var(--color-primary)' }}>Qty: {item.quantity}</span>
                      <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{item.medicine.packSize || 'pack'}</div>
                    </div>
                  </div>
                ))}
              </div>

              {prescriptionFile && (
                <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 8, padding: '8px 12px', marginBottom: 16, fontSize: 12, color: '#166534', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <FileText size={15} />
                  <span>Prescription attached: <strong>{prescriptionFile.name}</strong></span>
                </div>
              )}

              <div style={{ backgroundColor: '#f9fbf9', borderRadius: 10, padding: 14, marginBottom: 18, fontSize: 12.5, color: '#4B6357', lineHeight: 1.5 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: '#146C43', marginBottom: 4 }}>
                  <ShieldCheck size={15} />
                  <span>Verified Pharmacy Fulfillment</span>
                </div>
                Your order is routed directly to licensed pharmacists at {selectedPharmacy.name} for prescription verification and instant dispatch.
              </div>

              <button
                type="submit"
                className="btn-primary"
                style={{ width: '100%', padding: '12px 20px', fontSize: 14.5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                disabled={busy}
              >
                <span>{busy ? 'Placing Order…' : 'Confirm & Place Medicine Request'}</span>
                <ArrowRight size={16} />
              </button>

              <button
                type="button"
                className="btn-outline"
                style={{ width: '100%', marginTop: 10, padding: '9px 16px', fontSize: 13 }}
                onClick={() => onNavigate('cart')}
              >
                Back to Cart
              </button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // CASE 3: Approved Estimate Checkout
  const order = activeEstimateOrder!;
  const checkoutTotal = order.estimates?.[0]?.total || '205.00';

  return (
    <div style={{ width: '100%', margin: 0 }}>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Checkout &amp; Payment Confirmation</h1>
          <p className="page-subheading">
            Review approved medications for request <strong>{order.publicId}</strong> and confirm payment method.
          </p>
        </div>
      </div>

      <form onSubmit={onConfirmEstimateCheckout}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 380px', gap: 24, alignItems: 'start' }}>
          <div>
            {/* Delivery Destination */}
            <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 18 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5, display: 'block', marginBottom: 8 }}>
                DELIVERY DESTINATION
              </span>
              <strong style={{ fontSize: 15 }}>
                {selectedAddress?.label || 'Home'}
                {selectedAddress?.receiverName ? ` · ${selectedAddress.receiverName}` : ''}
              </strong>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                {selectedAddress?.line1 || '12, Gandhi Street'}, {selectedAddress?.area || 'Adyar'}, Chennai
              </div>
            </div>

            {/* Payment Method */}
            <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 18 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 600 }}>Select Payment Method</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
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
                    <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>Pay ₹{checkoutTotal} at delivery</div>
                  </div>
                </label>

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
                    <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>Instant zero-touch digital payment</div>
                  </div>
                </label>
              </div>
            </div>

            {/* Dispensing Notes */}
            <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20 }}>
              <label className="form-label" style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 8, display: 'block' }}>
                Delivery Note for Partner
              </label>
              <textarea
                className="form-input"
                rows={2}
                placeholder="e.g. Ring bell, leave package at door..."
                value={checkoutNotes}
                onChange={(e) => onSetCheckoutNotes(e.target.value)}
              />
            </div>
          </div>

          {/* Right Column: Estimate Summary */}
          <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 22 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 700 }}>Estimate Breakdown</h3>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 8 }}>
              <span>Medicines Subtotal:</span>
              <span>₹{checkoutTotal}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 8 }}>
              <span>Express Delivery Fee:</span>
              <span style={{ color: 'var(--color-primary)', fontWeight: 600 }}>FREE</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 12 }}>
              <span>GST &amp; Safety Tamper Seal:</span>
              <span style={{ color: 'var(--color-text-muted)' }}>Included</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, fontWeight: 700, borderTop: '2px solid var(--color-border)', paddingTop: 12, marginBottom: 18 }}>
              <span>Total Payable:</span>
              <span style={{ color: 'var(--color-primary)' }}>₹{checkoutTotal}</span>
            </div>

            <button
              type="submit"
              className="btn-primary"
              style={{ width: '100%', padding: '12px 20px', fontSize: 14.5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              disabled={busy}
            >
              <span>{busy ? 'Confirming Order…' : `Confirm Order (₹${checkoutTotal})`}</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Checkout;
