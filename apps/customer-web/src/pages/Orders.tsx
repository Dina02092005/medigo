import React, { useState, useMemo } from 'react';
import type { Order, NavItem } from '../types';
import {
  Truck,
  Check,
  Phone,
  Receipt,
  RotateCcw,
  Package,
} from '../components/Icons';

export interface OrdersProps {
  orders: Order[];
  activeNav: NavItem;
  activeTrackingOrder: Order | null;
  onNavigate: (nav: NavItem) => void;
  onTrackOrder: (order: Order) => void;
  onViewReceipt: (order: Order) => void;
  onReorder: (order: Order) => void;
  onRequestDeliveryCode: (orderId: string) => Promise<{ code: string; expiresAt: string }>;
}

export const Orders: React.FC<OrdersProps> = ({
  orders,
  activeNav,
  activeTrackingOrder,
  onNavigate,
  onTrackOrder,
  onViewReceipt,
  onReorder,
  onRequestDeliveryCode,
}) => {
  const [orderHistoryFilter, setOrderHistoryFilter] = useState<'ALL' | 'ACTIVE' | 'DELIVERED' | 'CANCELLED'>('ALL');
  const [deliveryCode, setDeliveryCode] = useState('');
  const [deliveryCodeExpiry, setDeliveryCodeExpiry] = useState('');
  const [deliveryCodeError, setDeliveryCodeError] = useState('');

  async function requestDeliveryCode() {
    if (!activeTrackingOrder) return;
    setDeliveryCodeError('');
    try {
      const result = await onRequestDeliveryCode(activeTrackingOrder.id);
      setDeliveryCode(result.code);
      setDeliveryCodeExpiry(result.expiresAt);
    } catch (error) {
      setDeliveryCodeError(error instanceof Error ? error.message : 'Could not load the delivery code.');
    }
  }

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderHistoryFilter === 'ACTIVE') return ['CONFIRMED', 'PREPARING', 'READY', 'IN_DELIVERY'].includes(o.status);
      if (orderHistoryFilter === 'DELIVERED') return o.status === 'DELIVERED';
      if (orderHistoryFilter === 'CANCELLED') return o.status === 'CANCELLED';
      return true;
    });
  }, [orders, orderHistoryFilter]);

  // VIEW: LIVE DELIVERY TRACKING
  if (activeNav === 'order-tracking' && activeTrackingOrder) {
    return (
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        <div style={{ marginBottom: 14, fontSize: 13, color: 'var(--color-text-muted)' }}>
          <span style={{ cursor: 'pointer', color: 'var(--color-primary)' }} onClick={() => onNavigate('orders')}>My Orders</span> / <strong>{activeTrackingOrder.publicId}</strong>
        </div>

        <div className="page-header-row">
          <div>
            <h1 className="page-heading">Live Order Tracking · {activeTrackingOrder.publicId}</h1>
            <p className="page-subheading">
              Real-time fulfillment timeline and assigned delivery partner tracking.
            </p>
          </div>
          <span className={`status-badge status-${activeTrackingOrder.status}`} style={{ fontSize: 13, padding: '6px 14px' }}>
            {activeTrackingOrder.status.replaceAll('_', ' ')}
          </span>
        </div>

        {/* Vertical 7-Stage Milestone Timeline */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 16, padding: 24, marginBottom: 22 }}>
          <h3 style={{ margin: '0 0 20px', fontSize: 16, fontWeight: 800 }}>Delivery Timeline Milestones</h3>

          {[
            { key: 'CONFIRMED', label: '1. Order Confirmed', desc: 'Customer estimate approved and payment recorded.' },
            { key: 'PREPARING', label: '2. Pharmacy Preparing Order', desc: 'Licensed pharmacist inspecting, packing & sealing package.' },
            { key: 'READY', label: '3. Ready for Pickup', desc: 'Package sealed with safety lock, awaiting delivery partner.' },
            { key: 'ASSIGNED', label: '4. Delivery Partner Assigned', desc: 'Delivery partner dispatched to pharmacy.' },
            { key: 'PICKED_UP', label: '5. Package Picked Up', desc: 'Delivery partner has collected sealed medicines package.' },
            { key: 'IN_DELIVERY', label: '6. Out for Delivery', desc: 'Partner is currently en route to your delivery address.' },
            { key: 'DELIVERED', label: '7. Delivered', desc: 'Delivered safely to destination.' },
          ].map((step, idx) => {
            const stepWeights: Record<string, number> = {
              CONFIRMED: 1,
              PREPARING: 2,
              READY: 3,
              ASSIGNED: 4,
              PICKED_UP: 5,
              IN_DELIVERY: 6,
              DELIVERED: 7,
            };
            const currentWeight =
              activeTrackingOrder.status === 'DELIVERED'
                ? 7
                : activeTrackingOrder.status === 'IN_DELIVERY'
                ? 6
                : activeTrackingOrder.status === 'PREPARING'
                ? 2
                : 4;
            const thisWeight = stepWeights[step.key] || 1;
            const isDone = currentWeight >= thisWeight;
            const isCurrent = currentWeight === thisWeight;

            return (
              <div key={step.key} style={{ display: 'flex', gap: 16, position: 'relative', paddingBottom: idx < 6 ? 24 : 0 }}>
                {idx < 6 && (
                  <div
                    style={{
                      position: 'absolute',
                      left: 14,
                      top: 30,
                      bottom: 0,
                      width: 2,
                      backgroundColor: isDone && currentWeight > thisWeight ? 'var(--color-primary)' : 'var(--color-border)',
                    }}
                  />
                )}
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: '50%',
                    backgroundColor: isDone ? 'var(--color-primary)' : '#fff',
                    border: `2px solid ${isDone ? 'var(--color-primary)' : 'var(--color-border)'}`,
                    color: isDone ? '#fff' : 'var(--color-text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: 800,
                    zIndex: 1,
                  }}
                >
                  {isDone ? <Check size={14} /> : idx + 1}
                </div>
                <div>
                  <strong style={{ fontSize: 14, color: isCurrent ? 'var(--color-primary)' : isDone ? 'var(--color-text-primary)' : 'var(--color-text-muted)' }}>
                    {step.label}
                  </strong>
                  <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-text-secondary)' }}>{step.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {activeTrackingOrder.status === 'IN_DELIVERY' && (
          <section style={{ background: '#fff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 20 }}>
            <h3 style={{ marginTop: 0 }}>Delivery handoff code</h3>
            <p>Show this code to your delivery partner when your order arrives. It expires after 10 minutes.</p>
            {deliveryCode ? <strong style={{ display: 'block', fontSize: 30, letterSpacing: 8, color: 'var(--color-primary)' }}>{deliveryCode}</strong> : null}
            {deliveryCodeExpiry ? <small>Expires {new Date(deliveryCodeExpiry).toLocaleTimeString()}</small> : null}
            {deliveryCodeError ? <p role="alert" style={{ color: '#b42318' }}>{deliveryCodeError}</p> : null}
            <button type="button" className="btn-primary" onClick={() => void requestDeliveryCode()}>{deliveryCode ? 'Show delivery code' : 'Get delivery code'}</button>
          </section>
        )}

        {/* Delivery Partner Details Card */}
        {activeTrackingOrder.deliveryAssignments?.[0] && (
          <div
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid var(--color-border)',
              borderRadius: 14,
              padding: 20,
              marginBottom: 20,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 50,
                  backgroundColor: 'var(--color-primary-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Truck size={24} color="var(--color-primary)" />
              </div>
              <div>
                <strong style={{ fontSize: 15 }}>{activeTrackingOrder.deliveryAssignments[0].partner.name}</strong>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                  Vehicle: {activeTrackingOrder.deliveryAssignments[0].partner.vehicle || 'Two-Wheeler'} · Verified Medigo Partner
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-primary)', fontWeight: 700, marginTop: 2 }}>
                  Status: En route to destination · 12 mins ETA
                </div>
              </div>
            </div>
            <a
              href={`tel:${activeTrackingOrder.deliveryAssignments[0].partner.phone}`}
              className="btn-outline"
              style={{ padding: '8px 16px', fontSize: 13, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Phone size={14} />
              <span>Call Rider ({activeTrackingOrder.deliveryAssignments[0].partner.phone})</span>
            </a>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <button type="button" className="btn-outline" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={() => onNavigate('orders')}>
            <span>Back to Orders</span>
          </button>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn-outline" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={() => window.print()}>
              <Receipt size={14} />
              <span>Print Order Receipt</span>
            </button>
            <button type="button" className="btn-primary" style={{ width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={() => onReorder(activeTrackingOrder)}>
              <RotateCcw size={14} />
              <span>Reorder These Medicines</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // DEFAULT VIEW: ORDER HISTORY LIST
  return (
    <div>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Order History</h1>
          <p className="page-subheading">
            Confirmed orders, ongoing deliveries, and past completed transactions with full receipts.
          </p>
        </div>
      </div>

      {/* Order History Filter Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {['ALL', 'ACTIVE', 'DELIVERED', 'CANCELLED'].map((flt) => (
          <button
            key={flt}
            type="button"
            className={`category-tab-btn ${orderHistoryFilter === flt ? 'active' : ''}`}
            onClick={() => setOrderHistoryFilter(flt as any)}
          >
            {flt === 'ALL' ? 'All Orders' : flt.charAt(0) + flt.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {/* Empty State for Clean New User Accounts */}
      {filteredOrders.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: '#fff', borderRadius: 16, border: '1px solid #D9E2DC' }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#EBF5EE', color: '#146C43', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <Package size={28} />
          </div>
          <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 800, color: '#202824' }}>
            {orders.length === 0 ? 'No Orders Placed Yet' : 'No Orders in this Status'}
          </h3>
          <p style={{ margin: '0 auto 20px', maxWidth: 440, fontSize: 13.5, color: '#66716B', lineHeight: 1.5 }}>
            {orders.length === 0
              ? 'Once your request estimate is approved and payment is recorded, your confirmed orders and live tracking will appear here.'
              : 'Try changing the filter tabs above or place a new request.'}
          </p>
          <button type="button" className="btn-primary" style={{ width: 'auto', margin: '0 auto' }} onClick={() => onNavigate('medicines')}>
            Browse Medicines to Order
          </button>
        </div>
      ) : (
        /* Orders List */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {filteredOrders.map((ord) => (
            <div key={ord.id} style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <strong style={{ fontSize: 17, color: 'var(--color-primary)' }}>{ord.publicId}</strong>
                    <span className={`status-badge status-${ord.status}`}>{ord.status.replaceAll('_', ' ')}</span>
                    {ord.paymentStatus && (
                      <span
                        style={{
                          fontSize: 11,
                          padding: '2px 8px',
                          borderRadius: 6,
                          fontWeight: 700,
                          background: ord.paymentStatus === 'PAID' ? '#dcfce7' : '#fef3c7',
                          color: ord.paymentStatus === 'PAID' ? '#166534' : '#92400e',
                        }}
                      >
                        {ord.paymentStatus === 'PAID' ? 'PAID ONLINE' : 'CASH ON DELIVERY'}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                    Pharmacy: <strong>{ord.pharmacyAssignments?.[0]?.pharmacy?.name || 'Local Partner Pharmacy'}</strong> · Ordered: {new Date(ord.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>
                </div>

                {ord.estimates?.[0] && (
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Final Amount</span>
                    <div style={{ fontSize: 20, fontWeight: 900, color: 'var(--color-primary)' }}>
                      ₹{ord.estimates[0].total}
                    </div>
                  </div>
                )}
              </div>

              {/* Item list */}
              <div style={{ background: '#f9fbf9', borderRadius: 8, padding: '10px 14px', marginBottom: 14, fontSize: 13 }}>
                {ord.items?.map((it, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                    <span>{it.description}</span>
                    <strong>Qty: {it.quantity}</strong>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                {['IN_DELIVERY', 'READY', 'PREPARING'].includes(ord.status) ? (
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ padding: '8px 18px', width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={() => onTrackOrder(ord)}
                  >
                    <Truck size={14} />
                    <span>Live Tracking</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ padding: '8px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={() => onViewReceipt(ord)}
                  >
                    <Receipt size={14} />
                    <span>View Receipt</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn-outline"
                  style={{ padding: '8px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  onClick={() => onReorder(ord)}
                >
                  <RotateCcw size={14} />
                  <span>Reorder</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Orders;

