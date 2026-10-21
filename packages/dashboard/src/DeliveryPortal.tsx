import { useEffect, useRef, useState, type FormEvent } from 'react';
import './portals.css';

type Session = { accessToken: string; user: { id: string; email: string; role: string } };
type Order = { id: string; publicId: string; status: string; createdAt: string; updatedAt: string; customer?: { name?: string; phone?: string }; address?: { line1: string; area: string; city: string }; pharmacyAssignments?: Array<{ assignedAt: string; pharmacy?: { name: string; area: string } }>; deliveryAssignments?: Array<{ assignedAt: string }> };
type Profile = { id: string; name: string; phone: string; email: string; active: boolean };

const apiUrl = '/api';
const tokenKey = 'medigo-delivery-web-token';
const statusLabel = (status: string) => status.replaceAll('_', ' ').toLowerCase().replace(/^./, (letter) => letter.toUpperCase());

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
  const [token, setToken] = useState(() => localStorage.getItem(tokenKey) || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [trackingOrderId, setTrackingOrderId] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'READY' | 'IN_DELIVERY' | 'HISTORY'>('ALL');
  const [online, setOnline] = useState(navigator.onLine);
  const watchId = useRef<number | undefined>(undefined);
  const lastLocationAt = useRef(0);

  useEffect(() => { if (token) void load(); }, [token]);
  useEffect(() => { const update = () => setOnline(navigator.onLine); window.addEventListener('online', update); window.addEventListener('offline', update); return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); }; }, []);
  useEffect(() => { if (token) void request<Profile>('/delivery/profile', token).then(setProfile).catch((cause) => setError(cause.message)); }, [token]);
  useEffect(() => () => {
    if (watchId.current !== undefined && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
  }, []);

  function stopTracking() {
    if (watchId.current !== undefined && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = undefined;
    setTrackingOrderId('');
  }

  async function load() {
    setBusy(true);
    setError('');
    try {
      const result = await request<{ data: Order[] }>('/orders?page=1&limit=50', token);
      setOrders(result.data);
    } catch (cause) { if (cause instanceof Error && /expired|invalid session/i.test(cause.message)) signOut(); setError(cause instanceof Error ? cause.message : 'Could not load assigned deliveries'); }
    finally { setBusy(false); }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const session = await request<Session>('/auth/login', '', { method: 'POST', body: JSON.stringify({ email, password }) });
      if (session.user.role !== 'DELIVERY') throw new Error('Use a delivery partner account to sign in here');
      await request<Profile>('/delivery/profile', session.accessToken);
      localStorage.setItem(tokenKey, session.accessToken);
      setToken(session.accessToken);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign in failed'); }
    finally { setBusy(false); }
  }

  async function updateStatus(order: Order, status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') {
    const prompt = status === 'IN_DELIVERY' ? `Start delivery for ${order.publicId}?` : status === 'DELIVERED' ? `Confirm ${order.publicId} has been handed to the customer?` : `Report an issue for ${order.publicId}?`;
    if (!window.confirm(prompt)) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(`/orders/${order.id}/status`, token, { method: 'POST', body: JSON.stringify({ status, note: status === 'DELIVERED' ? 'Delivery partner confirmed handoff' : undefined }) });
      if (status !== 'IN_DELIVERY' && trackingOrderId === order.id) stopTracking();
      setNotice(status === 'IN_DELIVERY' ? 'Delivery started.' : status === 'DELIVERED' ? 'Handoff confirmed.' : 'Delivery issue reported.');
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update delivery status'); }
    finally { setBusy(false); }
  }

  function startTracking(order: Order) {
    if (!window.isSecureContext || !navigator.geolocation) {
      setError('Location sharing requires HTTPS (or localhost) and browser location permission.');
      return;
    }
    if (watchId.current !== undefined) navigator.geolocation.clearWatch(watchId.current);
    setError('');
    setNotice('Location sharing is active while this page remains open and allowed to use location.');
    setTrackingOrderId(order.id);
    lastLocationAt.current = 0;
    watchId.current = navigator.geolocation.watchPosition(async (position) => {
      const now = Date.now();
      if (now - lastLocationAt.current < 15000) return;
      lastLocationAt.current = now;
      try {
        await request(`/orders/${order.id}/location`, token, {
          method: 'POST',
          body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
        });
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Location update failed'); }
    }, (cause) => setError(cause.message || 'Could not read device location'), { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
  }

  async function signOut() {
    setError('');
    try {
      await request('/auth/logout', token, { method: 'POST', body: '{}' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not record sign out');
    } finally {
      stopTracking();
      localStorage.removeItem(tokenKey);
      setToken('');
      setOrders([]);
    }
  }

  function mapUrl(address: string) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  }

  if (!token) return <main className="portal-login"><form className="portal-card portal-login-card" onSubmit={signIn}><span className="portal-kicker">MEDIGO DELIVERY</span><h1>Delivery partner sign in</h1><p>View your assigned deliveries and update their progress.</p><label>Email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>{error && <p className="portal-error">{error}</p>}<button className="portal-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form></main>;

  const visibleOrders = orders.filter((order) => filter === 'ALL' || (filter === 'HISTORY' ? ['DELIVERED', 'FAILED_DELIVERY', 'CANCELLED'].includes(order.status) : order.status === filter));
  return <main className="portal-page"><header className="portal-header"><div><span className="portal-kicker">MEDIGO DELIVERY</span><h1>My assignments</h1><p>Welcome, {profile?.name || email || 'Delivery partner'}.</p></div><div className="portal-account"><span>{online ? 'Online' : 'Offline'}{profile?.phone ? ` · ${profile.phone}` : ''}</span><button className="portal-secondary" onClick={signOut}>Sign out</button></div></header>
    <p className="portal-muted">Browser location sharing works only while this page is open; use HTTPS on iPhone and allow location access.</p>
    {!online && <p className="portal-error">You’re offline. Showing assignments loaded in this session; status actions require a connection.</p>}
    {error && <p className="portal-error">{error}</p>}{notice && <p className="portal-success">{notice}</p>}
    <section className="portal-section"><div className="portal-section-title"><h2>Assigned deliveries</h2><button className="portal-secondary" onClick={() => void load()} disabled={busy}>Refresh</button></div>
      <div className="portal-actions">{(['ALL', 'READY', 'IN_DELIVERY', 'HISTORY'] as const).map((item) => <button key={item} className="portal-secondary" aria-pressed={filter === item} onClick={() => setFilter(item)}>{item === 'ALL' ? 'All' : item === 'READY' ? 'Await pickup' : item === 'IN_DELIVERY' ? 'In progress' : 'History'}</button>)}</div>
      {orders.length > 0 && <div className="portal-order-grid portal-section">{[['Await pickup', orders.filter((order) => order.status === 'READY').length], ['In progress', orders.filter((order) => order.status === 'IN_DELIVERY').length], ['Completed today', orders.filter((order) => order.status === 'DELIVERED' && new Date(order.updatedAt).toDateString() === new Date().toDateString()).length]].map(([label, count]) => <article className="portal-card" key={String(label)}><strong>{count}</strong><span className="portal-muted"> {label}</span></article>)}</div>}
      {busy && !orders.length ? <p className="portal-muted">Loading assignments…</p> : orders.length ? visibleOrders.length ? <div className="portal-order-grid">{visibleOrders.map((order) => { const pickup = order.pharmacyAssignments?.[0]?.pharmacy; const pickupAddress = [pickup?.name, pickup?.area].filter(Boolean).join(', '); const dropoffAddress = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', '); const assignedAt = order.deliveryAssignments?.[0]?.assignedAt || order.createdAt; return <article className="portal-card portal-order" key={order.id}><div className="portal-section-title"><h3>{order.publicId}</h3><span className="portal-status">{statusLabel(order.status)}</span></div><p className="portal-muted">Assigned {new Date(assignedAt).toLocaleString()}</p><p className="portal-line"><strong>Pickup</strong><span>{pickupAddress || 'Pickup details unavailable'}</span></p>{pickupAddress && <a className="portal-map" href={mapUrl(pickupAddress)} target="_blank" rel="noreferrer">Open pharmacy area in Maps</a>}<p className="portal-line"><strong>Customer</strong><span>{order.customer?.name || 'Customer'}{order.customer?.phone ? ` · ${order.customer.phone}` : ''}</span></p><p className="portal-line">{dropoffAddress || 'No delivery address'}</p>{dropoffAddress && <a className="portal-map" href={mapUrl(dropoffAddress)} target="_blank" rel="noreferrer">Navigate to customer</a>}
        {order.status === 'READY' && <button className="portal-primary" disabled={busy} onClick={() => void updateStatus(order, 'IN_DELIVERY')}>Picked up · Start delivery</button>}
        {order.status === 'IN_DELIVERY' && <div className="portal-actions">{trackingOrderId === order.id ? <button className="portal-secondary" onClick={stopTracking}>Stop location sharing</button> : <button className="portal-secondary" onClick={() => startTracking(order)}>Share location</button>}<button className="portal-primary" disabled={busy} onClick={() => void updateStatus(order, 'DELIVERED')}>Confirm handoff</button><button className="portal-secondary" disabled={busy} onClick={() => void updateStatus(order, 'FAILED_DELIVERY')}>Report issue</button></div>}
      </article>; })}</div> : <p className="portal-muted">No deliveries in this view.</p> : <p className="portal-muted">No assigned deliveries right now.</p>}
    </section>
  </main>;
}
