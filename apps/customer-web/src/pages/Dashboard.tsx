import React from 'react';
import cartoonDeliveryGuyImg from '../assets/cartoon-delivery-guy-transparent.png';
import mascotImg from '../assets/landing-mascot.webp';
import supportRepImg from '../assets/dashboard-support-rep.webp';
import mobileIntroScreenImg from '../assets/mobile-intro-screen.webp';
import mobileHomeScreenImg from '../assets/mobile-home-screen.webp';
import {
  formatRequiredStatus,
  isAwaitingCustomerQuotationReview,
  needsCustomerPayment,
  isOrderTrackable,
  type Order,
  type Pharmacy,
  type Address,
  type NavItem,
} from '../types';
import { SAMPLE_ORDERS } from '../data/sampleData';
import {
  Building2,
  Pill,
  FileUp,
  Truck,
  Package,
  MapPin,
  ShieldCheck,
  Phone,
  Clock,
  ArrowRight,
  Thermometer,
  Wind,
  Activity,
  Heart,
  Bandage,
  Sparkles,
  AlertTriangle,
  RotateCcw,
  NavShopIcon,
  ClipboardList,
  CheckCircle2,
  X,
} from '../components/Icons';
import { MedigoAnimatedMascot } from '../components/MedigoAnimatedMascot';
import AnimatedContent from '../components/AnimatedContent';

export interface DashboardProps {
  name?: string;
  orders?: Order[];
  isAuthenticated?: boolean;
  pharmacies?: Pharmacy[];
  selectedPharmacy?: Pharmacy;
  selectedAddress?: Address | null;
  onNavigate: (nav: NavItem) => void;
  onSelectCategory?: (category: string) => void;
  onOpenAddressManager: () => void;
  onReviewEstimate: (order: Order) => void;
  onProceedToPayment?: (order: Order) => void;
  onTrackOrder: (order: Order) => void;
  onSetPreferredPharmacy?: (pharmacyName: string) => void;
  onCancelOrder?: (orderId: string, reason?: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  orders = [],
  isAuthenticated = false,
  pharmacies = [],
  selectedPharmacy,
  selectedAddress,
  onNavigate,
  onSelectCategory,
  onReviewEstimate,
  onProceedToPayment,
  onTrackOrder,
  onSetPreferredPharmacy,
  onCancelOrder,
}) => {
  const DISMISSED_ALERTS_KEY = 'medigo_dismissed_dashboard_alerts';

  const [appModalPlatform, setAppModalPlatform] = React.useState<'google-play' | 'app-store' | null>(null);
  const [footerTopic, setFooterTopic] = React.useState<string | null>(null);
  const androidDownloadUrl = (import.meta.env.VITE_ANDROID_APP_URL || '').trim();
  const iosDownloadUrl = (import.meta.env.VITE_IOS_APP_URL || '').trim();

  const renderPlayStoreBtn = (compact = false) => {
    const className = compact ? 'dashboard-store-btn is-footer-btn' : 'dashboard-store-btn';
    const content = (
      <>
        <svg width={compact ? 18 : 20} height={compact ? 18 : 20} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3.6 2.3a1.5 1.5 0 0 0-.4 1v17.4c0 .4.1.7.4 1l.1.1 9.8-9.8v-.2L3.7 2.2l-.1.1Z" fill="#00D2FF" />
          <path d="m16.7 15.2-3.2-3.2v-.2l3.2-3.2.1.1 3.9 2.2c1.1.6 1.1 1.6 0 2.2l-3.9 2.2-.1-.1Z" fill="#FFD500" />
          <path d="M16.8 15.1 13.4 11.8 3.6 21.7c.4.4 1 .4 1.8 0l11.4-6.6Z" fill="#FF3A44" />
          <path d="M16.8 8.9 5.4 2.3c-.8-.4-1.4-.4-1.8 0l9.8 9.8 3.4-3.2Z" fill="#00F076" />
        </svg>
        <span className="dashboard-store-text">
          <small>GET IT ON</small>
          <strong>Google Play</strong>
        </span>
      </>
    );

    return androidDownloadUrl ? (
      <a
        href={androidDownloadUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {content}
      </a>
    ) : (
      <button
        type="button"
        className={className}
        onClick={() => setAppModalPlatform('google-play')}
      >
        {content}
      </button>
    );
  };

  const renderAppStoreBtn = (compact = false) => {
    const className = compact ? 'dashboard-store-btn is-footer-btn' : 'dashboard-store-btn';
    const content = (
      <>
        <svg width={compact ? 18 : 20} height={compact ? 18 : 20} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
        </svg>
        <span className="dashboard-store-text">
          <small>Download on the</small>
          <strong>App Store</strong>
        </span>
      </>
    );

    return iosDownloadUrl ? (
      <a
        href={iosDownloadUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {content}
      </a>
    ) : (
      <button
        type="button"
        className={className}
        onClick={() => setAppModalPlatform('app-store')}
      >
        {content}
      </button>
    );
  };

  const scrollToHowItWorks = () => {
    const el = document.getElementById('dashboard-how-works');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const [dismissedAlertOrderIds, setDismissedAlertOrderIds] = React.useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(DISMISSED_ALERTS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const handleCancelAlert = (order: Order) => {
    const keysToDismiss = [order.id, order.publicId].filter(Boolean) as string[];
    setDismissedAlertOrderIds((prev) => {
      const next = Array.from(new Set([...prev, ...keysToDismiss]));
      try {
        localStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    if (onCancelOrder) {
      onCancelOrder(order.id, 'Cancelled by customer from dashboard');
    }
  };

  const isTerminalStatus = (status?: string) =>
    ['CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'DELIVERED', 'FAILED_DELIVERY', 'REFUNDED'].includes(
      (status || '').toUpperCase().trim()
    );

  const isAlertDismissed = (o: Order) =>
    dismissedAlertOrderIds.includes(o.id) || (Boolean(o.publicId) && dismissedAlertOrderIds.includes(o.publicId));

  const safePharmacies = Array.isArray(pharmacies) && pharmacies.length > 0 ? pharmacies : [];
  const safePharmacy =
    selectedPharmacy ||
    safePharmacies[0] || {
      id: 'seed-apollo',
      name: 'Apollo Pharmacy',
      area: 'Adyar',
      operatingHours: '8:00 AM – 11:00 PM',
      coverage: 'Express 30-min Delivery Available',
      licenseRef: 'State Licensed',
    };

  const safeOrders = Array.isArray(orders) ? orders : [];
  // Only show SAMPLE_ORDERS in unauthenticated guest preview; authenticated users always see their real DB orders
  const activeOrders = isAuthenticated ? safeOrders : (safeOrders.length > 0 ? safeOrders : SAMPLE_ORDERS);
  const pendingEstimate = isAuthenticated
    ? activeOrders.find(
        (o) =>
          !isTerminalStatus(o.status) &&
          !isAlertDismissed(o) &&
          (isAwaitingCustomerQuotationReview(o) || needsCustomerPayment(o))
      ) || null
    : (!isAlertDismissed(SAMPLE_ORDERS[0])
        ? activeOrders.find(
            (o) =>
              !isTerminalStatus(o.status) &&
              !isAlertDismissed(o) &&
              (isAwaitingCustomerQuotationReview(o) || needsCustomerPayment(o))
          ) || (isAlertDismissed(SAMPLE_ORDERS[0]) ? null : SAMPLE_ORDERS[0])
        : null);

  const inDeliveryOrder = activeOrders.find((o) => isOrderTrackable(o) && o.status !== 'DELIVERED');
  const recentOrdersList = activeOrders.slice(0, 2);

  return (
    <div>
      {/* Healthcare Hero Banner */}
      <AnimatedContent
        className="dashboard-hero-card"
        distance={24}
        duration={0.6}
        scale={0.985}
        ease="power3.out"
        trigger="mount"
      >
        <div className="dashboard-hero-content">
          <div className="dashboard-hero-tag">
            <ShieldCheck size={13} />
            <span>LICENSED MEDICINE DISPENSING PLATFORM</span>
          </div>
          <h1 className="dashboard-hero-title">Your health, delivered with care.</h1>
          <p className="dashboard-hero-desc">
            Connect directly with verified local pharmacies, submit doctor prescriptions, review itemized estimates, and track doorstep deliveries in real time.
          </p>
          <div className="dashboard-hero-btn-row">
            <button type="button" className="hero-btn-light" onClick={() => onNavigate('pharmacies')}>
              <NavShopIcon size={16} />
              <span>Partner Pharmacies</span>
            </button>
            <button type="button" className="hero-btn-ghost" onClick={() => onNavigate('upload-rx')}>
              <FileUp size={16} />
              <span>Upload Prescription</span>
            </button>
          </div>
        </div>
        <div className="dashboard-hero-mascot">
          <MedigoAnimatedMascot className="hero-mascot-img" />
        </div>
      </AnimatedContent>

      {/* TWO-COLUMN DASHBOARD HIERARCHY */}
      <div className="dashboard-two-column">
        {/* Left Column: Action Alerts, Live Delivery, Categories */}
        <div className="dashboard-left-col">
          {/* CRITICAL ATTENTION: Estimate Ready for Approval Alert */}
          {pendingEstimate && (
            <AnimatedContent distance={20} duration={0.5} delay={0.08} trigger="mount">
            <div className="action-alert-card action-alert-warning">
              <div className="alert-card-left">
                <div className="alert-card-icon-box warning">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <div className="alert-header-row">
                    <h3 className="alert-title">
                      {needsCustomerPayment(pendingEstimate)
                        ? `Payment Required · ${pendingEstimate.publicId}`
                        : `Estimate Ready for Approval · ${pendingEstimate.publicId}`}
                    </h3>
                    <span className="alert-badge amber">
                      {pendingEstimate.status === 'PAYMENT_FAILED'
                        ? 'Retry Payment'
                        : needsCustomerPayment(pendingEstimate)
                        ? 'Awaiting Payment'
                        : 'Awaiting Approval'}
                    </span>
                  </div>
                  <p className="alert-desc">
                    Estimate of ₹{Number(pendingEstimate.finalTotal || pendingEstimate.customerPayable || pendingEstimate.estimates?.[0]?.customerTotal || pendingEstimate.estimates?.[0]?.total || 0).toFixed(2)} ready from {pendingEstimate.pharmacyAssignments?.[0]?.pharmacy?.name || 'Partner Pharmacy'}.
                  </p>
                </div>
              </div>
              <div className="alert-card-actions">
                <button
                  type="button"
                  className="btn-alert-cancel"
                  onClick={() => handleCancelAlert(pendingEstimate)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-alert-action amber"
                  onClick={() => {
                    if (needsCustomerPayment(pendingEstimate)) {
                      if (onProceedToPayment) onProceedToPayment(pendingEstimate);
                      else onReviewEstimate(pendingEstimate);
                    } else {
                      onReviewEstimate(pendingEstimate);
                    }
                  }}
                >
                  <span>{pendingEstimate.status === 'PAYMENT_FAILED' ? 'Retry Payment' : needsCustomerPayment(pendingEstimate) ? 'Proceed to Payment' : 'Review Estimate'}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
            </AnimatedContent>
          )}

          {/* LIVE MEDICINE DELIVERY TRACKER */}
          {inDeliveryOrder && (
            <AnimatedContent distance={20} duration={0.5} delay={0.1} trigger="mount">
            <div className="live-delivery-card">
              <div className="live-delivery-header">
                <div className="live-delivery-title-group">
                  <div className="live-delivery-icon-box">
                    <Truck size={20} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                      Live Medicine Delivery · {inDeliveryOrder.publicId}
                    </h3>
                    <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                      Partner Pharmacy: {inDeliveryOrder.pharmacyAssignments?.[0]?.pharmacy?.name || 'Wellness Forever'} · Destined to {selectedAddress?.area || 'Mettupatti'}
                    </span>
                  </div>
                </div>
                <span className="status-badge">
                  {inDeliveryOrder.status === 'IN_DELIVERY'
                    ? 'Out for Delivery'
                    : inDeliveryOrder.deliveryAssignments?.[0]?.partner
                    ? 'Delivery Partner Assigned'
                    : 'Finding a Delivery Partner'}
                </span>
              </div>

              {/* 5-step progress pipeline */}
              <div className="live-pipeline-track">
                {['CONFIRMED', 'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED'].map((st) => {
                  const ranks: Record<string, number> = {
                    CONFIRMED: 1,
                    PAYMENT_SUCCESSFUL: 1,
                    PREPARING: 2,
                    READY: 3,
                    READY_FOR_PICKUP: 3,
                    WAITING_FOR_DELIVERY_PARTNER: 3,
                    DELIVERY_ACCEPTED: 3,
                    PICKED_UP: 4,
                    OUT_FOR_DELIVERY: 4,
                    IN_DELIVERY: 4,
                    DELIVERED: 5,
                  };
                  const currentRank = ranks[inDeliveryOrder.status] || 1;
                  const isDone = currentRank >= (ranks[st] || 1);
                  return <div key={st} className={`live-pipeline-bar ${isDone ? 'completed' : ''}`} />;
                })}
              </div>

              <div className="live-delivery-footer">
                <div className="live-rider-detail">
                  <Phone size={14} color="var(--color-primary)" />
                  <span>
                    {inDeliveryOrder.deliveryAssignments?.[0]?.partner
                      ? `Rider: ${inDeliveryOrder.deliveryAssignments[0].partner.name} (${inDeliveryOrder.deliveryAssignments[0].partner.phone})${inDeliveryOrder.deliveryAssignments[0].partner.vehicle ? ` · ${inDeliveryOrder.deliveryAssignments[0].partner.vehicle}` : ''}`
                      : 'Finding a Delivery Partner'}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ padding: '6px 14px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  onClick={() => onTrackOrder(inDeliveryOrder)}
                >
                  <span>View Live Tracking</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
            </AnimatedContent>
          )}

          {/* OUR PARTNER MEDICAL SHOPS SECTION (INFORMATIONAL ONLY) */}
          <div className="dashboard-partner-section">
            <div className="dashboard-partner-header">
              <div>
                <div className="dashboard-partner-heading">
                  <Building2 size={18} color="var(--color-primary)" />
                  <h2>Our Partner Medical Shops</h2>
                  <span className="dashboard-partner-count">
                    {safePharmacies.length} Business Partners
                  </span>
                </div>
                <p>
                  Verified business partner pharmacies. ZIVIPLUS Admin centrally reviews all prescriptions and assigns fulfillment.
                </p>
              </div>
              <button
                type="button"
                className="section-card-link dashboard-partner-link"
                onClick={() => onNavigate('pharmacies')}
              >
                <span>View All Partner Shops</span>
                <ArrowRight size={13} />
              </button>
            </div>

            <AnimatedContent
              key={`dash-partners-${safePharmacies.length > 0 ? 'loaded' : 'empty'}`}
              className="dashboard-partner-grid"
              distance={26}
              duration={0.55}
              stagger={0.08}
              threshold={0.05}
              trigger="scroll"
              once
            >
              {safePharmacies.map((pharm) => (
                <div
                  key={pharm.id}
                  className="dashboard-partner-shop-card themed-card"
                >
                  <div className="dashboard-partner-card-inner">
                    <div className="dashboard-partner-logo">
                      {pharm.logoUrl ? (
                        <img src={pharm.logoUrl} alt={pharm.name} />
                      ) : (
                        <Building2 size={24} />
                      )}
                    </div>
                    <div className="dashboard-partner-copy">
                      <h4>{pharm.name}</h4>
                      <div className="dashboard-partner-meta">
                        <MapPin size={12} color="var(--color-primary)" />
                        <span>{pharm.addressLine1 ? `${pharm.addressLine1}, ` : ''}{pharm.area || 'Adyar'}, {pharm.city || 'Chennai'}</span>
                      </div>
                      <div className="dashboard-partner-meta-row">
                        <span className="dashboard-partner-verified">
                          ● Licensed Partner Shop
                        </span>
                        <span className="dashboard-partner-hours">
                          {pharm.operatingHours || '8 AM – 11 PM'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </AnimatedContent>
          </div>

          {/* HOW ZIVIPLUS WORKS SECTION (Fills Left Column & Explains 3-Step Flow) */}
          <div id="dashboard-how-works" className="dashboard-partner-section dashboard-how-section">
            <div className="dashboard-partner-header">
              <div>
                <div className="dashboard-partner-heading">
                  <ClipboardList size={18} className="dashboard-how-header-icon" />
                  <h2>How ZIVIPLUS Works</h2>
                  <span className="dashboard-partner-count">
                    3 Simple Steps
                  </span>
                </div>
                <p>
                  Upload your prescription, get a verified quote and receive your medicines at home.
                </p>
              </div>
              <button
                type="button"
                className="section-card-link dashboard-partner-link"
                onClick={() => onNavigate('upload-rx')}
              >
                <span>Get Started</span>
                <ArrowRight size={13} />
              </button>
            </div>

            <AnimatedContent
              className="dashboard-how-grid"
              distance={22}
              duration={0.5}
              stagger={0.07}
              threshold={0.05}
              trigger="scroll"
              once
            >
              <button
                type="button"
                className="dashboard-how-step-card themed-card"
                onClick={() => onNavigate('upload-rx')}
              >
                <span className="dashboard-how-step-icon" aria-hidden="true">
                  <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
                    <rect x="6" y="4" width="20" height="26" rx="3" stroke="currentColor" strokeWidth="2.1" />
                    <path d="M11 10h6M11 14h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <path d="M11 21v-5.2h2.4c1.3 0 2.1.7 2.1 1.7 0 .9-.6 1.5-1.6 1.7l1.9 1.8M11 19h2.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="25.5" cy="25.5" r="7.5" fill="currentColor" />
                    <path d="M25.5 29v-7m0 0-2.6 2.6m2.6-2.6 2.6 2.6" stroke="var(--how-icon-inner, #FFFFFF)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <div className="dashboard-how-step-copy">
                  <h4 className="dashboard-how-step-title">Upload Rx</h4>
                  <p className="dashboard-how-step-desc">Add your prescription</p>
                </div>
              </button>

              <button
                type="button"
                className="dashboard-how-step-card themed-card"
                onClick={() => onNavigate('requests')}
              >
                <span className="dashboard-how-step-icon" aria-hidden="true">
                  <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
                    <path d="M5 14 7.5 6h21L31 14H5Z" fill="currentColor" />
                    <rect x="7" y="14" width="22" height="16" rx="2" stroke="currentColor" strokeWidth="2" />
                    <circle cx="18" cy="10" r="3.4" fill="var(--how-icon-inner, #FFFFFF)" />
                    <path d="M18 8.3v3.4M16.3 10h3.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    <rect x="11" y="18" width="5" height="4" rx="0.8" fill="currentColor" opacity="0.28" />
                    <rect x="20" y="18" width="5" height="4" rx="0.8" fill="currentColor" opacity="0.28" />
                    <rect x="15.5" y="24" width="5" height="6" rx="1" fill="currentColor" />
                  </svg>
                </span>
                <div className="dashboard-how-step-copy">
                  <h4 className="dashboard-how-step-title">Get Quote</h4>
                  <p className="dashboard-how-step-desc">Verified pharmacy sends a quote</p>
                </div>
              </button>

              <button
                type="button"
                className="dashboard-how-step-card themed-card"
                onClick={() => onNavigate('orders')}
              >
                <span className="dashboard-how-step-icon" aria-hidden="true">
                  <svg width="38" height="36" viewBox="0 0 38 36" fill="none">
                    <path d="M2 16h5M1 20h4.5M3 24h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <rect x="8.5" y="16" width="7.5" height="7" rx="1.2" fill="currentColor" />
                    <path d="M12.25 17.8v3.4M10.55 19.5h3.4" stroke="var(--how-icon-inner, #FFFFFF)" strokeWidth="1.5" strokeLinecap="round" />
                    <circle cx="22.5" cy="9.5" r="3" fill="currentColor" />
                    <path d="M17.5 23.5c0-4 2.5-7 5.5-7 1.8 0 3 .9 4.2 2.2l2.3 1.3c.7.4.5 1.5-.3 1.5h-2.5v2.5h4.8a3.2 3.2 0 0 1 3.2 3.2v.8H11.5v-1.2c0-1.9 1.6-3.3 3.5-3.3h2.5Z" fill="currentColor" />
                    <circle cx="15" cy="29.5" r="3.2" fill="var(--how-icon-inner, #FFFFFF)" stroke="currentColor" strokeWidth="2.2" />
                    <circle cx="31" cy="29.5" r="3.2" fill="var(--how-icon-inner, #FFFFFF)" stroke="currentColor" strokeWidth="2.2" />
                  </svg>
                </span>
                <div className="dashboard-how-step-copy">
                  <h4 className="dashboard-how-step-title">Get Delivery</h4>
                  <p className="dashboard-how-step-desc">Receive medicines at your doorstep</p>
                </div>
              </button>
            </AnimatedContent>
          </div>
        </div>

        {/* Right Column: Selected Pharmacy, Recent Orders, Helpline */}
        <AnimatedContent
          className="dashboard-right-col"
          distance={24}
          duration={0.55}
          stagger={0.09}
          delay={0.08}
          trigger="mount"
        >
          {/* Selected Pharmacy Quick Summary */}
          <div className="right-summary-card">
            <div className="right-card-header">
              <h4 className="right-card-title">
                <Building2 size={16} color="var(--color-primary)" />
                <span>Dispensing Pharmacy</span>
              </h4>
              <button
                type="button"
                className="section-card-link"
                onClick={() => onNavigate('pharmacies')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                <RotateCcw size={12} />
                <span>Change</span>
              </button>
            </div>

            <div className="pharmacy-detail-box">
              <div className="pharmacy-name-row">
                <h4 className="pharmacy-main-name">{safePharmacy.name}</h4>
                <span className="pharmacy-license-badge">
                  {safePharmacy.licenseRef || 'State Licensed'}
                </span>
              </div>
              <div className="pharmacy-meta-line">
                <MapPin size={13} color="var(--color-primary)" />
                <span>{safePharmacy.area || 'Adyar'}, Chennai</span>
              </div>
              <div className="pharmacy-meta-line">
                <Clock size={13} color="var(--color-text-secondary)" />
                <span>Operating Hours: {safePharmacy.operatingHours || '8:00 AM – 11:00 PM'}</span>
              </div>
              <div className="pharmacy-meta-line">
                <ShieldCheck size={13} color="var(--color-primary)" />
                <span>{safePharmacy.coverage || 'Express 30-min Delivery Available'}</span>
              </div>
            </div>
          </div>

          {/* Recent Orders Overview */}
          <div className="right-summary-card">
            <div className="right-card-header">
              <h4 className="right-card-title">
                <Package size={16} color="var(--color-primary)" />
                <span>Recent Orders</span>
              </h4>
              <button
                type="button"
                className="section-card-link"
                onClick={() => onNavigate('orders')}
              >
                <span>View History</span>
                <ArrowRight size={12} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recentOrdersList.length === 0 ? (
                <div style={{ padding: '14px 8px', textAlign: 'center', fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                  No prescription requests yet. Upload a prescription to get started.
                </div>
              ) : recentOrdersList.map((ord) => {
                const displayStatus = formatRequiredStatus(
                  ord.status,
                  ord.paymentStatus,
                  ord.decisions?.[0]?.decision,
                  ord.statusHistory?.[0]?.note,
                  (ord as any).prescriptionVerificationStatus
                );
                const awaitingQuoteReview = isAwaitingCustomerQuotationReview(ord);
                const awaitingPayment = needsCustomerPayment(ord);
                const canTrack = isOrderTrackable(ord);

                return (
                <div
                  key={ord.id}
                  style={{
                    background: 'var(--color-surface)',
                    border: '1px solid var(--color-border-subtle)',
                    borderRadius: 10,
                    padding: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 13, color: 'var(--color-primary-dark)' }}>{ord.publicId}</strong>
                    <span className={`status-badge status-${ord.status}`}>{displayStatus}</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--color-text-secondary)' }}>
                    {ord.pharmacyAssignments?.[0]?.pharmacy?.name || 'ZIVIPLUS Network'} ·{' '}
                    {new Date(ord.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                    {awaitingQuoteReview ? (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ flex: 1, padding: '5px 10px', fontSize: 11.5 }}
                        onClick={() => onReviewEstimate(ord)}
                      >
                        Review Estimate
                      </button>
                    ) : awaitingPayment ? (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ flex: 1, padding: '5px 10px', fontSize: 11.5 }}
                        onClick={() => (onProceedToPayment ? onProceedToPayment(ord) : onReviewEstimate(ord))}
                      >
                        {ord.status === 'PAYMENT_FAILED' ? 'Retry Payment' : 'Proceed to Payment'}
                      </button>
                    ) : canTrack ? (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ flex: 1, padding: '5px 10px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                        onClick={() => onTrackOrder(ord)}
                      >
                        <Truck size={12} />
                        <span>Track</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ flex: 1, padding: '5px 10px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                        onClick={() => onNavigate('requests')}
                      >
                        View Request
                      </button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          </div>

          {/* 24/7 Patient Helpline */}
          <div className="right-summary-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="dashboard-helpline-icon">
                <Phone size={18} />
              </div>
              <div>
                <h4 className="dashboard-helpline-title">24/7 Patient Helpline</h4>
                <p className="dashboard-helpline-desc">Questions regarding prescription or delivery?</p>
              </div>
            </div>
            <div style={{ marginTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <a href="tel:+914440008000" className="dashboard-helpline-phone">
                +91 44 4000 8000
              </a>
              <button
                type="button"
                className="btn-outline"
                style={{ padding: '4px 10px', fontSize: 11.5 }}
                onClick={() => onNavigate('support')}
              >
                Get Support
              </button>
            </div>
          </div>
        </AnimatedContent>
      </div>

      {/* Bottom Promotional Cards (Visible on Scroll) */}
      <AnimatedContent
        className="dashboard-promo-grid"
        distance={24}
        duration={0.55}
        stagger={0.08}
        threshold={0.06}
        trigger="scroll"
        once
      >
        {/* Card 1: Need Assistance? */}
        <article className="dashboard-promo-card is-support">
          <div className="dashboard-promo-support-copy">
            <div className="dashboard-promo-support-head">
              <span className="dashboard-support-badge" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 13v-2a8 8 0 0 1 16 0v2" />
                  <path d="M4 13a2 2 0 0 0-2 2v1a2 2 0 0 0 2 2h1v-5H4Z" />
                  <path d="M20 13h-1v5h1a2 2 0 0 0 2-2v-1a2 2 0 0 0-2-2Z" />
                  <path d="M18 18a4 4 0 0 1-4 4h-2" />
                  <circle cx="9.5" cy="12" r="0.8" fill="currentColor" stroke="none" />
                  <circle cx="14.5" cy="12" r="0.8" fill="currentColor" stroke="none" />
                  <path d="M10 15.2c.6.5 1.3.8 2 .8s1.4-.3 2-.8" />
                </svg>
              </span>
              <h3 className="dashboard-promo-title">Need Assistance?</h3>
            </div>
            <p className="dashboard-promo-desc">
              Our support team is here to help you with your orders, prescriptions, and deliveries.
            </p>
            <button
              type="button"
              className="dashboard-promo-cta"
              onClick={() => onNavigate('support')}
            >
              <span>Contact Support</span>
              <ArrowRight size={16} />
            </button>
          </div>
          <div className="dashboard-promo-rep-wrap">
            <img
              src={supportRepImg}
              alt="ZIVIPLUS customer support representative"
              className="dashboard-promo-rep-img"
            />
          </div>
        </article>

        {/* Card 2: Your Pharmacy, Now in Your Pocket. */}
        <article className="dashboard-promo-card is-app">
          <div className="dashboard-promo-phones" aria-hidden="true">
            <div className="dashboard-phone-frame is-intro">
              <img
                src={mobileIntroScreenImg}
                alt="ZIVIPLUS mobile app welcome screen"
                className="dashboard-phone-screenshot"
              />
            </div>
            <div className="dashboard-phone-frame is-home">
              <img
                src={mobileHomeScreenImg}
                alt="ZIVIPLUS mobile app home screen"
                className="dashboard-phone-screenshot"
              />
            </div>
          </div>

          <div className="dashboard-promo-app-copy">
            <h3 className="dashboard-promo-title is-app-title">
              Your Pharmacy,
              <br />
              Now in Your Pocket.
            </h3>
            <p className="dashboard-promo-desc">
              Download the ZIVIPLUS app for a faster, more convenient medicine delivery experience.
            </p>

            <div className="dashboard-store-row">
              {renderPlayStoreBtn()}
              {renderAppStoreBtn()}
            </div>
          </div>
        </article>
      </AnimatedContent>

      {/* Clean Dashboard Footer (Excludes Available In section) */}
      <footer className="dashboard-footer" aria-label="ZIVIPLUS footer">
        <div className="dashboard-footer-grid">
          <div className="dashboard-footer-brand-col">
            <div className="dashboard-footer-brand">
              <img
                src={mascotImg}
                alt="ZIVIPLUS mascot logo"
                className="dashboard-footer-mascot"
              />
              <div className="dashboard-footer-brand-text">
                <span className="dashboard-footer-wordmark">ZIVIPLUS</span>
                <span className="dashboard-footer-sub">HEALTHCARE &amp; PHARMACY</span>
              </div>
            </div>
            <p className="dashboard-footer-copy">&copy; 2026 ZIVIPLUS Technologies</p>
          </div>

          <div className="dashboard-footer-col">
            <h4 className="dashboard-footer-heading">Company</h4>
            <ul className="dashboard-footer-links">
              <li><button type="button" onClick={() => setFooterTopic('About Us')}>About Us</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Our Mission')}>Our Mission</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Careers')}>Careers</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Team')}>Team</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Media')}>Media</button></li>
              <li><button type="button" onClick={() => setFooterTopic('ZIVIPLUS for Pharmacy')}>ZIVIPLUS for Pharmacy</button></li>
            </ul>
          </div>

          <div className="dashboard-footer-col">
            <h4 className="dashboard-footer-heading">Support</h4>
            <ul className="dashboard-footer-links">
              <li><button type="button" onClick={() => onNavigate('support')}>Help &amp; Support</button></li>
              <li><button type="button" onClick={() => onNavigate('support')}>Contact Us</button></li>
              <li><button type="button" onClick={() => onNavigate('support')}>Report an Issue</button></li>
              <li><button type="button" onClick={() => onNavigate('support')}>FAQs</button></li>
            </ul>
          </div>

          <div className="dashboard-footer-col">
            <h4 className="dashboard-footer-heading">Legal</h4>
            <ul className="dashboard-footer-links">
              <li><button type="button" onClick={() => setFooterTopic('Terms & Conditions')}>Terms &amp; Conditions</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Cookie Policy')}>Cookie Policy</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Privacy Policy')}>Privacy Policy</button></li>
            </ul>
          </div>

          <div className="dashboard-footer-col">
            <h4 className="dashboard-footer-heading">More from ZIVIPLUS</h4>
            <ul className="dashboard-footer-links">
              <li><button type="button" onClick={scrollToHowItWorks}>How It Works</button></li>
              <li><button type="button" onClick={() => onNavigate('upload-rx')}>Upload Prescription</button></li>
              <li><button type="button" onClick={() => onNavigate('medicines')}>Order Medicines</button></li>
              <li><button type="button" onClick={() => onNavigate('orders')}>Track Order</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Safe & Secure')}>Safe &amp; Secure</button></li>
            </ul>
          </div>

          <div className="dashboard-footer-connect-col">
            <div>
              <h4 className="dashboard-footer-heading">Follow Us</h4>
              <div className="dashboard-footer-socials">
                <a href="#follow-linkedin" aria-label="LinkedIn" onClick={(e) => { e.preventDefault(); setFooterTopic('Follow ZIVIPLUS'); }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5A1.97 1.97 0 1 0 5.25 7.44 1.97 1.97 0 0 0 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.2 16.12 8.2 14.37 8.2 13.38 9.16 12.94 9.88V8.5H9.57C9.61 9.48 9.57 19.5 9.57 19.5H12.94V13.36C12.94 13.02 12.97 12.69 13.07 12.45 13.34 11.78 13.95 11.09 14.99 11.09 16.33 11.09 17.07 12.11 17.07 13.6V19.5H20.44V13.02Z" />
                  </svg>
                </a>
                <a href="#follow-instagram" aria-label="Instagram" onClick={(e) => { e.preventDefault(); setFooterTopic('Follow ZIVIPLUS'); }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
                  </svg>
                </a>
                <a href="#follow-facebook" aria-label="Facebook" onClick={(e) => { e.preventDefault(); setFooterTopic('Follow ZIVIPLUS'); }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5Z" />
                  </svg>
                </a>
                <a href="#follow-youtube" aria-label="YouTube" onClick={(e) => { e.preventDefault(); setFooterTopic('Follow ZIVIPLUS'); }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 0 0 2.42 7.2 28.8 28.8 0 0 0 2 12a28.8 28.8 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.8 28.8 0 0 0 22 12a28.8 28.8 0 0 0-.42-4.81ZM10 15.1V8.9l5.35 3.1L10 15.1Z" />
                  </svg>
                </a>
                <a href="#follow-x" aria-label="X" onClick={(e) => { e.preventDefault(); setFooterTopic('Follow ZIVIPLUS'); }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M18.9 2H22l-6.77 7.74L23.2 22h-6.26l-4.9-6.41L6.42 22H3.3l7.24-8.28L1 2h6.42l4.43 5.86L18.9 2Zm-1.1 18.1h1.72L6.56 3.8H4.71L17.8 20.1Z" />
                  </svg>
                </a>
              </div>
            </div>

            <div className="dashboard-footer-app-block">
              <h4 className="dashboard-footer-heading">Download Our App</h4>
              <div className="dashboard-store-row dashboard-footer-store-row">
                {renderAppStoreBtn(true)}
                {renderPlayStoreBtn(true)}
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile App Info Dialog (shown when store listing URLs are not configured yet) */}
      {appModalPlatform && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dashboard-app-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAppModalPlatform(null);
          }}
        >
          <div className="modal-dialog" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3 id="dashboard-app-modal-title" className="modal-title">
                {appModalPlatform === 'google-play' ? 'ZIVIPLUS for Android' : 'ZIVIPLUS for iOS'}
              </h3>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close app download dialog"
                onClick={() => setAppModalPlatform(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '12px 0 4px', fontSize: 13.5, lineHeight: 1.55, color: 'var(--color-text-secondary)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <CheckCircle2 size={20} color="var(--color-primary)" />
                <strong style={{ color: 'var(--color-text-primary)', fontSize: 14 }}>
                  ZIVIPLUS Customer Mobile App
                </strong>
              </div>
              <p style={{ margin: '0 0 12px' }}>
                {appModalPlatform === 'google-play'
                  ? 'Upload prescriptions from your camera, approve estimates with one tap, and follow live courier tracking on Android.'
                  : 'The iOS App Store release is currently being finalized. In the meantime, enjoy the full ZIVIPLUS pharmacy experience right here on mobile web.'}
              </p>
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%' }}
                onClick={() => setAppModalPlatform(null)}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer Topic Info Dialog */}
      {footerTopic && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dashboard-footer-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFooterTopic(null);
          }}
        >
          <div className="modal-dialog" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3 id="dashboard-footer-modal-title" className="modal-title">
                {footerTopic}
              </h3>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close information dialog"
                onClick={() => setFooterTopic(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '12px 0 4px', fontSize: 13.5, lineHeight: 1.6, color: 'var(--color-text-secondary)' }}>
              <p style={{ margin: '0 0 14px' }}>
                ZIVIPLUS connects you with licensed local retail pharmacies under strict prescription verification, transparent itemized quotations, and verified doorstep delivery.
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ flex: 1 }}
                  onClick={() => {
                    setFooterTopic(null);
                    onNavigate('support');
                  }}
                >
                  Contact Support
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => setFooterTopic(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Dashboard;
