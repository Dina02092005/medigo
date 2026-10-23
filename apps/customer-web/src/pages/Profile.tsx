import React from 'react';

export interface ProfileProps {
  name: string;
  phone: string;
  email: string;
  onChangeName: (val: string) => void;
  onChangePhone: (val: string) => void;
  onSaveProfile: () => void;
  onLogout: () => void;
}

export const Profile: React.FC<ProfileProps> = ({
  name,
  phone,
  email,
  onChangeName,
  onChangePhone,
  onSaveProfile,
  onLogout,
}) => {
  return (
    <div style={{ maxWidth: 680, margin: '0 auto' }}>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Customer Profile & Settings</h1>
          <p className="page-subheading">
            Manage your personal information, contact credentials, and account security.
          </p>
        </div>
      </div>

      <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 24, marginBottom: 20 }}>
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
            <input className="form-input" value={name} onChange={(e) => onChangeName(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Registered Phone</label>
            <input className="form-input" value={phone} onChange={(e) => onChangePhone(e.target.value)} />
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
          onClick={onSaveProfile}
        >
          Save Profile Changes
        </button>
      </div>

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

