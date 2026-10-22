import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import '../portals.css';

type Session = { accessToken: string; user: { id: string; email: string; role: string } };
type Order = { id: string; publicId: string; status: string; createdAt: string; updatedAt: string; customer?: { name?: string; phone?: string }; address?: { line1: string; area: string; city: string }; pharmacyAssignments?: Array<{ assignedAt: string; pharmacy?: { name: string; area: string } }>; deliveryAssignments?: Array<{ assignedAt: string; status: string }> };
type Profile = { id: string; name: string; phone: string; email: string; active: boolean; available: boolean };
type Tab = 'home' | 'deliveries' | 'history' | 'notifications' | 'profile';

const apiUrl = '/api';
const deliveryBasePath = '/delivery/';
const tabs: Tab[] = ['home', 'deliveries', 'history', 'notifications', 'profile'];
const mascotLogo = new URL('../assets/medigo-mascot.png', import.meta.url).href;
const tokenKey = 'medigo-delivery-web-token';
const statusLabel = (status: string) => status.replaceAll('_', ' ').toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
const terminalStatuses = ['DELIVERED', 'FAILED_DELIVERY', 'CANCELLED'];

function tabFromPath(pathname: string): Tab {
  const route = pathname.startsWith(deliveryBasePath)
    ? pathname.slice(deliveryBasePath.length).replace(/\/+$/, '')
    : '';
  return tabs.includes(route as Tab) ? route as Tab : 'home';
}

function isDeliveryPath(pathname: string): boolean {
  return pathname === deliveryBasePath
    || tabs.some((tab) => pathname === `${deliveryBasePath}${tab}` || pathname === `${deliveryBasePath}${tab}/`);
}

async function request<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  const response = await fetch(`${apiUrl}${path}`, { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');
  return body as T;
}

export default function DeliveryPortal() {
  const [splashVisible, setSplashVisible] = useState(true);
  const [token, setToken] = useState(() => localStorage.getItem(tokenKey) || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [trackingOrderId, setTrackingOrderId] = useState('');
  const watchId = useRef<number | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tab, setTab] = useState<Tab>(() => tabFromPath(window.location.pathname));
  const [filter, setFilter] = useState<'ALL' | 'READY' | 'IN_DELIVERY' | 'HISTORY'>('ALL');
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyDate, setHistoryDate] = useState('');
  const [historyStatus, setHistoryStatus] = useState('ALL');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const [loading, setLoading] = useState(false);

  useEffect(() => { const timer = window.setTimeout(() => setSplashVisible(false), 1850); return () => window.clearTimeout(timer); }, []);
  useEffect(() => { if (token) { void load(); void request<Profile>('/delivery/profile', token).then(setProfile).catch((cause) => setError(cause.message)); } }, [token]);
  useEffect(() => {
    const restoreTabFromPath = () => {
      const { pathname } = window.location;
      if (!isDeliveryPath(pathname)) {
        window.history.replaceState(null, '', `${deliveryBasePath}home`);
        setTab('home');
      } else {
        setTab(tabFromPath(pathname));
      }
      setSelectedOrderId('');
    };

    window.addEventListener('popstate', restoreTabFromPath);
    if (token && window.location.pathname === deliveryBasePath) {
      window.history.replaceState(null, '', `${deliveryBasePath}home`);
      setTab('home');
    }
    return () => window.removeEventListener('popstate', restoreTabFromPath);
  }, [token]);
  useEffect(() => { const update = () => setOnline(navigator.onLine); window.addEventListener('online', update); window.addEventListener('offline', update); return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); }; }, []);
  useEffect(() => () => { if (watchId.current !== undefined && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current); }, []);

  function navigateTo(nextTab: Tab, replace = false) {
    const method = replace ? 'replaceState' : 'pushState';
    window.history[method](null, '', `${deliveryBasePath}${nextTab}`);
    setTab(nextTab);
    setSelectedOrderId('');
  }

  async function load() {
    setLoading(true); setError('');
    try { const result = await request<{ data: Order[] }>('/orders?page=1&limit=100', token); setOrders(result.data); }
    catch (cause) { if (cause instanceof Error && /expired|invalid session/i.test(cause.message)) void signOut(); setError(cause instanceof Error ? cause.message : 'Could not load assigned deliveries'); }
    finally { setLoading(false); }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const session = await request<Session>('/auth/login', '', { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase(), password }) });
      if (session.user.role !== 'DELIVERY') throw new Error('Sign in with an approved delivery partner account.');
      await request<Profile>('/delivery/profile', session.accessToken);
      localStorage.setItem(tokenKey, session.accessToken);
      if (window.location.pathname === deliveryBasePath) navigateTo('home', true);
      setToken(session.accessToken); setPassword('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign in failed'); }
    finally { setBusy(false); }
  }

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await request<{ pendingApproval: boolean; message: string }>('/auth/signup', '', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          phone: phone.trim(),
          role: 'DELIVERY',
        }),
      });
      setPassword('');
      setAuthMode('login');
      setNotice(result.message || 'Registration submitted. An administrator must approve your account before you can sign in.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  }

  async function setAvailability(available: boolean) {
    if (!profile || busy) return;
    setBusy(true); setError(''); setNotice('');
    try { const result = await request<{ available: boolean }>('/delivery/availability', token, { method: 'PATCH', body: JSON.stringify({ available }) }); setProfile({ ...profile, available: result.available }); setNotice(available ? 'You’re available for new assignments.' : 'You’re offline and won’t receive new assignments.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update availability'); }
    finally { setBusy(false); }
  }

  async function updateStatus(order: Order, status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') {
    const prompt = status === 'IN_DELIVERY' ? `Confirm pickup and start delivery for ${order.publicId}?` : status === 'DELIVERED' ? `Confirm ${order.publicId} has been handed to the customer?` : `Report a delivery issue for ${order.publicId}?`;
    if (!window.confirm(prompt)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await request(`/orders/${order.id}/status`, token, { method: 'POST', body: JSON.stringify({ status, note: status === 'DELIVERED' ? 'Delivery partner confirmed handoff' : undefined }) });
      if (status !== 'IN_DELIVERY' && trackingOrderId) stopTracking();
      setNotice(status === 'IN_DELIVERY' ? 'Delivery started.' : status === 'DELIVERED' ? 'Handoff confirmed by the server.' : 'Delivery issue reported.');
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update delivery status'); }
    finally { setBusy(false); }
  }

  async function decideAssignment(order: Order, decision: 'accept' | 'reject') {
    setBusy(true); setError(''); setNotice('');
    try {
      await request(`/delivery/orders/${order.id}/${decision}`, token, { method: 'POST', body: '{}' });
      setNotice(decision === 'accept' ? `${order.publicId} accepted. Confirm pickup when you reach the pharmacy.` : `${order.publicId} declined.`);
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : `Could not ${decision} this assignment`); }
    finally { setBusy(false); }
  }

  function stopTracking() {
    if (watchId.current !== undefined && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = undefined;
    setTrackingOrderId('');
  }

  function startTracking(order: Order) {
    if (!window.isSecureContext || !navigator.geolocation) { setError('Location sharing needs HTTPS (or localhost) and browser location permission.'); return; }
    if (trackingOrderId) stopTracking();
    setError(''); setNotice('Location sharing is active for this delivery while this page remains open.');
    watchId.current = navigator.geolocation.watchPosition(async (position) => {
      try { await request(`/orders/${order.id}/location`, token, { method: 'POST', body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude }) }); }
      catch (cause) { setError(cause instanceof Error ? cause.message : 'Location update failed'); }
    }, (cause) => setError(cause.message || 'Could not read device location'), { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
    setTrackingOrderId(order.id);
  }

  async function signOut() {
    try { if (token) await request('/auth/logout', token, { method: 'POST', body: '{}' }); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not record sign out'); }
    finally {
      stopTracking();
      localStorage.removeItem(tokenKey);
      setToken('');
      setOrders([]);
      setProfile(null);
      window.history.replaceState(null, '', deliveryBasePath);
      setTab('home');
    }
  }

  const activeOrders = useMemo(() => orders.filter((order) => ['READY', 'IN_DELIVERY'].includes(order.status)), [orders]);
  const selectedOrder = orders.find((order) => order.id === selectedOrderId);
  const visibleOrders = orders.filter((order) => tab === 'history'
    ? terminalStatuses.includes(order.status) && order.publicId.toLowerCase().includes(historyQuery.trim().toLowerCase()) && (!historyDate || order.updatedAt.slice(0, 10) === historyDate) && (historyStatus === 'ALL' || order.status === historyStatus)
    : filter === 'ALL' || (filter === 'HISTORY' ? terminalStatuses.includes(order.status) : order.status === filter));

  if (splashVisible) return <main className="delivery-splash"><img src={mascotLogo} alt="MediGo" /><span className="delivery-splash-lines" /><strong>MEDIGO</strong><span>Your Health, Delivered with Care.</span><i /></main>;
  if (!token) return <main className="delivery-auth"><form className="delivery-auth-card" onSubmit={authMode === 'login' ? signIn : register}>
    <img className="delivery-auth-logo" src={mascotLogo} alt="MediGo" />
    <span className="delivery-eyebrow">DELIVERY PARTNER</span>
    <h1>{authMode === 'login' ? 'Welcome Back' : 'Join MediGo'}</h1>
    <p>{authMode === 'login' ? 'Your next delivery starts here.' : 'Create an account to apply as a delivery partner.'}</p>
    <div className="delivery-auth-toggle" role="group" aria-label="Account access">
      <button type="button" className={authMode === 'login' ? 'active' : ''} aria-pressed={authMode === 'login'} onClick={() => { setAuthMode('login'); setError(''); setNotice(''); }}>Sign in</button>
      <button type="button" className={authMode === 'register' ? 'active' : ''} aria-pressed={authMode === 'register'} onClick={() => { setAuthMode('register'); setError(''); setNotice(''); }}>Register</button>
    </div>
    {authMode === 'register' && <label>Full name<input type="text" autoComplete="name" minLength={2} maxLength={120} required value={name} onChange={(event) => setName(event.target.value)} placeholder="Your full name" /></label>}
    <label>Email address<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
    {authMode === 'register' && <label>Phone number<input type="tel" autoComplete="tel" minLength={7} maxLength={20} pattern="\\+?[0-9 ()-]{7,20}" title="Enter a phone number with 7–20 digits, spaces, parentheses, or hyphens." required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91 98765 43210" /></label>}
    <label>Password<span className="delivery-password-field"><input type={showPassword ? 'text' : 'password'} autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} minLength={8} maxLength={72} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={authMode === 'login' ? 'Enter your password' : 'At least 8 characters'} /><button className="delivery-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? 'Hide' : 'Show'}</button></span></label>
    {error && <p className="delivery-error" role="alert">{error}</p>}
    {notice && <p className="delivery-success" role="status">{notice}</p>}
    <button className="delivery-primary" disabled={busy}>{busy ? (authMode === 'login' ? 'Signing in…' : 'Submitting…') : authMode === 'login' ? 'Sign in' : 'Submit registration'}</button>
    <small>{authMode === 'login' ? 'Use your approved delivery partner account.' : 'Registration requires administrator approval before sign-in.'}</small>
  </form></main>;

  const pickupCount = orders.filter((order) => order.status === 'READY').length;
  const inProgressCount = orders.filter((order) => order.status === 'IN_DELIVERY').length;
  const completedToday = orders.filter((order) => order.status === 'DELIVERED' && new Date(order.updatedAt).toDateString() === new Date().toDateString()).length;
  const attentionCount = orders.filter((order) => order.status === 'FAILED_DELIVERY').length;

  return <div className="delivery-shell">
    <aside className="delivery-sidebar"><div className="delivery-brand"><img src={mascotLogo} alt="" /><span><b>MEDIGO</b><small>DELIVERY PARTNER</small></span></div><p className="delivery-nav-caption">WORKSPACE</p><nav>{tabs.map((item) => <button key={item} className={tab === item ? 'active' : ''} onClick={() => navigateTo(item)}><span>{({ home: '⌂', deliveries: '▣', history: '◷', notifications: '♧', profile: '◉' })[item]}</span>{({ home: 'Home', deliveries: 'Deliveries', history: 'History', notifications: 'Notifications', profile: 'Profile' })[item]}</button>)}</nav><div className="delivery-sidebar-bottom"><span className={`delivery-online-dot ${profile?.available ? 'is-online' : ''}`} />{profile?.available ? 'Available for assignments' : 'Currently offline'}<small>{profile?.email}</small></div></aside>
    <main className="delivery-main"><header className="delivery-topbar"><span>Delivery partner</span><div className="delivery-top-actions"><span className={`delivery-connectivity ${online ? '' : 'is-offline'}`}>{online ? 'Connected' : 'Offline'}</span><button className="delivery-avatar" onClick={() => navigateTo('profile')} aria-label="Open profile">{(profile?.name || 'D').slice(0, 1).toUpperCase()}</button></div></header>
      <div className="delivery-content">
        {error && <p className="delivery-error delivery-message" role="alert">{error}<button onClick={() => void load()}>Retry</button></p>}{notice && <p className="delivery-success delivery-message">{notice}</p>}{!online && <p className="delivery-offline-note">You’re offline. Showing the latest assignments loaded in this session. Actions need a connection.</p>}
        {tab === 'home' && <>
          <div className="delivery-page-heading"><div><span className="delivery-eyebrow">YOUR WORKSPACE</span><h1>Hello, {profile?.name || 'Partner'}</h1><p>Here’s what’s happening with your deliveries today.</p></div><button className="delivery-secondary" onClick={() => void load()} disabled={loading}>↻ &nbsp;Refresh</button></div>
          <section className="delivery-availability"><div><span className={`delivery-online-dot ${profile?.available ? 'is-online' : ''}`} /><div><b>{profile?.available ? 'You’re online' : 'You’re offline'}</b><small>{profile?.available ? 'You can receive new delivery assignments.' : 'You won’t receive new assignments while offline.'}</small></div></div><button className={profile?.available ? 'delivery-toggle is-on' : 'delivery-toggle'} aria-label="Toggle availability" aria-pressed={!!profile?.available} disabled={busy || !profile?.active} onClick={() => void setAvailability(!profile?.available)}><i /></button></section>
          <div className="delivery-stats">{[[pickupCount, 'Ready for pickup', 'Current assigned orders'], [inProgressCount, 'In progress', 'Currently on the way'], [completedToday, 'Completed today', 'Confirmed handoffs'], [attentionCount, 'Needs attention', 'Failed deliveries']].map(([value, label, hint]) => <article key={String(label)} className="delivery-stat"><span>{label}</span><strong>{loading ? '—' : value}</strong><small>{hint}</small></article>)}</div>
          <section className="delivery-panel"><div className="delivery-panel-heading"><div><span className="delivery-eyebrow">ACTIVE WORK</span><h2>Continue a delivery</h2></div><button className="delivery-text-button" onClick={() => navigateTo('deliveries')}>All deliveries →</button></div>{loading && !orders.length ? <div className="delivery-empty">Loading your assignments…</div> : activeOrders.length ? <div className="delivery-order-list">{activeOrders.slice(0, 2).map((order) => <OrderCard key={order.id} order={order} busy={busy} tracking={trackingOrderId === order.id} onOpen={() => setSelectedOrderId(order.id)} onStatus={updateStatus} onTrack={startTracking} onDecision={decideAssignment} />)}</div> : <div className="delivery-empty"><span>✓</span><b>No active deliveries</b><p>New assignments will appear here when available.</p><button className="delivery-secondary" onClick={() => void load()}>Refresh assignments</button></div>}</section>
        </>}
        {tab === 'deliveries' && <><div className="delivery-page-heading"><div><span className="delivery-eyebrow">ASSIGNMENTS</span><h1>My deliveries</h1><p>Pickup, progress, and handoff details for your assigned orders.</p></div><button className="delivery-secondary" onClick={() => void load()} disabled={loading}>↻ &nbsp;Refresh</button></div><div className="delivery-filter-row">{(['ALL', 'READY', 'IN_DELIVERY'] as const).map((item) => <button key={item} className={filter === item ? 'selected' : ''} onClick={() => setFilter(item)}>{item === 'ALL' ? 'All' : item === 'READY' ? 'Ready for pickup' : 'In progress'}</button>)}</div>{loading && !orders.length ? <div className="delivery-empty">Loading assignments…</div> : visibleOrders.length ? <div className="delivery-order-list">{visibleOrders.map((order) => <OrderCard key={order.id} order={order} busy={busy} tracking={trackingOrderId === order.id} onOpen={() => setSelectedOrderId(order.id)} onStatus={updateStatus} onTrack={startTracking} onDecision={decideAssignment} />)}</div> : <Empty title="No assignments in this view" copy="Assigned delivery work will appear here when available." onRetry={() => void load()} />}</>}
        {tab === 'history' && <><div className="delivery-page-heading"><div><span className="delivery-eyebrow">PAST WORK</span><h1>Delivery history</h1><p>Completed and reported deliveries from your assignments.</p></div><button className="delivery-secondary" onClick={() => void load()} disabled={loading}>↻ &nbsp;Refresh</button></div><div className="delivery-history-filters"><input type="search" aria-label="Search by delivery ID" placeholder="Search delivery ID" value={historyQuery} onChange={(event) => setHistoryQuery(event.target.value)} /><input type="date" aria-label="Filter by date" value={historyDate} onChange={(event) => setHistoryDate(event.target.value)} /><select aria-label="Filter by status" value={historyStatus} onChange={(event) => setHistoryStatus(event.target.value)}><option value="ALL">All statuses</option><option value="DELIVERED">Delivered</option><option value="FAILED_DELIVERY">Failed</option><option value="CANCELLED">Cancelled</option></select></div>{loading && !orders.length ? <div className="delivery-empty">Loading history…</div> : visibleOrders.length ? <div className="delivery-order-list">{visibleOrders.map((order) => <OrderCard key={order.id} order={order} busy={busy} tracking={false} onOpen={() => setSelectedOrderId(order.id)} onStatus={updateStatus} onTrack={startTracking} onDecision={decideAssignment} history />)}</div> : <Empty title="No deliveries match these filters" copy="Try another search, date, or status." onRetry={() => void load()} />}</>}
        {tab === 'notifications' && <><div className="delivery-page-heading"><div><span className="delivery-eyebrow">UPDATES</span><h1>Notifications</h1><p>Important updates about your account and assignments.</p></div></div><div className="delivery-empty delivery-panel"><span>♧</span><b>Notifications aren’t available yet</b><p>Your assigned deliveries are refreshed from the server. This app does not have a delivery notification feed yet.</p></div></>}
        {tab === 'profile' && <><div className="delivery-page-heading"><div><span className="delivery-eyebrow">YOUR ACCOUNT</span><h1>Profile</h1><p>Partner details and account settings.</p></div></div><section className="delivery-profile-card"><div className="delivery-profile-heading"><span className="delivery-avatar large">{(profile?.name || 'D').slice(0, 1).toUpperCase()}</span><div><h2>{profile?.name || 'Delivery partner'}</h2><p>{profile?.active ? 'Active account' : 'Account unavailable'}</p></div></div><dl><div><dt>Partner ID</dt><dd>{profile?.id || '—'}</dd></div><div><dt>Registered email</dt><dd>{profile?.email || '—'}</dd></div><div><dt>Phone</dt><dd>{profile?.phone || 'Not available'}</dd></div><div><dt>Availability</dt><dd>{profile?.available ? 'Online' : 'Offline'}</dd></div></dl><div className="delivery-profile-actions"><button className="delivery-secondary" onClick={() => void setAvailability(!profile?.available)} disabled={busy || !profile?.active}>{profile?.available ? 'Go offline' : 'Go online'}</button><button className="delivery-secondary" onClick={() => void signOut()}>Sign out</button></div><p className="delivery-profile-note">Location is shared only for an active delivery after you start location sharing. Vehicle details, notification preferences, and in-app support are not configured for this account.</p></section></>}
        {selectedOrder && <div className="delivery-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedOrderId(''); }}><section className="delivery-detail-modal"><button className="delivery-close" onClick={() => setSelectedOrderId('')} aria-label="Close details">×</button><span className="delivery-eyebrow">DELIVERY DETAILS</span><h2>{selectedOrder.publicId}</h2><p className="delivery-status">{statusLabel(selectedOrder.status)}</p><OrderDetails order={selectedOrder} />{selectedOrder.status === 'READY' && selectedOrder.deliveryAssignments?.[0]?.status === 'ASSIGNED' && <><button className="delivery-primary" disabled={busy} onClick={() => void decideAssignment(selectedOrder, 'accept')}>Accept delivery</button><button className="delivery-secondary" disabled={busy} onClick={() => void decideAssignment(selectedOrder, 'reject')}>Decline assignment</button></>}{selectedOrder.status === 'READY' && selectedOrder.deliveryAssignments?.[0]?.status === 'ACCEPTED' && <button className="delivery-primary" disabled={busy} onClick={() => void updateStatus(selectedOrder, 'IN_DELIVERY')}>Confirm pickup · Start delivery</button>}{selectedOrder.status === 'IN_DELIVERY' && <><button className="delivery-secondary" onClick={() => startTracking(selectedOrder)}>Share location for this delivery</button><button className="delivery-primary" disabled={busy} onClick={() => void updateStatus(selectedOrder, 'DELIVERED')}>Confirm delivery</button><button className="delivery-secondary" disabled={busy} onClick={() => void updateStatus(selectedOrder, 'FAILED_DELIVERY')}>Report delivery issue</button></>}</section></div>}
      </div><nav className="delivery-bottom-nav">{tabs.map((item) => <button key={item} className={tab === item ? 'active' : ''} onClick={() => navigateTo(item)}><span>{({ home: '⌂', deliveries: '▣', history: '◷', notifications: '♧', profile: '◉' })[item]}</span>{({ home: 'Home', deliveries: 'Deliveries', history: 'History', notifications: 'Alerts', profile: 'Profile' })[item]}</button>)}</nav>
    </main>
  </div>;
}

function Empty({ title, copy, onRetry }: { title: string; copy: string; onRetry: () => void }) { return <div className="delivery-empty"><span>✓</span><b>{title}</b><p>{copy}</p><button className="delivery-secondary" onClick={onRetry}>Refresh</button></div>; }

function OrderDetails({ order }: { order: Order }) {
  const pickup = order.pharmacyAssignments?.[0]?.pharmacy;
  const pickupAddress = [pickup?.name, pickup?.area].filter(Boolean).join(', ');
  const dropoffAddress = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ');
  return <><div className="delivery-route-step"><span>1</span><div><small>PICKUP</small><b>{pickupAddress || 'Pickup details unavailable'}</b></div><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pickupAddress)}`} target="_blank" rel="noreferrer">Navigate ↗</a></div><div className="delivery-route-step"><span>2</span><div><small>DROP-OFF</small><b>{order.customer?.name || 'Customer'}</b><p>{dropoffAddress || 'Delivery address unavailable'}</p>{order.customer?.phone && <a href={`tel:${order.customer.phone}`}>Call customer</a>}</div><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dropoffAddress)}`} target="_blank" rel="noreferrer">Navigate ↗</a></div><p className="delivery-detail-foot">Order reference · {order.publicId}<br />Assigned {new Date(order.deliveryAssignments?.[0]?.assignedAt || order.createdAt).toLocaleString()}</p></>;
}

function OrderCard({ order, busy, tracking, onOpen, onStatus, onTrack, onDecision, history = false }: { order: Order; busy: boolean; tracking: boolean; onOpen: () => void; onStatus: (order: Order, status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') => void; onTrack: (order: Order) => void; onDecision: (order: Order, decision: 'accept' | 'reject') => void; history?: boolean }) {
  const pickup = order.pharmacyAssignments?.[0]?.pharmacy;
  const pickupAddress = [pickup?.name, pickup?.area].filter(Boolean).join(', ');
  const dropoffAddress = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ');
  const assignmentStatus = order.deliveryAssignments?.[0]?.status || 'ASSIGNED';
  return <article className="delivery-order-card"><div className="delivery-order-top"><div><span className="delivery-eyebrow">ORDER REFERENCE</span><h3>{order.publicId}</h3></div><span className={`delivery-status status-${order.status.toLowerCase()}`}>{statusLabel(order.status)}</span></div><p className="delivery-order-time">Assigned {new Date(order.deliveryAssignments?.[0]?.assignedAt || order.createdAt).toLocaleString()}</p><div className="delivery-route-summary"><div><span>PICKUP</span><b>{pickupAddress || 'Details unavailable'}</b></div><i>→</i><div><span>DROP-OFF</span><b>{dropoffAddress || 'Address unavailable'}</b></div></div><div className="delivery-card-actions"><button className="delivery-secondary" onClick={onOpen}>{history ? 'View summary' : 'View details'}</button>{!history && order.status === 'READY' && assignmentStatus === 'ASSIGNED' && <><button className="delivery-primary" disabled={busy} onClick={() => onDecision(order, 'accept')}>Accept delivery</button><button className="delivery-secondary" disabled={busy} onClick={() => onDecision(order, 'reject')}>Decline</button></>}{!history && order.status === 'READY' && assignmentStatus === 'ACCEPTED' && <button className="delivery-primary" disabled={busy} onClick={() => onStatus(order, 'IN_DELIVERY')}>Confirm pickup · Start delivery</button>}{!history && order.status === 'IN_DELIVERY' && <><button className="delivery-secondary" onClick={() => onTrack(order)}>{tracking ? 'Location sharing active' : 'Share location'}</button><button className="delivery-primary" disabled={busy} onClick={() => onStatus(order, 'DELIVERED')}>Confirm delivery</button></>}</div></article>;
}
