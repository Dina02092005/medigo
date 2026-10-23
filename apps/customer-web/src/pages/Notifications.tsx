import React from 'react';
import type { CustomerNotification } from '../types';
import {
  Bell,
  Check,
} from '../components/Icons';

export interface NotificationsProps {
  notifications: CustomerNotification[];
  onMarkAllRead: () => void;
  onSelectNotification: (notif: CustomerNotification) => void;
}

export const Notifications: React.FC<NotificationsProps> = ({
  notifications,
  onMarkAllRead,
  onSelectNotification,
}) => {
  return (
    <div style={{ maxWidth: 780, margin: '0 auto' }}>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Notification Center</h1>
          <p className="page-subheading">
            Updates on your medicine quote requests, pharmacist reviews, prescription notices, and driver dispatches.
          </p>
        </div>
        {notifications.length > 0 && (
          <button
            type="button"
            className="btn-outline"
            style={{ width: 'auto', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}
            onClick={onMarkAllRead}
          >
            <Check size={12} />
            <span>Mark All Read</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: '#fff', borderRadius: 16, border: '1px solid #D9E2DC' }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#EBF5EE', color: '#146C43', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <Bell size={28} />
          </div>
          <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 800, color: '#202824' }}>No Notifications Yet</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: '#66716B', lineHeight: 1.5 }}>
            You will receive instant alerts here as your fulfilling pharmacy reviews prescriptions, prepares price estimates, and assigns express delivery partners.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {notifications.map((notif) => (
            <div
              key={notif.id}
              className={`notification-card ${!notif.readAt ? 'unread' : ''}`}
              onClick={() => onSelectNotification(notif)}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <strong style={{ fontSize: 14, color: 'var(--color-text-primary)' }}>{notif.title}</strong>
                <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                  {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
                {notif.message}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Notifications;

