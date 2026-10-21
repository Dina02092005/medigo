import { useEffect, useState, type FormEvent } from 'react';
import './portals.css';

type Session = { accessToken: string; user: { id: string; email: string; role: string } };
type Medicine = { id: string; name: string; strength: string; dosageForm: string };
type Pharmacy = { id: string; name: string; area: string };
type Estimate = { id: string; version: number; total: string; items: Array<{ description: string; quantity: number; unitPrice: string }> };
type Order = { id: string; publicId: string; status: string; createdAt: string; items: Array<{ id: string; description: string; quantity: number }>; estimates: Estimate[] };
type Profile = { customer: { phone: string }; address: { line1: string; area: string; city: string; postalCode?: string } | null };

const apiUrl = '/api';
const tokenKey = 'medigo-customer-web-token';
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

export default function CustomerPortal() {
  const [token, setToken] = useState(() => localStorage.getItem(tokenKey) || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('Chennai');
  const [postalCode, setPostalCode] = useState('');
  const [medicineId, setMedicineId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [pharmacyId, setPharmacyId] = useState('');
  const [prescription, setPrescription] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => { if (token) void load(); }, [token]);

  async function load() {
    setBusy(true);
    setError('');
    try {
      const [orderResult, medicineResult, pharmacyResult, profileResult] = await Promise.all([
        request<{ data: Order[] }>('/orders?page=1&limit=50', token),
        request<Medicine[]>('/medicines', token),
        request<Pharmacy[]>('/pharmacies', token),
        request<Profile>('/customer/profile', token),
      ]);
      setOrders(orderResult.data);
      setMedicines(medicineResult);
      setPharmacies(pharmacyResult);
      setPhone((current) => current || profileResult.customer.phone || '');
      setLine1((current) => current || profileResult.address?.line1 || '');
      setArea((current) => current || profileResult.address?.area || '');
      setCity((current) => current === 'Chennai' && profileResult.address?.city ? profileResult.address.city : current);
      setPostalCode((current) => current || profileResult.address?.postalCode || '');
      setMedicineId((current) => current || medicineResult[0]?.id || '');
      setPharmacyId((current) => current || pharmacyResult[0]?.id || '');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load your account'); }
    finally { setBusy(false); }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const session = await request<Session>('/auth/login', '', { method: 'POST', body: JSON.stringify({ email, password }) });
      if (session.user.role !== 'CUSTOMER') throw new Error('Use a customer account to sign in here');
      localStorage.setItem(tokenKey, session.accessToken);
      setToken(session.accessToken);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign in failed'); }
    finally { setBusy(false); }
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const body = new FormData();
      body.set('phone', phone);
      body.set('line1', line1);
      body.set('area', area);
      body.set('city', city);
      body.set('postalCode', postalCode);
      body.set('pharmacyId', pharmacyId);
      body.set('items', JSON.stringify(medicineId ? [{ medicineId, quantity }] : []));
      if (prescription) body.set('prescription', prescription);
      await request('/customer/orders', token, { method: 'POST', body });
      setPrescription(undefined);
      setNotice('Your order was submitted to the selected pharmacy.');
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not submit your order'); }
    finally { setBusy(false); }
  }

  async function decide(order: Order, decision: 'APPROVED' | 'CANCELLED') {
    const estimate = order.estimates?.[0];
    if (!estimate) return;
    if (decision === 'CANCELLED' && !window.confirm(`Cancel order ${order.publicId}?`)) return;
    setBusy(true);
    setError('');
    try {
      await request(`/orders/${order.id}/decision`, token, { method: 'POST', body: JSON.stringify({ estimateId: estimate.id, decision }) });
      setNotice(decision === 'APPROVED' ? 'Estimate approved.' : 'Order cancelled.');
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not record your decision'); }
    finally { setBusy(false); }
  }

  function signOut() { localStorage.removeItem(tokenKey); setToken(''); setOrders([]); }

  if (!token) return <main className="portal-login"><form className="portal-card portal-login-card" onSubmit={signIn}><span className="portal-kicker">MEDIGO CUSTOMER</span><h1>Order medicines from trusted pharmacies</h1><p>Sign in to place an order and follow pharmacy updates.</p><label>Email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>{error && <p className="portal-error">{error}</p>}<button className="portal-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form></main>;

  return <main className="portal-page"><header className="portal-header"><div><span className="portal-kicker">MEDIGO CUSTOMER</span><h1>Your orders</h1><p>Manage medicine orders and pharmacy estimates.</p></div><div className="portal-account"><span>{email || 'Customer account'}</span><button className="portal-secondary" onClick={signOut}>Sign out</button></div></header>
    {error && <p className="portal-error">{error}</p>}{notice && <p className="portal-success">{notice}</p>}
    <section className="portal-card"><h2>Place an order</h2><form className="portal-form" onSubmit={submitOrder}>
      <label>Phone number<input type="tel" required pattern="\+?[0-9 ()-]{7,20}" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
      <label>Street address<input required minLength={3} maxLength={200} value={line1} onChange={(event) => setLine1(event.target.value)} /></label>
      <label>Area<input required minLength={2} maxLength={100} value={area} onChange={(event) => setArea(event.target.value)} /></label>
      <label>City<input required minLength={2} maxLength={100} value={city} onChange={(event) => setCity(event.target.value)} /></label>
      <label>Postal code<input maxLength={20} value={postalCode} onChange={(event) => setPostalCode(event.target.value)} /></label>
      <label>Pharmacy<select required value={pharmacyId} onChange={(event) => setPharmacyId(event.target.value)}><option value="">Choose a pharmacy</option>{pharmacies.map((pharmacy) => <option key={pharmacy.id} value={pharmacy.id}>{pharmacy.name} · {pharmacy.area}</option>)}</select></label>
      <label>Medicine<select value={medicineId} onChange={(event) => setMedicineId(event.target.value)}><option value="">Prescription only</option>{medicines.map((medicine) => <option key={medicine.id} value={medicine.id}>{medicine.name} {medicine.strength} · {medicine.dosageForm}</option>)}</select></label>
      {medicineId && <label>Quantity<input type="number" min={1} max={1000} required value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} /></label>}
      <label className="portal-file">Prescription (PDF, JPG, PNG; up to 5 MB)<input type="file" accept="application/pdf,image/jpeg,image/png" onChange={(event) => setPrescription(event.target.files?.[0])} /></label>
      {prescription && <p className="portal-muted">Attached: {prescription.name}</p>}
      <button className="portal-primary" disabled={busy || !pharmacyId || (!medicineId && !prescription)}>{busy ? 'Submitting…' : 'Submit order'}</button>
    </form></section>
    <section className="portal-section"><div className="portal-section-title"><h2>Order history</h2><button className="portal-secondary" onClick={() => void load()} disabled={busy}>Refresh</button></div>
      {busy && !orders.length ? <p className="portal-muted">Loading your orders…</p> : orders.length ? <div className="portal-order-grid">{orders.map((order) => <article className="portal-card portal-order" key={order.id}><div className="portal-section-title"><h3>{order.publicId}</h3><span className="portal-status">{statusLabel(order.status)}</span></div><p className="portal-muted">Placed {new Date(order.createdAt).toLocaleString()}</p>{order.items.map((item) => <p className="portal-line" key={item.id}>{item.description} × {item.quantity}</p>)}{order.estimates?.[0] && <div className="portal-estimate"><h4>Estimate v{order.estimates[0].version}</h4>{order.estimates[0].items.map((item, index) => <p className="portal-line" key={`${item.description}-${index}`}>{item.description} × {item.quantity}<strong>₹{item.unitPrice}</strong></p>)}<p className="portal-total">Total <strong>₹{order.estimates[0].total}</strong></p>{order.status === 'ESTIMATED' && <div className="portal-actions"><button className="portal-primary" disabled={busy} onClick={() => void decide(order, 'APPROVED')}>Approve estimate</button><button className="portal-secondary" disabled={busy} onClick={() => void decide(order, 'CANCELLED')}>Cancel order</button></div>}</div>}</article>)}</div> : <p className="portal-muted">No orders yet. Place an order above to get started.</p>}
    </section>
  </main>;
}
