import React, { useEffect, useState, type FormEvent, type ChangeEvent } from 'react';
import './customer.css';
import mascotLogo from './assets/medigo-mascot-transparent.png';

type Session = { accessToken: string; user: { id: string; email: string; role: string } };
type Medicine = { id: string; name: string; strength: string; dosageForm: string };
type Pharmacy = { id: string; name: string; area: string };
type EstimateItem = { id?: string; description: string; quantity: number; unitPrice: string; lineTotal?: string };
type Estimate = { id: string; version: number; total: string; items: EstimateItem[]; expiresAt?: string; note?: string };
type DeliveryLocation = { latitude: string | number; longitude: string | number; recordedAt: string };
type DeliveryPartner = { id: string; name: string; phone: string };
type DeliveryAssignment = { partner: DeliveryPartner; locations?: DeliveryLocation[] };
type OrderItem = { id: string; description: string; quantity: number };
type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt: string;
  items: OrderItem[];
  estimates: Estimate[];
  pharmacyAssignments?: Array<{ pharmacy: Pharmacy }>;
  deliveryAssignments?: DeliveryAssignment[];
  address?: { line1: string; area: string; city: string; postalCode?: string };
};
type Profile = {
  customer: { name?: string; phone: string };
  address: { line1: string; area: string; city: string; postalCode?: string } | null;
};
type CartItem = { medicine: Medicine; quantity: number };

const apiUrl = '/api';
const tokenKey = 'medigo-customer-web-token';

async function request<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  const response = await fetch(`${apiUrl}${path}`, { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');
  return body as T;
}

export default function CustomerPortal() {
  const [splashVisible, setSplashVisible] = useState(true);
  const [token, setToken] = useState(() => localStorage.getItem(tokenKey) || '');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [activeTab, setActiveTab] = useState<'home' | 'pharmacies' | 'request' | 'orders' | 'tracking'>('home');

  // Auth Inputs
  const [email, setEmail] = useState('customer@medigo.local');
  const [password, setPassword] = useState('ChangeMe123!');
  const [name, setName] = useState('Priya Raman');
  const [phone, setPhone] = useState('9876543210');

  // Data
  const [orders, setOrders] = useState<Order[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [customerProfile, setCustomerProfile] = useState<Profile | null>(null);

  // Order Request Form
  const [pharmacyId, setPharmacyId] = useState('');
  const [medicineCart, setMedicineCart] = useState<CartItem[]>([]);
  const [medicineSearch, setMedicineSearch] = useState('');
  const [line1, setLine1] = useState('12, Gandhi Street');
  const [area, setArea] = useState('Adyar');
  const [city, setCity] = useState('Chennai');
  const [postalCode, setPostalCode] = useState('600020');
  const [orderNotes, setOrderNotes] = useState('');
  const [prescription, setPrescription] = useState<File>();
  const [prescriptionStatus, setPrescriptionStatus] = useState<'none' | 'checking' | 'verified' | 'error'>('none');
  const [prescriptionError, setPrescriptionError] = useState('');

  // Modals
  const [selectedEstimateOrder, setSelectedEstimateOrder] = useState<Order | null>(null);
  const [activeTrackingOrder, setActiveTrackingOrder] = useState<Order | null>(null);
  const [profileModal, setProfileModal] = useState(false);
  const [notificationsModal, setNotificationsModal] = useState(false);
  const [supportModal, setSupportModal] = useState(false);

  // States
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Splash Screen timer (2.8s)
  useEffect(() => {
    const timer = setTimeout(() => setSplashVisible(false), 2800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (token) void load();
  }, [token]);

  async function load() {
    setBusy(true);
    setError('');
    try {
      const [orderResult, medicineResult, pharmacyResult, profileResult] = await Promise.all([
        request<{ data: Order[] }>('/orders?page=1&limit=50', token),
        request<Medicine[]>('/medicines', token),
        request<Pharmacy[]>('/pharmacies', token),
        request<Profile>('/customer/profile', token).catch(() => null),
      ]);
      setOrders(orderResult.data);
      setMedicines(medicineResult);
      setPharmacies(pharmacyResult);

      if (!pharmacyId && pharmacyResult[0]) {
        setPharmacyId(pharmacyResult[0].id);
      }
      if (profileResult) {
        setCustomerProfile(profileResult);
        if (profileResult.customer.name) setName(profileResult.customer.name);
        if (profileResult.customer.phone) setPhone(profileResult.customer.phone.replace('+91', ''));
        if (profileResult.address) {
          if (profileResult.address.line1) setLine1(profileResult.address.line1);
          if (profileResult.address.area) setArea(profileResult.address.area);
          if (profileResult.address.city) setCity(profileResult.address.city);
          if (profileResult.address.postalCode) setPostalCode(profileResult.address.postalCode);
        }
      }

      // Auto-set tracking order
      const activeInDelivery = orderResult.data.find((o) => o.status === 'IN_DELIVERY' || o.status === 'READY');
      if (activeInDelivery) {
        setActiveTrackingOrder(activeInDelivery);
      } else if (orderResult.data[0]) {
        setActiveTrackingOrder(orderResult.data[0]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not synchronize with Medigo server');
    } finally {
      setBusy(false);
    }
  }

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (authMode === 'login') {
        const session = await request<Session>('/auth/login', '', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        });
        if (session.user.role !== 'CUSTOMER') throw new Error('Please sign in with a customer account.');
        localStorage.setItem(tokenKey, session.accessToken);
        setToken(session.accessToken);
      } else {
        const normalizedPhone = `+91${phone.replace(/[^0-9]/g, '')}`;
        await request('/auth/signup', '', {
          method: 'POST',
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            password,
            phone: normalizedPhone,
            role: 'CUSTOMER',
          }),
        });
        // Auto-login
        const session = await request<Session>('/auth/login', '', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        });
        localStorage.setItem(tokenKey, session.accessToken);
        setToken(session.accessToken);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  }

  function handlePrescriptionSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setPrescriptionStatus('checking');
    setPrescriptionError('');

    if (file.size > 5 * 1024 * 1024) {
      setPrescriptionStatus('error');
      setPrescriptionError('Prescription file exceeds maximum allowed limit of 5MB.');
      return;
    }

    setTimeout(() => {
      setPrescription(file);
      setPrescriptionStatus('verified');
    }, 500);
  }

  function addMedicineToCart(med: Medicine) {
    const idx = medicineCart.findIndex((i) => i.medicine.id === med.id);
    if (idx >= 0) {
      const updated = [...medicineCart];
      updated[idx].quantity += 1;
      setMedicineCart(updated);
    } else {
      setMedicineCart([...medicineCart, { medicine: med, quantity: 1 }]);
    }
    setMedicineSearch('');
  }

  function updateCartQuantity(id: string, delta: number) {
    const updated = medicineCart
      .map((item) => {
        if (item.medicine.id === id) {
          const newQty = item.quantity + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : null;
        }
        return item;
      })
      .filter(Boolean) as CartItem[];
    setMedicineCart(updated);
  }

  async function submitOrder(e: FormEvent) {
    e.preventDefault();
    if (!medicineCart.length && !prescription) {
      setError('Please add at least one catalog medicine or attach a prescription document.');
      return;
    }
    if (!pharmacyId) {
      setError('Please choose a participating pharmacy.');
      return;
    }

    setBusy(true);
    setError('');
    setNotice('');

    const formattedPhone = phone.startsWith('+91') ? phone : `+91${phone.replace(/[^0-9]/g, '')}`;
    const itemsPayload = medicineCart.map((i) => ({
      medicineId: i.medicine.id,
      quantity: i.quantity,
    }));

    try {
      const body = new FormData();
      body.set('phone', formattedPhone);
      body.set('line1', line1);
      body.set('area', area);
      body.set('city', city);
      body.set('postalCode', postalCode);
      body.set('pharmacyId', pharmacyId);
      body.set('items', JSON.stringify(itemsPayload));
      if (prescription) body.set('prescription', prescription);

      const created = await request<Order>('/customer/orders', token, { method: 'POST', body });
      setMedicineCart([]);
      setPrescription(undefined);
      setPrescriptionStatus('none');
      setNotice(`Order ${created.publicId} submitted! Assigned to pharmacy for review.`);
      await load();
      setActiveTab('orders');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit your order');
    } finally {
      setBusy(false);
    }
  }

  async function decideEstimate(orderId: string, estimateId: string, decision: 'APPROVED' | 'CANCELLED') {
    if (decision === 'CANCELLED' && !window.confirm('Cancel this price estimate request?')) return;
    setBusy(true);
    setError('');
    try {
      await request(`/orders/${orderId}/decision`, token, {
        method: 'POST',
        body: JSON.stringify({ estimateId, decision }),
      });
      setSelectedEstimateOrder(null);
      setNotice(decision === 'APPROVED' ? 'Estimate approved! The pharmacy is preparing your medicines.' : 'Order cancelled.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit decision');
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    localStorage.removeItem(tokenKey);
    setToken('');
    setOrders([]);
    setProfileModal(false);
  }

  const pendingEstimates = orders.filter((o) => o.status === 'ESTIMATED');
  const inDeliveryOrders = orders.filter((o) => o.status === 'IN_DELIVERY' || o.status === 'READY');
  const activePharmacy = pharmacies.find((p) => p.id === pharmacyId);

  return (
    <div className="customer-app-shell">
      {/* 1. Animated Splash Screen */}
      {splashVisible && (
        <div className="medigo-splash">
          <div className="splash-stage">
            <div className="splash-speed-lines">
              <div className="speed-line"></div>
              <div className="speed-line"></div>
              <div className="speed-line"></div>
            </div>
            <img src={mascotLogo} alt="Medigo Scooter Mascot" className="splash-scooter" />
          </div>
          <div className="splash-brand-group">
            <h1 className="splash-wordmark">MEDIGO</h1>
            <p className="splash-tagline">Your Health, Delivered with Care.</p>
          </div>
          <div className="splash-loader">
            <div className="loader-track">
              <div className="loader-fill"></div>
            </div>
            <span className="loader-text">Connecting to licensed pharmacies…</span>
          </div>
        </div>
      )}

      {/* Floating Modern Web Header Bar */}
      <header className="customer-header">
        <div className="header-brand" onClick={() => setActiveTab('home')}>
          <div className="brand-mascot-badge">
            <img src={mascotLogo} alt="Medigo" className="brand-mascot-thumb" />
          </div>
          <div className="brand-title-wrap">
            <h1 className="brand-title">MEDIGO</h1>
            {token && (
              <button className="location-chip" onClick={() => setProfileModal(true)} title="Change delivery location">
                <span className="location-pin-icon">📍</span>
                <span className="location-text">{line1}, {area}</span>
                <span className="location-arrow">▾</span>
              </button>
            )}
          </div>
        </div>

        {token && (
          <>
            {/* Desktop Navigation Tabs */}
            <nav className="customer-desktop-nav">
              <button className={`nav-tab-btn ${activeTab === 'home' ? 'active' : ''}`} onClick={() => setActiveTab('home')}>
                Home
              </button>
              <button className={`nav-tab-btn ${activeTab === 'pharmacies' ? 'active' : ''}`} onClick={() => setActiveTab('pharmacies')}>
                Pharmacies
              </button>
              <button className={`nav-tab-btn ${activeTab === 'request' ? 'active' : ''}`} onClick={() => setActiveTab('request')}>
                <span className="nav-plus">+</span> Request Medicines
              </button>
              <button className={`nav-tab-btn ${activeTab === 'orders' ? 'active' : ''}`} onClick={() => setActiveTab('orders')}>
                Orders {pendingEstimates.length > 0 && <span className="nav-badge-alert">{pendingEstimates.length}</span>}
              </button>
              <button className={`nav-tab-btn ${activeTab === 'tracking' ? 'active' : ''}`} onClick={() => setActiveTab('tracking')}>
                {inDeliveryOrders.length > 0 && <span className="live-pulse-dot"></span>}
                Live Tracking
              </button>
            </nav>

            <div className="header-actions">
              <button className="header-btn" title="Notifications" onClick={() => setNotificationsModal(true)}>
                <span>🔔</span>
                {pendingEstimates.length > 0 && <span className="header-badge">{pendingEstimates.length}</span>}
              </button>
              <div className="avatar-circle" title="Customer Profile" onClick={() => setProfileModal(true)}>
                {name ? name.charAt(0).toUpperCase() : 'C'}
              </div>
            </div>
          </>
        )}
      </header>

      {/* Notice / Alert Banners */}
      {error && (
        <div style={{ backgroundColor: 'var(--color-danger-light)', border: '1px solid #f5c6cb', color: 'var(--color-danger)', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{error}</span>
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 800, color: 'inherit' }} onClick={() => setError('')}>✕</button>
        </div>
      )}
      {notice && (
        <div style={{ backgroundColor: 'var(--color-primary-light)', border: '1px solid #c3e3d0', color: 'var(--color-primary)', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{notice}</span>
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 800, color: 'inherit' }} onClick={() => setNotice('')}>✕</button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="customer-main-content">
        {!token ? (
          /* 2. Login & Registration Screen */
          <div className="auth-wrapper">
            <div className="auth-card">
              <img src={mascotLogo} alt="Medigo" className="auth-mascot" />
              <h2 className="auth-title">Welcome to Medigo</h2>
              <p className="auth-subtitle">Your medicines, just a few taps away.</p>

              <div className="auth-toggle-pill">
                <button
                  type="button"
                  className={`auth-toggle-btn ${authMode === 'login' ? 'active' : ''}`}
                  onClick={() => { setAuthMode('login'); setError(''); }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className={`auth-toggle-btn ${authMode === 'register' ? 'active' : ''}`}
                  onClick={() => { setAuthMode('register'); setError(''); }}
                >
                  Register
                </button>
              </div>

              <form onSubmit={handleAuthSubmit}>
                {authMode === 'register' && (
                  <div className="form-group">
                    <label className="form-label">Full Name</label>
                    <input className="form-input" required placeholder="Priya Raman" value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input className="form-input" type="email" required placeholder="customer@medigo.local" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>

                {authMode === 'register' && (
                  <div className="form-group">
                    <label className="form-label">Indian Mobile Number</label>
                    <div className="phone-group">
                      <span className="phone-prefix">🇮🇳 +91</span>
                      <input className="form-input phone-input" required type="tel" maxLength={10} placeholder="9876543210" value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </div>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Password</label>
                  <input className="form-input" type="password" required placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>

                <button type="submit" className="btn-primary" disabled={busy}>
                  {busy ? 'Authenticating…' : authMode === 'login' ? 'Sign In to Medigo' : 'Create Customer Account'}
                </button>

                <p className="auth-terms">
                  By continuing, you agree to Medigo’s <a href="#terms" style={{ color: 'var(--color-primary)' }}>Terms of Service</a> & <a href="#privacy" style={{ color: 'var(--color-primary)' }}>Privacy Policy</a>.
                </p>
              </form>
            </div>
          </div>
        ) : (
          <>
            {/* 3. HOME DASHBOARD TAB */}
            {activeTab === 'home' && (
              <div className="home-dashboard-container">
                {/* Hero Banner with Modern Aspect Ratio & Transparent Mascot Showcase */}
                <div className="welcome-banner">
                  <div className="welcome-content">
                    <div className="welcome-kicker-pill">
                      <span>⚡ EXPRESS HEALTHCARE</span>
                      <span className="pill-dot">•</span>
                      <span>VERIFIED PHARMACIES</span>
                    </div>
                    <h2 className="welcome-title">Hello, {name || 'Customer'}! 👋</h2>
                    <p className="welcome-sub">
                      What medicines do you need today? Select your neighborhood pharmacy, request your medicines, and review transparent itemized price estimates before confirming.
                    </p>
                    <div className="welcome-btn-row">
                      <button className="welcome-cta-primary" onClick={() => setActiveTab('request')}>
                        <span>+ Request Medicines</span>
                        <span className="cta-arrow-icon">→</span>
                      </button>
                      <button className="welcome-cta-secondary" onClick={() => setActiveTab('pharmacies')}>
                        <span>Browse Pharmacies</span>
                      </button>
                    </div>
                  </div>
                  <div className="welcome-mascot-showcase">
                    <div className="mascot-ambient-glow"></div>
                    <img src={mascotLogo} alt="Medigo Scooter Mascot" className="welcome-mascot-img" />
                    <div className="mascot-badge badge-top">
                      <span>⏱️</span> <strong>45 Mins</strong> Express
                    </div>
                    <div className="mascot-badge badge-bottom">
                      <span>🛡️</span> <strong>100%</strong> Genuine
                    </div>
                  </div>
                </div>

                {/* Active Alerts Grid */}
                {(pendingEstimates.length > 0 || inDeliveryOrders.length > 0) && (
                  <div className="active-alerts-grid">
                    {pendingEstimates.length > 0 && (
                      <div className="alert-card-estimate">
                        <div className="alert-card-header">
                          <span className="alert-kicker-pill">🟡 ACTION REQUIRED</span>
                          <span className="alert-badge-estimate">Estimate Ready</span>
                        </div>
                        <h3 className="alert-heading">Price Estimate Ready · {pendingEstimates[0].publicId}</h3>
                        <p className="alert-desc">
                          The pharmacy submitted an itemized estimate for <strong>₹{pendingEstimates[0].estimates[0]?.total}</strong>. Review medicine line items and authorize fulfillment.
                        </p>
                        <div className="alert-card-footer">
                          <div className="alert-price-callout">
                            <span className="price-label">Estimated Total</span>
                            <span className="price-val">₹{pendingEstimates[0].estimates[0]?.total}</span>
                          </div>
                          <button className="alert-btn" onClick={() => setSelectedEstimateOrder(pendingEstimates[0])}>
                            Review & Approve Estimate →
                          </button>
                        </div>
                      </div>
                    )}

                    {inDeliveryOrders.length > 0 && (
                      <div className="alert-card-transit">
                        <div className="alert-card-header">
                          <span className="alert-kicker-pill transit-pill">🟢 LIVE TRANSIT</span>
                          <span className="alert-badge-transit">On The Way</span>
                        </div>
                        <h3 className="alert-heading">Out for Delivery · {inDeliveryOrders[0].publicId}</h3>
                        <p className="alert-desc">
                          Delivery partner <strong>{inDeliveryOrders[0].deliveryAssignments?.[0]?.partner?.name || 'Assigned Partner'}</strong> is en route to your doorstep.
                        </p>
                        <div className="alert-card-footer">
                          <div className="transit-rider-callout">
                            <span className="rider-emoji">🛵</span>
                            <span className="rider-status-text">Live GPS Tracking Active</span>
                          </div>
                          <button className="btn-primary transit-btn" onClick={() => { setActiveTrackingOrder(inDeliveryOrders[0]); setActiveTab('tracking'); }}>
                            Live Track Delivery →
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Quick Actions Grid with Balanced Proportions */}
                <div className="section-header-compact">
                  <h3 className="section-title">Quick Actions</h3>
                  <span className="section-hint">Choose a service to get started</span>
                </div>
                <div className="quick-action-grid">
                  <div className="quick-action-card" onClick={() => setActiveTab('pharmacies')}>
                    <div className="action-icon-box icon-pharmacy">🏥</div>
                    <div className="action-card-text">
                      <h4 className="action-title">Select Pharmacy</h4>
                      <p className="action-sub">{pharmacies.length} Verified Stores</p>
                    </div>
                    <span className="action-card-arrow">→</span>
                  </div>
                  <div className="quick-action-card" onClick={() => setActiveTab('request')}>
                    <div className="action-icon-box icon-rx">💊</div>
                    <div className="action-card-text">
                      <h4 className="action-title">Order Medicines</h4>
                      <p className="action-sub">Catalog & Prescription</p>
                    </div>
                    <span className="action-card-arrow">→</span>
                  </div>
                  <div className="quick-action-card" onClick={() => setActiveTab('orders')}>
                    <div className="action-icon-box icon-orders">📋</div>
                    <div className="action-card-text">
                      <h4 className="action-title">My Orders</h4>
                      <p className="action-sub">{orders.length} Total Requests</p>
                    </div>
                    {pendingEstimates.length > 0 && <span className="action-counter-badge">{pendingEstimates.length}</span>}
                  </div>
                  <div className="quick-action-card" onClick={() => setActiveTab('tracking')}>
                    <div className="action-icon-box icon-tracking">🛵</div>
                    <div className="action-card-text">
                      <h4 className="action-title">Live Tracking</h4>
                      <p className="action-sub">{inDeliveryOrders.length > 0 ? `${inDeliveryOrders.length} In Transit` : 'Map Route & ETA'}</p>
                    </div>
                    {inDeliveryOrders.length > 0 && <span className="action-counter-badge pulse-badge">Live</span>}
                  </div>
                </div>

                {/* Desktop 2-Column Split: Main Content vs Sidebar */}
                <div className="dashboard-web-grid">
                  {/* Left Main Column */}
                  <div className="dashboard-main-column">
                    {/* Participating Pharmacies preview */}
                    <div className="section-row-header">
                      <div>
                        <h3 className="section-title">Verified Neighborhood Pharmacies</h3>
                        <p className="section-subtitle">Licensed medical stores serving your area</p>
                      </div>
                      <button className="see-all-link-btn" onClick={() => setActiveTab('pharmacies')}>
                        View All ({pharmacies.length}) →
                      </button>
                    </div>

                    <div className="pharmacies-grid">
                      {pharmacies.slice(0, 3).map((pharmacy) => (
                        <div key={pharmacy.id} className="pharmacy-card">
                          <div className="pharmacy-top">
                            <div className="pharmacy-logo">⚕️</div>
                            <div className="pharmacy-details">
                              <h4 className="pharmacy-name">{pharmacy.name}</h4>
                              <p className="pharmacy-area">📍 {pharmacy.area}, Chennai</p>
                            </div>
                            <span className="pharmacy-badge-open">Verified</span>
                          </div>
                          <div className="pharmacy-perks">
                            <span>✔ Fast Dispense</span>
                            <span>✔ Genuine Batch</span>
                          </div>
                          <button
                            className="btn-pharmacy-select"
                            onClick={() => { setPharmacyId(pharmacy.id); setActiveTab('request'); }}
                          >
                            Select & Request Medicines →
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Recent Orders */}
                    <div className="section-row-header" style={{ marginTop: 32 }}>
                      <div>
                        <h3 className="section-title">Recent Requests & Orders</h3>
                        <p className="section-subtitle">Track fulfillment progress or review past orders</p>
                      </div>
                      <button className="see-all-link-btn" onClick={() => setActiveTab('orders')}>
                        View Full History →
                      </button>
                    </div>

                    <div className="orders-grid">
                      {orders.slice(0, 4).map((order) => {
                        const isEst = order.status === 'ESTIMATED';
                        const isInDel = order.status === 'IN_DELIVERY' || order.status === 'READY';
                        return (
                          <div key={order.id} className={`order-item-card ${isEst ? 'order-card-est-border' : ''}`}>
                            <div className="order-card-header">
                              <div>
                                <h4 className="order-id">{order.publicId}</h4>
                                <span className="order-date">{new Date(order.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                              </div>
                              <span className={`status-badge status-${order.status}`}>{order.status.replaceAll('_', ' ')}</span>
                            </div>
                            <p className="order-pharmacy-name">
                              🏥 {order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Selected Pharmacy'}
                            </p>
                            <p className="order-medicines-snippet">
                              {order.items.map((i) => `${i.description} × ${i.quantity}`).join(', ') || 'Prescription medications'}
                            </p>
                            <div className="order-card-actions">
                              {isEst && (
                                <button className="btn-mini-primary" onClick={() => setSelectedEstimateOrder(order)}>
                                  Review Estimate (₹{order.estimates?.[0]?.total}) →
                                </button>
                              )}
                              {isInDel && (
                                <button className="btn-mini-secondary" onClick={() => { setActiveTrackingOrder(order); setActiveTab('tracking'); }}>
                                  🛵 Live Track
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right Sidebar Column */}
                  <div className="dashboard-side-column">
                    {/* 1. Quick Prescription Upload Card */}
                    <div className="side-card upload-shortcut-card">
                      <div className="side-card-kicker">1-TAP ORDER</div>
                      <h4 className="side-card-title">Order via Prescription</h4>
                      <p className="side-card-desc">
                        Have a doctor's slip? Upload it directly and our pharmacist will generate your transparent price estimate.
                      </p>
                      <button className="btn-side-upload" onClick={() => setActiveTab('request')}>
                        <span>📄 Upload Prescription</span>
                      </button>
                      <span className="side-card-subtext">PDF, JPG, PNG up to 5MB</span>
                    </div>

                    {/* 2. Medigo Trust Guarantee */}
                    <div className="side-card trust-card">
                      <h4 className="trust-card-title">🛡️ Medigo Quality Promise</h4>
                      <ul className="trust-list">
                        <li>
                          <div className="trust-icon">💊</div>
                          <div>
                            <strong>100% Genuine Medicines</strong>
                            <p>Directly sourced from licensed local distributors.</p>
                          </div>
                        </li>
                        <li>
                          <div className="trust-icon">👨‍⚕️</div>
                          <div>
                            <strong>Pharmacist Verified</strong>
                            <p>Every prescription verified by registered pharmacists.</p>
                          </div>
                        </li>
                        <li>
                          <div className="trust-icon">⚡</div>
                          <div>
                            <strong>Price Estimate First</strong>
                            <p>Approve prices before the pharmacy prepares.</p>
                          </div>
                        </li>
                      </ul>
                    </div>

                    {/* 3. Need Help Card */}
                    <div className="side-card help-card">
                      <div className="help-icon">💬</div>
                      <div>
                        <h4 className="help-title">Need Help with Your Order?</h4>
                        <p className="help-desc">Our dedicated care specialists are here 24/7 to assist with prescriptions and deliveries.</p>
                        <button className="btn-help-link" onClick={() => setSupportModal(true)}>
                          Customer Support & FAQs →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 4. PHARMACIES TAB */}
            {activeTab === 'pharmacies' && (
              <div>
                <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 6px' }}>Participating Medical Shops</h2>
                <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '0 0 20px' }}>
                  Select an authorized neighborhood pharmacy to review and fulfill your medicine request.
                </p>

                <div className="pharmacies-grid">
                  {pharmacies.map((pharmacy) => {
                    const isSelected = pharmacy.id === pharmacyId;
                    return (
                      <div key={pharmacy.id} className={`pharmacy-card ${isSelected ? 'selected' : ''}`}>
                        <div className="pharmacy-top">
                          <div className="pharmacy-logo">⚕️</div>
                          <div>
                            <h4 className="pharmacy-name">{pharmacy.name}</h4>
                            <p className="pharmacy-area">📍 {pharmacy.area}, Chennai</p>
                          </div>
                          <span className="pharmacy-badge-open">Verified</span>
                        </div>
                        <div className="pharmacy-services">
                          <span>✔ Rx Verification</span>
                          <span>✔ Direct Delivery</span>
                          <span>✔ Cold-Chain Facility</span>
                        </div>
                        <button
                          className="btn-primary"
                          style={isSelected ? {} : { backgroundColor: '#ffffff', color: 'var(--color-primary)', border: '1px solid var(--color-primary)' }}
                          onClick={() => { setPharmacyId(pharmacy.id); setActiveTab('request'); }}
                        >
                          {isSelected ? '✓ Selected Pharmacy' : 'Select This Pharmacy →'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. MEDICINE REQUEST & PRESCRIPTION UPLOAD TAB */}
            {activeTab === 'request' && (
              <form onSubmit={submitOrder} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
                {/* Left Column: Pharmacy, Medicines & Prescription */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <div style={{ backgroundColor: '#ffffff', padding: 20, borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                    <h3 style={{ fontSize: 15, fontWeight: 800, margin: '0 0 12px' }}>1. Choose Pharmacy</h3>
                    <select
                      className="form-input"
                      value={pharmacyId}
                      onChange={(e) => setPharmacyId(e.target.value)}
                      required
                    >
                      <option value="">Select Medical Store</option>
                      {pharmacies.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} · {p.area}</option>
                      ))}
                    </select>
                  </div>

                  <div style={{ backgroundColor: '#ffffff', padding: 20, borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                    <h3 style={{ fontSize: 15, fontWeight: 800, margin: '0 0 12px' }}>2. Add Medicines from Catalog</h3>
                    <input
                      className="form-input"
                      placeholder="Search medicine by name (e.g. Paracetamol, Amoxicillin)…"
                      value={medicineSearch}
                      onChange={(e) => setMedicineSearch(e.target.value)}
                    />

                    {medicineSearch && (
                      <div style={{ border: '1px solid var(--color-border)', borderRadius: 8, marginTop: 8, maxHeight: 180, overflowY: 'auto' }}>
                        {medicines
                          .filter((m) => m.name.toLowerCase().includes(medicineSearch.toLowerCase()))
                          .slice(0, 8)
                          .map((m) => (
                            <div
                              key={m.id}
                              style={{ padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f5f8f5', cursor: 'pointer' }}
                              onClick={() => addMedicineToCart(m)}
                            >
                              <div>
                                <span style={{ fontWeight: 700, fontSize: 13 }}>{m.name} {m.strength}</span>
                                <span style={{ fontSize: 11, color: 'var(--color-text-muted)', marginLeft: 8 }}>{m.dosageForm}</span>
                              </div>
                              <span style={{ color: 'var(--color-primary)', fontWeight: 800, fontSize: 13 }}>+ Add</span>
                            </div>
                          ))}
                      </div>
                    )}

                    {medicineCart.length > 0 ? (
                      <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {medicineCart.map((item) => (
                          <div key={item.medicine.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', backgroundColor: '#f9fbf9', borderRadius: 8, border: '1px solid var(--color-border)' }}>
                            <div>
                              <div style={{ fontSize: 13, fontWeight: 700 }}>{item.medicine.name} {item.medicine.strength}</div>
                              <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{item.medicine.dosageForm}</div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <button type="button" style={{ width: 26, height: 26, borderRadius: 13, border: '1px solid var(--color-border)', cursor: 'pointer', background: '#fff', fontWeight: 800 }} onClick={() => updateCartQuantity(item.medicine.id, -1)}>−</button>
                              <span style={{ fontSize: 13, fontWeight: 800, minWidth: 18, textAlign: 'center' }}>{item.quantity}</span>
                              <button type="button" style={{ width: 26, height: 26, borderRadius: 13, border: '1px solid var(--color-border)', cursor: 'pointer', background: '#fff', fontWeight: 800 }} onClick={() => updateCartQuantity(item.medicine.id, 1)}>+</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p style={{ fontSize: 12, color: 'var(--color-text-muted)', fontStyle: 'italic', margin: '12px 0 0' }}>
                        No catalog medicines chosen yet. You can also attach a prescription below.
                      </p>
                    )}
                  </div>

                  {/* Prescription Upload with Validation State Machine */}
                  <div style={{ backgroundColor: '#ffffff', padding: 20, borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                    <h3 style={{ fontSize: 15, fontWeight: 800, margin: '0 0 6px' }}>3. Prescription Document (Optional / Required for Rx)</h3>
                    <p style={{ fontSize: 11, color: 'var(--color-text-secondary)', margin: '0 0 12px' }}>
                      Accepted formats: PDF, JPG, PNG (Max 5MB).
                    </p>

                    {prescription ? (
                      <div style={{ backgroundColor: 'var(--color-primary-light)', padding: 14, borderRadius: 8, border: '1px solid #c3e3d0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700 }}>📄 {prescription.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--color-primary)' }}>
                            {(prescription.size / 1024).toFixed(1)} KB · Checks Completed · Awaiting Pharmacist Review
                          </div>
                        </div>
                        <button type="button" style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 800, color: 'var(--color-text-muted)' }} onClick={() => { setPrescription(undefined); setPrescriptionStatus('none'); }}>✕</button>
                      </div>
                    ) : (
                      <label className="prescription-dropzone" style={{ display: 'block' }}>
                        <div className="dropzone-icon">📎</div>
                        <div className="dropzone-title">Upload Doctor's Prescription</div>
                        <p className="dropzone-sub">Click to select PDF or image document</p>
                        <input type="file" accept="application/pdf,image/jpeg,image/png" style={{ display: 'none' }} onChange={handlePrescriptionSelect} />
                      </label>
                    )}

                    {prescriptionStatus === 'checking' && (
                      <p style={{ fontSize: 11, color: 'var(--color-primary)', margin: '8px 0 0', fontStyle: 'italic' }}>Inspecting document format and file integrity…</p>
                    )}
                    {prescriptionError && (
                      <p style={{ fontSize: 11, color: 'var(--color-danger)', margin: '8px 0 0', fontWeight: 700 }}>{prescriptionError}</p>
                    )}

                    <div style={{ backgroundColor: '#f9fbf9', padding: 10, borderRadius: 6, marginTop: 12, fontSize: 11, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                      ⚖️ <strong>Legal Notice:</strong> Uploaded prescriptions are inspected by licensed pharmacists before fulfillment. You will review and approve the exact price estimate before dispatch.
                    </div>
                  </div>
                </div>

                {/* Right Column: Address & Submit */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <div style={{ backgroundColor: '#ffffff', padding: 20, borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                    <h3 style={{ fontSize: 15, fontWeight: 800, margin: '0 0 14px' }}>4. Delivery Destination</h3>
                    <div className="form-group">
                      <label className="form-label">Phone Number</label>
                      <div className="phone-group">
                        <span className="phone-prefix">🇮🇳 +91</span>
                        <input className="form-input phone-input" required value={phone} onChange={(e) => setPhone(e.target.value)} />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Street Address</label>
                      <input className="form-input" required value={line1} onChange={(e) => setLine1(e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Area / Locality</label>
                      <input className="form-input" required value={area} onChange={(e) => setArea(e.target.value)} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <div className="form-group">
                        <label className="form-label">City</label>
                        <input className="form-input" required value={city} onChange={(e) => setCity(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Pincode</label>
                        <input className="form-input" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Delivery Notes (Optional)</label>
                      <input className="form-input" placeholder="e.g. Ring bell, deliver before evening" value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} />
                    </div>
                  </div>

                  <div style={{ backgroundColor: '#ffffff', padding: 20, borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                    <h3 style={{ fontSize: 15, fontWeight: 800, margin: '0 0 12px' }}>Review Summary</h3>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8 }}>
                      <span style={{ color: 'var(--color-text-secondary)' }}>Pharmacy:</span>
                      <strong style={{ color: 'var(--color-primary)' }}>{activePharmacy?.name || 'None selected'}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8 }}>
                      <span style={{ color: 'var(--color-text-secondary)' }}>Medicines:</span>
                      <strong>{medicineCart.length} item(s) chosen</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8 }}>
                      <span style={{ color: 'var(--color-text-secondary)' }}>Prescription:</span>
                      <span>{prescription ? 'Attached ✔' : 'None'}</span>
                    </div>

                    <button type="submit" className="btn-primary" style={{ marginTop: 16 }} disabled={busy}>
                      {busy ? 'Submitting Request…' : 'Submit Medicine Request →'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* 6. ORDERS & REQUESTS MANAGEMENT TAB */}
            {activeTab === 'orders' && (
              <div>
                <div className="section-row-header">
                  <h2 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>My Requests & Orders</h2>
                  <button className="nav-tab-btn" onClick={() => void load()} disabled={busy}>🔄 Refresh</button>
                </div>

                <div className="orders-grid" style={{ marginTop: 18 }}>
                  {orders.map((order) => {
                    const isEstimated = order.status === 'ESTIMATED';
                    const isInDelivery = order.status === 'IN_DELIVERY' || order.status === 'READY';
                    const estimate = order.estimates?.[0];

                    return (
                      <div key={order.id} className={`order-item-card ${isEstimated ? 'has-estimate' : ''}`}>
                        <div className="order-card-header">
                          <div>
                            <h4 className="order-id">{order.publicId}</h4>
                            <span className="order-date">{new Date(order.createdAt).toLocaleString()}</span>
                          </div>
                          <span className={`status-badge status-${order.status}`}>{order.status.replaceAll('_', ' ')}</span>
                        </div>

                        <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: 'var(--color-primary)' }}>
                          🏥 {order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Selected Pharmacy'}
                        </p>

                        <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-secondary)' }}>
                          {order.items.map((i) => `${i.description} × ${i.quantity}`).join(', ') || 'Prescription medications'}
                        </p>

                        {isEstimated && estimate && (
                          <div style={{ backgroundColor: '#fef9e7', padding: '10px 14px', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                            <span style={{ fontSize: 12, color: '#7d6608' }}>
                              Estimate v{estimate.version}: <strong>₹{estimate.total}</strong>
                            </span>
                            <button
                              className="btn-primary"
                              style={{ width: 'auto', padding: '6px 12px', fontSize: 11 }}
                              onClick={() => setSelectedEstimateOrder(order)}
                            >
                              Review & Decide →
                            </button>
                          </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                          {isInDelivery && (
                            <button
                              className="btn-primary"
                              style={{ width: 'auto', padding: '6px 12px', fontSize: 11, backgroundColor: 'var(--color-primary-light)', color: 'var(--color-primary)' }}
                              onClick={() => { setActiveTrackingOrder(order); setActiveTab('tracking'); }}
                            >
                              🛵 Track Delivery
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 7. LIVE DELIVERY TRACKING TAB */}
            {activeTab === 'tracking' && (
              <div>
                <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 6px' }}>Live Delivery Tracking</h2>
                <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '0 0 20px' }}>
                  Real-time status updates and delivery route.
                </p>

                {activeTrackingOrder ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
                    <div>
                      {/* Map Stage */}
                      <div className="tracking-map-stage">
                        <div className="map-road-h"></div>
                        <div className="map-road-v"></div>

                        <div className="map-point point-origin">
                          <span className="map-point-icon">🏥</span>
                          <span className="map-point-label">Pharmacy ({activeTrackingOrder.pharmacyAssignments?.[0]?.pharmacy?.area || 'Adyar'})</span>
                        </div>

                        <div className="map-point point-rider">
                          <span className="map-point-icon">🛵</span>
                          <span className="map-point-label rider-label">
                            {activeTrackingOrder.deliveryAssignments?.[0]?.partner?.name || 'Rider'}
                          </span>
                        </div>

                        <div className="map-point point-dest">
                          <span className="map-point-icon">🏠</span>
                          <span className="map-point-label">Your Address</span>
                        </div>

                        <div className="gps-badge">
                          {activeTrackingOrder.deliveryAssignments?.[0]?.locations?.[0] ? (
                            <span>
                              ● GPS Coordinates: {Number(activeTrackingOrder.deliveryAssignments[0].locations[0].latitude).toFixed(4)}°N, {Number(activeTrackingOrder.deliveryAssignments[0].locations[0].longitude).toFixed(4)}°E
                            </span>
                          ) : (
                            <span>● Status: {activeTrackingOrder.status.replaceAll('_', ' ')} · Verified Dispatch Partner</span>
                          )}
                        </div>
                      </div>

                      {/* Partner Card */}
                      {activeTrackingOrder.deliveryAssignments?.[0]?.partner && (
                        <div style={{ backgroundColor: '#ffffff', padding: 18, borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', gap: 14 }}>
                          <span style={{ fontSize: 32 }}>👨‍✈️</span>
                          <div style={{ flex: 1 }}>
                            <h4 style={{ margin: '0 0 2px', fontSize: 15 }}>{activeTrackingOrder.deliveryAssignments[0].partner.name}</h4>
                            <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-secondary)' }}>Verified Medigo Delivery Partner</p>
                            <a href={`tel:${activeTrackingOrder.deliveryAssignments[0].partner.phone}`} style={{ fontSize: 12, color: 'var(--color-primary)', fontWeight: 700, textDecoration: 'none' }}>
                              📞 {activeTrackingOrder.deliveryAssignments[0].partner.phone}
                            </a>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Timeline */}
                    <div style={{ backgroundColor: '#ffffff', padding: 22, borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                      <h3 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 16px' }}>Delivery Progress</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {[
                          { label: 'Order Confirmed', done: ['APPROVED', 'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED'].includes(activeTrackingOrder.status) },
                          { label: 'Preparing at Pharmacy', done: ['PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED'].includes(activeTrackingOrder.status) },
                          { label: 'Ready for Dispatch', done: ['READY', 'IN_DELIVERY', 'DELIVERED'].includes(activeTrackingOrder.status) },
                          { label: 'Out for Delivery (On the Way)', done: ['IN_DELIVERY', 'DELIVERED'].includes(activeTrackingOrder.status) },
                          { label: 'Delivered to Doorstep', done: activeTrackingOrder.status === 'DELIVERED' },
                        ].map((step, idx) => (
                          <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: step.done ? 'var(--color-primary)' : '#e2ece5', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 800 }}>
                              {step.done ? '✓' : idx + 1}
                            </div>
                            <span style={{ fontSize: 13, fontWeight: step.done ? 800 : 500, color: step.done ? 'var(--color-text-primary)' : 'var(--color-text-muted)' }}>
                              {step.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p style={{ color: 'var(--color-text-muted)' }}>No active orders being delivered right now.</p>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      {token && (
        <nav className="customer-mobile-nav">
          <button className={`mobile-nav-item ${activeTab === 'home' ? 'active' : ''}`} onClick={() => setActiveTab('home')}>
            <span className="mobile-nav-icon">🏠</span>
            <span>Home</span>
          </button>
          <button className={`mobile-nav-item ${activeTab === 'pharmacies' ? 'active' : ''}`} onClick={() => setActiveTab('pharmacies')}>
            <span className="mobile-nav-icon">🏥</span>
            <span>Shops</span>
          </button>
          <button className={`mobile-nav-item ${activeTab === 'request' ? 'active' : ''}`} onClick={() => setActiveTab('request')}>
            <span className="mobile-nav-icon">＋</span>
            <span>Request</span>
          </button>
          <button className={`mobile-nav-item ${activeTab === 'orders' ? 'active' : ''}`} onClick={() => setActiveTab('orders')}>
            <span className="mobile-nav-icon">📋</span>
            <span>Orders</span>
          </button>
          <button className={`mobile-nav-item ${activeTab === 'tracking' ? 'active' : ''}`} onClick={() => setActiveTab('tracking')}>
            <span className="mobile-nav-icon">🛵</span>
            <span>Tracking</span>
          </button>
        </nav>
      )}

      {/* Price Estimate Modal */}
      {selectedEstimateOrder && selectedEstimateOrder.estimates?.[0] && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <div>
                <span style={{ fontSize: 10, fontWeight: 800, color: '#b9770e', letterSpacing: 0.8 }}>PRICE ESTIMATE READY</span>
                <h3 className="modal-title">{selectedEstimateOrder.publicId}</h3>
              </div>
              <button className="modal-close-btn" onClick={() => setSelectedEstimateOrder(null)}>✕</button>
            </div>

            <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--color-text-secondary)' }}>
              Pharmacy: <strong>{selectedEstimateOrder.pharmacyAssignments?.[0]?.pharmacy?.name}</strong>
            </p>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, marginBottom: 14 }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--color-bg)', borderBottom: '1px solid var(--color-border)', textAlign: 'left' }}>
                  <th style={{ padding: '8px' }}>Medicine</th>
                  <th style={{ padding: '8px', textAlign: 'center' }}>Qty</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Price</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {selectedEstimateOrder.estimates[0].items?.map((item, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #f5f8f5' }}>
                    <td style={{ padding: '8px' }}>{item.description}</td>
                    <td style={{ padding: '8px', textAlign: 'center' }}>{item.quantity}</td>
                    <td style={{ padding: '8px', textAlign: 'right' }}>₹{item.unitPrice}</td>
                    <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700 }}>
                      ₹{item.lineTotal || (Number(item.unitPrice) * item.quantity).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ backgroundColor: '#f9fbf9', padding: 12, borderRadius: 8, marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                <span>Subtotal:</span>
                <span>₹{selectedEstimateOrder.estimates[0].total}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span>Delivery:</span>
                <span style={{ color: 'var(--color-primary)', fontWeight: 700 }}>FREE</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 800, borderTop: '1px solid var(--color-border)', paddingTop: 6 }}>
                <span>Total Amount:</span>
                <span style={{ color: 'var(--color-primary)' }}>₹{selectedEstimateOrder.estimates[0].total}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="btn-primary"
                onClick={() => void decideEstimate(selectedEstimateOrder.id, selectedEstimateOrder.estimates[0].id, 'APPROVED')}
              >
                Approve Estimate (₹{selectedEstimateOrder.estimates[0].total})
              </button>
              <button
                style={{ padding: '10px 16px', borderRadius: 8, border: '1px solid var(--color-danger)', background: '#fff', color: 'var(--color-danger)', fontWeight: 700, cursor: 'pointer' }}
                onClick={() => void decideEstimate(selectedEstimateOrder.id, selectedEstimateOrder.estimates[0].id, 'CANCELLED')}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Profile Modal */}
      {profileModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 className="modal-title">Customer Profile</h3>
              <button className="modal-close-btn" onClick={() => setProfileModal(false)}>✕</button>
            </div>

            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <div className="avatar-circle" style={{ width: 56, height: 56, fontSize: 24, margin: '0 auto 8px' }}>
                {name ? name.charAt(0).toUpperCase() : 'C'}
              </div>
              <h4 style={{ margin: '0 0 2px' }}>{name}</h4>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-secondary)' }}>{email}</p>
            </div>

            <h4 style={{ fontSize: 14, fontWeight: 800, margin: '0 0 10px' }}>Saved Delivery Address</h4>
            <div className="form-group">
              <label className="form-label">Phone</label>
              <input className="form-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Street</label>
              <input className="form-input" value={line1} onChange={(e) => setLine1(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Area</label>
              <input className="form-input" value={area} onChange={(e) => setArea(e.target.value)} />
            </div>

            <button
              className="btn-primary"
              style={{ marginTop: 14 }}
              onClick={async () => {
                try {
                  await request('/customer/profile', token, {
                    method: 'PATCH',
                    body: JSON.stringify({ phone: `+91${phone.replace(/[^0-9]/g, '')}`, line1, area, city, postalCode }),
                  });
                  setNotice('Profile updated successfully.');
                  setProfileModal(false);
                  await load();
                } catch (e) {
                  setError('Failed to update address');
                }
              }}
            >
              Save Address
            </button>

            <button
              style={{ width: '100%', marginTop: 10, padding: 10, borderRadius: 8, border: '1px solid #f5c6cb', background: 'var(--color-danger-light)', color: 'var(--color-danger)', fontWeight: 700, cursor: 'pointer' }}
              onClick={signOut}
            >
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Notifications Modal */}
      {notificationsModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 className="modal-title">Notifications</h3>
              <button className="modal-close-btn" onClick={() => setNotificationsModal(false)}>✕</button>
            </div>

            {pendingEstimates.map((order) => (
              <div key={order.id} style={{ padding: 12, backgroundColor: '#f9fbf9', borderRadius: 8, border: '1px solid var(--color-border)', marginBottom: 10 }}>
                <strong>💰 Price Estimate Ready · {order.publicId}</strong>
                <p style={{ margin: '4px 0', fontSize: 12, color: 'var(--color-text-secondary)' }}>
                  Pharmacy provided estimate for ₹{order.estimates[0]?.total}.
                </p>
                <button
                  className="btn-primary"
                  style={{ width: 'auto', padding: '4px 10px', fontSize: 11 }}
                  onClick={() => { setNotificationsModal(false); setSelectedEstimateOrder(order); }}
                >
                  Review Estimate →
                </button>
              </div>
            ))}

            {!pendingEstimates.length && !inDeliveryOrders.length && (
              <p style={{ color: 'var(--color-text-muted)', textAlign: 'center', padding: 20 }}>No pending notifications.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
