import React, { useState } from 'react';
import type { CustomerNotification } from '../types';
import {
  Bell,
  Check,
  Trash2,
  Clock,
  ClipboardList,
  Receipt,
  Package,
  Truck,
  ChevronRight,
} from '../components/Icons';

export interface NotificationsProps {
  notifications: CustomerNotification[];
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onDismissNotification?: (notifId: string) => void;
  onSelectNotification: (notif: CustomerNotification) => void;
  onRestoreSampleNotifications?: () => void;
}

export const Notifications: React.FC<NotificationsProps> = ({
  notifications,
  onMarkAllRead,
  onClearAll,
  onDismissNotification,
  onSelectNotification,
  onRestoreSampleNotifications,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  const filteredNotifications = notifications.filter((n) => {
    if (filter === 'unread') return !n.readAt;
    return true;
  });

  // Helper to determine notification category tag and icon
  const getNotificationDetails = (notif: CustomerNotification) => {
    const text = (notif.title + ' ' + notif.message).toLowerCase();
    if (text.includes('estimate') || text.includes('quote') || notif.type === 'estimate') {
      return {
        tag: 'Price Estimate',
        iconType: 'estimate',
        icon: <Receipt size={19} />,
        actionText: 'Review Estimate',
      };
    }
    if (text.includes('deliver') || text.includes('dispatch') || text.includes('transit') || notif.type === 'delivery') {
      return {
        tag: 'Doorstep Delivery',
        iconType: 'delivery',
        icon: <Truck size={19} />,
        actionText: 'Track Order',
      };
    }
    if (text.includes('prep') || text.includes('pack') || text.includes('medicines') || notif.type === 'order') {
      return {
        tag: 'Pharmacy Order',
        iconType: 'order',
        icon: <Package size={19} />,
        actionText: 'View Order Details',
      };
    }
    return {
      tag: 'Prescription Request',
      iconType: 'request',
      icon: <ClipboardList size={19} />,
      actionText: 'View Request Details',
    };
  };

  const formatTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Just now';
    }
  };

  return (
    <div className="notifications-container">
      {/* Page Header with Dual Action Buttons */}
      <div className="page-header-row" style={{ alignItems: 'flex-start' }}>
        <div>
          <h1 className="page-heading">Notification Center</h1>
          <p className="page-subheading">
            Official alerts on your medicine requests, verified pharmacist reviews, quotes, and doorstep delivery.
          </p>
        </div>

        {notifications.length > 0 && (
          <div className="notifications-header-actions">
            {unreadCount > 0 && (
              <button
                type="button"
                className="btn-outline"
                style={{ width: 'auto', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 14px' }}
                onClick={onMarkAllRead}
              >
                <Check size={14} />
                <span>Mark All Read</span>
              </button>
            )}

            <button
              type="button"
              className="btn-clear-notifications"
              onClick={onClearAll}
              title="Clear all notifications"
            >
              <Trash2 size={14} />
              <span>Clear Notifications</span>
            </button>
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      {notifications.length > 0 && (
        <div className="notifications-filter-bar">
          <button
            type="button"
            className={`notifications-filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All Updates ({notifications.length})
          </button>
          <button
            type="button"
            className={`notifications-filter-btn ${filter === 'unread' ? 'active' : ''}`}
            onClick={() => setFilter('unread')}
          >
            Unread ({unreadCount})
          </button>
        </div>
      )}

      {/* Notifications List */}
      {filteredNotifications.length === 0 ? (
        <div className="notification-empty-card">
          <div className="notification-empty-icon">
            <Bell size={26} />
          </div>
          <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 700, color: '#1e293b' }}>
            {filter === 'unread' ? 'No Unread Notifications' : 'Notification Center Clean'}
          </h3>
          <p style={{ margin: '0 auto 18px', maxWidth: 460, fontSize: 13.5, color: '#64748b', lineHeight: 1.5 }}>
            {filter === 'unread'
              ? 'You have reviewed all current alerts. Switch back to "All Updates" to view notification history.'
              : 'You have cleared all alerts. Real-time updates on prescription reviews, pharmacist estimates, and live deliveries will arrive here.'}
          </p>
          {onRestoreSampleNotifications && notifications.length === 0 && (
            <button
              type="button"
              className="btn-outline"
              style={{ width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, margin: '0 auto', fontSize: 12.5 }}
              onClick={onRestoreSampleNotifications}
            >
              <Bell size={14} />
              <span>Reset Demo Notifications</span>
            </button>
          )}
        </div>
      ) : (
        <div className="notifications-list">
          {filteredNotifications.map((notif) => {
            const { tag, iconType, icon, actionText } = getNotificationDetails(notif);
            const isUnread = !notif.readAt;

            return (
              <div
                key={notif.id}
                className={`notification-formal-box ${isUnread ? 'unread' : ''}`}
              >
                {/* Left Categorized Icon Badge */}
                <div className={`notification-icon-wrap ${iconType}`}>
                  {icon}
                </div>

                {/* Central Content */}
                <div
                  className="notification-content"
                  onClick={() => onSelectNotification(notif)}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="notification-meta-row">
                    <span className="notification-tag-pill">{tag}</span>
                    <span className="notification-time">
                      <Clock size={12} color="#64748b" />
                      <span>{formatTime(notif.createdAt)}</span>
                    </span>
                  </div>

                  <h3 className="notification-title">
                    <span>{notif.title}</span>
                    {isUnread && <span className="notification-unread-dot" title="Unread notification" />}
                  </h3>

                  <p className="notification-message">
                    {notif.message}
                  </p>

                  <button
                    type="button"
                    className="notification-action-link"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectNotification(notif);
                    }}
                  >
                    <span>{actionText}</span>
                    <ChevronRight size={13} />
                  </button>
                </div>

                {/* Individual Dismiss Button */}
                {onDismissNotification && (
                  <button
                    type="button"
                    className="notification-dismiss-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDismissNotification(notif.id);
                    }}
                    title="Dismiss notification"
                    aria-label="Dismiss notification"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Notifications;
