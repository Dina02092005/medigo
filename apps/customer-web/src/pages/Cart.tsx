import React from 'react';
import type { CartItem, Pharmacy, Address, Medicine, NavItem } from '../types';
import {
  ShoppingBag,
  Building2,
  MapPin,
  FileText,
  FileUp,
  ArrowRight,
  RotateCcw,
  ShieldCheck,
  Check,
  Pill,
} from '../components/Icons';

export interface CartProps {
  medicineCart: CartItem[];
  selectedPharmacy: Pharmacy;
  selectedAddress: Address | null;
  prescriptionFile: File | null;
  onUpdateCartQuantity: (medicine: Medicine, delta: number) => void;
  onClearCart: () => void;
  onNavigate: (nav: NavItem, param?: string) => void;
  onOpenAddressManager: () => void;
}

export const Cart: React.FC<CartProps> = ({
  medicineCart,
  selectedPharmacy,
  selectedAddress,
  prescriptionFile,
  onUpdateCartQuantity,
  onClearCart,
  onNavigate,
  onOpenAddressManager,
}) => {
  const totalItemsCount = medicineCart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div style={{ width: '100%', margin: 0 }}>
      {/* Page Header */}
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Medicine Cart</h1>
          <p className="page-subheading">
            Review your selected medicines, fulfilling pharmacy, and delivery destination before checkout.
          </p>
        </div>
        {medicineCart.length > 0 && (
          <span style={{ fontSize: 13, background: '#ecfdf5', color: '#047857', padding: '6px 14px', borderRadius: 20, fontWeight: 700 }}>
            {totalItemsCount} {totalItemsCount === 1 ? 'Item' : 'Items'} in Cart
          </span>
        )}
      </div>

      {medicineCart.length === 0 ? (
        /* Empty Cart State */
        <div style={{ textAlign: 'center', padding: '64px 20px', background: '#FFFFFF', borderRadius: 16, border: '1px solid #D9E2DC', boxShadow: '0 1px 4px rgba(0,0,0,0.03)' }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#EBF5EE', color: '#146C43', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <ShoppingBag size={32} />
          </div>
          <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 700, color: '#132E22' }}>
            Your Cart is Empty
          </h2>
          <p style={{ margin: '0 auto 24px', maxWidth: 440, fontSize: 14, color: '#64748B', lineHeight: 1.5 }}>
            You haven't added any medicines yet. Choose medicines from our verified neighborhood pharmacy catalog or upload your prescription slip.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-primary"
              style={{ width: 'auto', padding: '10px 24px', display: 'inline-flex', alignItems: 'center', gap: 8 }}
              onClick={() => onNavigate('medicines')}
            >
              <Pill size={16} />
              <span>Browse Medicines</span>
            </button>
            <button
              type="button"
              className="btn-outline"
              style={{ width: 'auto', padding: '10px 22px', display: 'inline-flex', alignItems: 'center', gap: 8 }}
              onClick={() => onNavigate('upload-rx')}
            >
              <FileUp size={16} />
              <span>Upload Prescription</span>
            </button>
          </div>
        </div>
      ) : (
        /* Populated Cart Content */
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 360px', gap: 24, alignItems: 'start' }}>
          {/* Left Column: Cart items table & attached prescription */}
          <div>
            {/* 1. Cart Items Table */}
            <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                  Selected Medications ({medicineCart.length})
                </h3>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'var(--color-danger)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
                  onClick={onClearCart}
                >
                  Clear All
                </button>
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--color-border)', color: 'var(--color-text-muted)' }}>
                    <th style={{ padding: '8px 0' }}>Medicine &amp; Details</th>
                    <th style={{ padding: '8px 0', textAlign: 'center' }}>Pack Size</th>
                    <th style={{ padding: '8px 0', textAlign: 'center' }}>Quantity</th>
                    <th style={{ padding: '8px 0', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {medicineCart.map((item) => (
                    <tr key={item.medicine.id} style={{ borderBottom: '1px solid #f5f8f5' }}>
                      <td style={{ padding: '12px 0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                          <strong style={{ fontSize: 14, color: 'var(--color-text-primary)' }}>{item.medicine.name}</strong>
                          {item.medicine.requiresPrescription && (
                            <span style={{ fontSize: 10, background: '#fee2e2', color: '#991b1b', padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>
                              Rx Required
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                          Strength: {item.medicine.strength || 'Standard'} · {item.medicine.dosageForm}
                        </div>
                        {item.medicine.genericName && (
                          <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                            Generic: {item.medicine.genericName}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '12px 0', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                        {item.medicine.packSize || 'Standard'}
                      </td>
                      <td style={{ padding: '12px 0', textAlign: 'center' }}>
                        <div className="qty-stepper" style={{ margin: '0 auto' }}>
                          <button
                            type="button"
                            className="qty-stepper-btn"
                            onClick={() => onUpdateCartQuantity(item.medicine, -1)}
                            aria-label="Decrease quantity"
                          >
                            –
                          </button>
                          <span className="qty-stepper-count">{item.quantity}</span>
                          <button
                            type="button"
                            className="qty-stepper-btn"
                            onClick={() => onUpdateCartQuantity(item.medicine, 1)}
                            aria-label="Increase quantity"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td style={{ padding: '12px 0', textAlign: 'right' }}>
                        <button
                          type="button"
                          style={{ background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer', fontSize: 12.5, fontWeight: 600 }}
                          onClick={() => onUpdateCartQuantity(item.medicine, -item.quantity)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #f5f8f5', display: 'flex', justifyContent: 'flex-start' }}>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ padding: '7px 16px', fontSize: 12.5, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  onClick={() => onNavigate('medicines')}
                >
                  <Pill size={14} />
                  <span>+ Add More Medicines</span>
                </button>
              </div>
            </div>

            {/* 2. Prescription Slip Section */}
            {prescriptionFile ? (
              <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18, marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5 }}>ATTACHED PRESCRIPTION</span>
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
                    onClick={() => onNavigate('upload-rx')}
                  >
                    Replace File
                  </button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 42, height: 42, borderRadius: 10, backgroundColor: 'var(--color-primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)' }}>
                    <FileText size={22} />
                  </div>
                  <div>
                    <strong style={{ fontSize: 14 }}>{prescriptionFile.name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                      {(prescriptionFile.size / 1024).toFixed(1)} KB · Pharmacist verification attached
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ backgroundColor: '#f0fdf4', border: '1px dashed #86efac', borderRadius: 14, padding: 18, marginBottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#166534', flexShrink: 0 }}>
                    <FileUp size={20} />
                  </div>
                  <div>
                    <strong style={{ fontSize: 13.5, color: '#166534' }}>Have a doctor's prescription slip?</strong>
                    <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#4b6357' }}>
                      Attaching your Rx helps the pharmacist fulfill restricted and Rx-required medications.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ padding: '8px 16px', fontSize: 12.5, whiteSpace: 'nowrap', borderColor: '#166534', color: '#166534' }}
                  onClick={() => onNavigate('upload-rx')}
                >
                  Upload Rx
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Pharmacy, Delivery Address, and Checkout Actions */}
          <div>
            {/* Fulfillment Pharmacy Card */}
            <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18, marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5 }}>FULFILLMENT STORE</span>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  onClick={() => onNavigate('pharmacies')}
                >
                  <RotateCcw size={12} />
                  <span>Change</span>
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: 'var(--color-primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)', flexShrink: 0 }}>
                  <Building2 size={20} />
                </div>
                <div>
                  <strong style={{ fontSize: 14, color: 'var(--color-text-primary)' }}>{selectedPharmacy.name}</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>{selectedPharmacy.area}, Chennai</div>
                  <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', marginTop: 2 }}>
                    Verified Licensed Partner · Hours: {selectedPharmacy.operatingHours || '8:00 AM – 11:00 PM'}
                  </div>
                </div>
              </div>
            </div>

            {/* Delivery Destination Card */}
            <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18, marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5 }}>DELIVERING TO</span>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  onClick={onOpenAddressManager}
                >
                  <RotateCcw size={12} />
                  <span>Change</span>
                </button>
              </div>
              {selectedAddress ? (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <MapPin size={18} color="var(--color-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong style={{ fontSize: 13.5 }}>{selectedAddress.label}</strong>
                    {selectedAddress.receiverName ? <span style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}> · {selectedAddress.receiverName}</span> : null}
                    <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                      {selectedAddress.line1}, {selectedAddress.area}, {selectedAddress.city} {selectedAddress.postalCode}
                    </div>
                  </div>
                </div>
              ) : (
                <button type="button" className="btn-outline" style={{ width: '100%', fontSize: 12.5 }} onClick={onOpenAddressManager}>
                  + Set Delivery Address
                </button>
              )}
            </div>

            {/* Summary & Checkout Action */}
            <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20 }}>
              <h4 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                Order Quote Process
              </h4>
              <p style={{ margin: '0 0 16px', fontSize: 12.5, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                Submitting your cart creates a verified quote request. The pharmacist at <strong>{selectedPharmacy.name}</strong> checks inventory, verifies formulations, and issues an itemized price estimate. You only pay after you review and accept the estimate.
              </p>

              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%', padding: '12px 20px', fontSize: 14, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 10 }}
                onClick={() => onNavigate('checkout')}
              >
                <span>Proceed to Checkout</span>
                <ArrowRight size={16} />
              </button>

              <button
                type="button"
                className="btn-outline"
                style={{ width: '100%', padding: '10px 16px', fontSize: 13 }}
                onClick={() => onNavigate('medicines')}
              >
                Continue Browsing Medicines
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Cart;
