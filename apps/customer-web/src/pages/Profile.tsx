import React from 'react';
import type { Address } from '../types';
import {
  MapPin,
  Phone,
  Check,
  Plus,
  Trash2,
} from '../components/Icons';

export interface ProfileProps {
  name: string;
  phone: string;
  email: string;
  savedAddresses?: Address[];
  selectedAddress?: Address | null;
  busy?: boolean;
  onChangeName: (val: string) => void;
  onChangePhone: (val: string) => void;
  onSaveProfile: () => void;
  onLogout: () => void;
  onOpenAddAddressModal: () => void;
  onSelectAddress?: (address: Address) => void;
  onSetDefaultAddress?: (address: Address) => void;
  onDeleteAddress?: (addressId: string) => void;
}

export const Profile: React.FC<ProfileProps> = ({
  name,
  phone,
  email,
  savedAddresses = [],
  selectedAddress = null,
  busy = false,
  onChangeName,
  onChangePhone,
  onSaveProfile,
  onLogout,
  onOpenAddAddressModal,
  onSelectAddress,
  onSetDefaultAddress,
  onDeleteAddress,
}) => {
  return (
    <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div className="page-header-row" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-heading">Customer Profile &amp; Settings</h1>
          <p className="page-subheading">
            Manage your personal information, delivery addresses, and account security.
          </p>
        </div>
      </div>

      {/* 1. PERSONAL INFORMATION & CONTACT CREDENTIALS */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              backgroundColor: 'var(--color-primary)',
              color: '#fff',
              fontSize: 26,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {name ? name.charAt(0).toUpperCase() : 'C'}
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{name || 'Customer'}</h3>
            <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>Verified Medigo Patient Account</div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 20 }}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              className="form-input"
              value={name}
              placeholder="e.g. Priya Raman"
              onChange={(e) => onChangeName(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Registered Phone</label>
            <input
              className="form-input"
              value={phone}
              placeholder="e.g. 9876543210"
              onChange={(e) => onChangePhone(e.target.value)}
            />
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: 20 }}>
          <label className="form-label">Email Address</label>
          <input className="form-input" disabled value={email} />
        </div>

        <button
          type="button"
          className="btn-primary"
          style={{ width: 'auto' }}
          disabled={busy}
          onClick={onSaveProfile}
        >
          {busy ? 'Saving Changes…' : 'Save Profile Changes'}
        </button>
      </div>

      {/* 2. DELIVERY ADDRESSES SECTION */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 }}>
          <div>
            <h3 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 600, color: 'var(--color-text)' }}>
              Saved Delivery Addresses
            </h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-muted)' }}>
              Manage destination locations for medicine order delivery and express pharmacy zone checking.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary"
            style={{ width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '8px 14px' }}
            onClick={onOpenAddAddressModal}
          >
            <Plus size={15} />
            <span>Add Delivery Address</span>
          </button>
        </div>

        {savedAddresses.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 16px', background: '#f9fbf9', borderRadius: 12, border: '1px dashed #D9E2DC' }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#EBF5EE', color: '#146C43', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
              <MapPin size={24} />
            </div>
            <strong style={{ display: 'block', margin: '0 0 6px', fontSize: 15, color: '#202824' }}>No Addresses Saved</strong>
            <p style={{ margin: '0 auto 16px', maxWidth: 400, fontSize: 13, color: '#66716B' }}>
              Add your home, office, or parents address to enable express doorstep delivery from verified local pharmacies.
            </p>
            <button
              type="button"
              className="btn-primary"
              style={{ width: 'auto', margin: '0 auto', fontSize: 13 }}
              onClick={onOpenAddAddressModal}
            >
              + Add Delivery Address
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 14 }}>
            {savedAddresses.map((addr) => {
              const isCurrent = selectedAddress?.id === addr.id;
              const recipientName = addr.receiverName || name || 'Customer';
              const recipientPhone = addr.receiverPhone || phone || 'Not provided';
              return (
                <div
                  key={addr.id}
                  style={{
                    backgroundColor: '#ffffff',
                    border: isCurrent ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                    borderRadius: 12,
                    padding: 16,
                    boxShadow: isCurrent ? '0 3px 12px rgba(20, 108, 67, 0.08)' : 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <strong style={{ fontSize: 15, color: 'var(--color-text)' }}>{addr.label || 'Address'}</strong>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        {addr.isDefault && (
                          <span style={{ fontSize: 11, background: 'var(--color-primary-light)', color: 'var(--color-primary)', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>
                            Default
                          </span>
                        )}
                        {isCurrent && (
                          <span style={{ fontSize: 11, background: '#E0F2FE', color: '#0369A1', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>
                            Active
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginBottom: 4, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                      <span>Recipient: <strong>{recipientName}</strong></span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Phone size={11} /> {recipientPhone}
                      </span>
                    </div>

                    <p style={{ margin: '0 0 10px', fontSize: 12.5, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
                      {addr.line1}, {addr.area}, {addr.city} {addr.postalCode || ''}
                    </p>
                  </div>

                  <div style={{ display: 'flex', gap: 6, marginTop: 8, paddingTop: 8, borderTop: '1px solid #f1f5f2', alignItems: 'center' }}>
                    {!isCurrent && onSelectAddress && (
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ flex: 1, padding: '5px 8px', fontSize: 12 }}
                        onClick={() => onSelectAddress(addr)}
                      >
                        Set as Active
                      </button>
                    )}
                    {isCurrent && (
                      <div
                        style={{
                          flex: 1,
                          textAlign: 'center',
                          padding: '5px 8px',
                          fontSize: 12,
                          fontWeight: 700,
                          color: 'var(--color-primary)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 4,
                        }}
                      >
                        <Check size={12} />
                        <span>Active</span>
                      </div>
                    )}

                    {!addr.isDefault && onSetDefaultAddress && (
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ padding: '5px 8px', fontSize: 12 }}
                        onClick={() => onSetDefaultAddress(addr)}
                      >
                        Make Default
                      </button>
                    )}

                    {onDeleteAddress && savedAddresses.length > 1 && (
                      <button
                        type="button"
                        title="Remove Address"
                        style={{
                          padding: '5px 8px',
                          border: '1px solid #fee2e2',
                          borderRadius: 6,
                          background: '#fff5f5',
                          color: 'var(--color-danger)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        onClick={() => onDeleteAddress(addr.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. ACCOUNT SECURITY / DANGER ZONE */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <strong style={{ fontSize: 14, color: 'var(--color-danger)' }}>Sign Out of Account</strong>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Sign out on this device.</div>
        </div>
        <button
          type="button"
          style={{
            padding: '8px 18px',
            borderRadius: 8,
            border: '1px solid var(--color-danger)',
            backgroundColor: 'var(--color-danger-light)',
            color: 'var(--color-danger)',
            fontWeight: 600,
            cursor: 'pointer',
          }}
          onClick={onLogout}
        >
          Sign Out
        </button>
      </div>
    </div>
  );
};

export default Profile;
