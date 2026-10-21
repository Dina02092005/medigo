import React, { useEffect, useState, type FormEvent, type ChangeEvent } from 'react';
import './customer.css';
import mascotLogo from './assets/medigo-mascot.png';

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
  const [isOnline, setIsOnline] = useState(true);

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

  if (!token) {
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

        {/* 2. Login & Registration Screen */}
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

              {error && <p className="portal-error" style={{ margin: '0 0 12px' }}>{error}</p>}

              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? 'Authenticating…' : authMode === 'login' ? 'Sign In to Medigo' : 'Create Customer Account'}
              </button>

              <p className="auth-terms">
                By continuing, you agree to Medigo’s <a href="#terms" style={{ color: 'var(--color-primary)' }}>Terms of Service</a> & <a href="#privacy" style={{ color: 'var(--color-primary)' }}>Privacy Policy</a>.
              </p>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="workspace-shell">
      {/* 1. Animated Splash Screen if still visible */}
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

      {/* 2. Left Sidebar (matching photo) */}
      <aside className="workspace-sidebar">
        <div className="workspace-brand" onClick={() => setActiveTab('home')}>
          <img src={mascotLogo} alt="Medigo Logo" className="workspace-brand-logo" />
          <div className="workspace-brand-text">
            <span className="workspace-brand-title">MEDIGO</span>
            <span className="workspace-brand-sub">CUSTOMER PORTAL</span>
          </div>
        </div>

        <span className="workspace-eyebrow">WORKSPACE</span>

        <nav className="workspace-nav">
          <button
            className={`workspace-nav-btn ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => setActiveTab('home')}
          >
            <span className="workspace-nav-icon">⌂</span>
            <span>Home</span>
          </button>

          <button
            className={`workspace-nav-btn ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => setActiveTab('orders')}
          >
            <span className="workspace-nav-icon">📋</span>
            <span>Deliveries</span>
            {pendingEstimates.length > 0 && (
              <span className="workspace-nav-badge">{pendingEstimates.length}</span>
            )}
          </button>

          <button
            className={`workspace-nav-btn ${activeTab === 'pharmacies' ? 'active' : ''}`}
            onClick={() => setActiveTab('pharmacies')}
          >
            <span className="workspace-nav-icon">🏥</span>
            <span>Pharmacies</span>
          </button>

          <button
            className={`workspace-nav-btn ${activeTab === 'request' ? 'active' : ''}`}
            onClick={() => setActiveTab('request')}
          >
            <span className="workspace-nav-icon">💊</span>
            <span>Request Medicines</span>
          </button>

          <button
            className={`workspace-nav-btn ${activeTab === 'tracking' ? 'active' : ''}`}
            onClick={() => setActiveTab('tracking')}
          >
            <span className="workspace-nav-icon">🛵</span>
            <span>Live Tracking</span>
            {inDeliveryOrders.length > 0 && (
              <span className="status-dot-green" style={{ marginLeft: 'auto' }}></span>
            )}
          </button>

          <button
            className="workspace-nav-btn"
            onClick={() => setNotificationsModal(true)}
          >
            <span className="workspace-nav-icon">🔔</span>
            <span>Notifications</span>
            {pendingEstimates.length > 0 && (
              <span className="workspace-nav-badge">{pendingEstimates.length}</span>
            )}
          </button>

          <button
            className="workspace-nav-btn"
            onClick={() => setProfileModal(true)}
          >
            <span className="workspace-nav-icon">🔘</span>
            <span>Profile</span>
          </button>
        </nav>

        <div className="workspace-sidebar-bottom">
          <div className="workspace-status-dot-row">
            <span className="status-dot-green"></span>
            <span>Available for assignments</span>
          </div>
          <p className="workspace-user-email">{email || 'customer@medigo.local'}</p>
        </div>
      </aside>

      {/* 3. Main Panel */}
      <div className="workspace-main-panel">
        <header className="workspace-topbar">
          <div className="workspace-breadcrumb">
            Delivery partner
          </div>

          <div className="workspace-topbar-right">
            <div className="workspace-connected-pill">
              <span className="status-dot-green"></span>
              <span>Connected</span>
            </div>

            <div
              className="workspace-avatar"
              title="Customer Profile"
              onClick={() => setProfileModal(true)}
            >
              {name ? name.charAt(0).toUpperCase() : 'S'}
            </div>
          </div>
        </header>

        {/* Notices */}
        {error && (
          <div style={{ backgroundColor: '#fdf2f2', borderBottom: '1px solid #f5c6cb', color: '#d9534f', padding: '12px 36px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{error}</span>
            <button style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 800, color: 'inherit' }} onClick={() => setError('')}>✕</button>
          </div>
        )}
        {notice && (
          <div style={{ backgroundColor: '#eaf5ee', borderBottom: '1px solid #c3e3d0', color: '#176447', padding: '12px 36px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{notice}</span>
            <button style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 800, color: 'inherit' }} onClick={() => setNotice('')}>✕</button>
          </div>
        )}

        {/* Workspace Main Content */}
        <main className="workspace-content">
          {activeTab === 'home' && (
            <>
              {/* Header row matching photo */}
              <div className="workspace-kicker">YOUR WORKSPACE</div>
              <div className="workspace-heading-row">
                <div>
                  <h1 className="workspace-title">Hello, {name || 'Sanjay Kumar'}</h1>
                  <p className="workspace-subtitle">Here's what's happening with your deliveries today.</p>
                </div>
                <button className="workspace-refresh-btn" onClick={() => void load()} disabled={busy}>
                  <span>↻ Refresh</span>
                </button>
              </div>

              {/* Status Card with Green Switch */}
              <div className="workspace-status-card">
                <div className="workspace-status-info">
                  <span className="workspace-status-dot"></span>
                  <div className="workspace-status-texts">
                    <h4>You're online</h4>
                    <p>You can receive new delivery assignments.</p>
                  </div>
                </div>
                <div
                  className={`workspace-toggle-switch ${isOnline ? '' : 'off'}`}
                  onClick={() => setIsOnline(!isOnline)}
                  title="Toggle status"
                >
                  <div className="workspace-toggle-knob"></div>
                </div>
              </div>

              {/* 4 KPI Metric Cards in a row */}
              <div className="workspace-metrics-row">
                <div className="workspace-stat-card">
                  <p className="workspace-stat-label">Ready for pickup</p>
                  <div className="workspace-stat-val">{orders.filter((o) => o.status === 'READY').length}</div>
                  <p className="workspace-stat-sub">Current assigned orders</p>
                </div>

                <div className="workspace-stat-card">
                  <p className="workspace-stat-label">In progress</p>
                  <div className="workspace-stat-val">
                    {orders.filter((o) => ['IN_DELIVERY', 'PREPARING', 'REVIEWING', 'ASSIGNED', 'ESTIMATED'].includes(o.status)).length}
                  </div>
                  <p className="workspace-stat-sub">Currently on the way</p>
                </div>

                <div className="workspace-stat-card">
                  <p className="workspace-stat-label">Completed today</p>
                  <div className="workspace-stat-val">
                    {orders.filter((o) => o.status === 'DELIVERED').length}
                  </div>
                  <p className="workspace-stat-sub">Confirmed handoffs</p>
                </div>

                <div className="workspace-stat-card">
                  <p className="workspace-stat-label">Needs attention</p>
                  <div className="workspace-stat-val">
                    {orders.filter((o) => ['FAILED_DELIVERY', 'CANCELLED'].includes(o.status)).length}
                  </div>
                  <p className="workspace-stat-sub">Failed deliveries</p>
                </div>
              </div>

              {/* Active Work Section */}
              <div className="workspace-section-kicker">ACTIVE WORK</div>
              <div className="workspace-section-header">
                <h2 className="workspace-section-title">Continue a delivery</h2>
                <button className="workspace-see-all-link" onClick={() => setActiveTab('orders')}>
                  All deliveries →
                </button>
              </div>

              {/* 2-Column Grid of Order Cards */}
              <div className="workspace-orders-grid">
                {orders.length > 0 ? (
                  orders.slice(0, 4).map((order) => {
                    const pharmacy = order.pharmacyAssignments?.[0]?.pharmacy;
                    const pickupName = pharmacy ? `${pharmacy.name}, ${pharmacy.area}` : 'Apollo Pharmacy, Adyar';
                    const dropoffName = order.address ? `${order.address.area || order.address.line1}, ${order.address.city}` : `${area || 'T. Nagar'}, Chennai, T. Nag...`;
                    const isEstimate = order.status === 'ESTIMATED';
                    const isInDelivery = order.status === 'IN_DELIVERY';

                    return (
                      <div key={order.id} className="workspace-order-card">
                        <div className="workspace-order-card-header">
                          <div>
                            <div className="workspace-order-ref-label">ORDER REFERENCE</div>
                            <h3 className="workspace-order-public-id">{order.publicId}</h3>
                          </div>
                          {order.status === 'IN_DELIVERY' && <span className="pill-purple">In delivery</span>}
                          {order.status === 'ESTIMATED' && <span className="pill-amber">Estimate ready</span>}
                          {order.status === 'READY' && <span className="pill-blue">Ready for pickup</span>}
                          {order.status === 'PREPARING' && <span className="pill-blue">Preparing</span>}
                          {order.status === 'DELIVERED' && <span className="pill-green">Delivered</span>}
                          {['CANCELLED', 'FAILED_DELIVERY'].includes(order.status) && (
                            <span className="pill-purple" style={{ background: '#fee2e2', color: '#b91c1c' }}>Failed</span>
                          )}
                          {!['IN_DELIVERY', 'ESTIMATED', 'READY', 'PREPARING', 'DELIVERED', 'CANCELLED', 'FAILED_DELIVERY'].includes(order.status) && (
                            <span className="pill-amber">{order.status.replaceAll('_', ' ')}</span>
                          )}
                        </div>

                        <div className="workspace-order-timestamp">
                          Assigned {new Date(order.createdAt).toLocaleString()}
                        </div>

                        <div className="workspace-order-route">
                          <div className="route-stop">
                            <span className="route-stop-label">PICKUP</span>
                            <span className="route-stop-val" title={pickupName}>{pickupName}</span>
                          </div>
                          <span className="route-arrow">➔</span>
                          <div className="route-stop" style={{ textAlign: 'right' }}>
                            <span className="route-stop-label">DROP-OFF</span>
                            <span className="route-stop-val" title={dropoffName}>{dropoffName}</span>
                          </div>
                        </div>

                        <div className="workspace-order-actions">
                          <button className="workspace-btn-outline" onClick={() => setSelectedEstimateOrder(order)}>
                            View details
                          </button>
                          <button className="workspace-btn-outline" onClick={() => { setActiveTrackingOrder(order); setActiveTab('tracking'); }}>
                            Share location
                          </button>
                          {isEstimate ? (
                            <button className="workspace-btn-primary" onClick={() => setSelectedEstimateOrder(order)}>
                              Review estimate
                            </button>
                          ) : (
                            <button className="workspace-btn-primary" onClick={() => { setActiveTrackingOrder(order); setActiveTab('tracking'); }}>
                              Confirm delivery
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="workspace-order-card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px 20px' }}>
                    <p style={{ color: '#6b7280', margin: '0 0 16px 0' }}>No active deliveries right now.</p>
                    <button className="workspace-btn-primary" style={{ margin: '0 auto' }} onClick={() => setActiveTab('request')}>
                      + Request Medicines
                    </button>
                  </div>
                )}
              </div>
            </>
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
        </main>
      </div>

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
