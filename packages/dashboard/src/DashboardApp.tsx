import { useCallback, useEffect, useState, type FormEvent } from 'react';
import './dashboard.css';

type Role = 'ADMIN' | 'PHARMACY';
type Session = { accessToken: string; user: { email: string; role: Role } };
type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt: string;
  customer?: { name?: string; phone?: string };
  address?: { line1: string; area: string; city: string };
  items?: Array<{ id: string; description: string; quantity: number }>;
  files?: Array<{ id: string; originalName: string }>;
  estimates?: Array<{ id: string; version: number; total: string; items: Array<{ description: string; quantity: number; unitPrice: string }> }>;
  pharmacyAssignments?: Array<{ pharmacy: { id: string; name: string } }>;
};
type Registration = { id: string; role: string; name: string; organizationName?: string; area?: string; phone?: string; email?: string; user?: { email: string } };
type Choice = { id: string; name: string; active?: boolean };

const apiUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : '/api');

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('medigo-token');
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);
  const response = await fetch(`${apiUrl}${path}`, { ...options, headers });
  if (response.status === 401) {
    localStorage.removeItem('medigo-token');
    localStorage.removeItem('medigo-user');
    window.location.reload();
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');
  return body as T;
}

function DashboardApp({ application }: { application: Role }) {
  const [session, setSession] = useState<Session | null>(() => {
    const accessToken = localStorage.getItem('medigo-token');
    const user = localStorage.getItem('medigo-user');
    return accessToken && user ? { accessToken, user: JSON.parse(user) } : null;
  });
  const [page, setPage] = useState(application === 'ADMIN' ? 'Overview' : 'Assigned orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<Order | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [pharmacies, setPharmacies] = useState<Choice[]>([]);
  const [partners, setPartners] = useState<Choice[]>([]);
  const [metrics, setMetrics] = useState<{ ordersToday: number; awaiting: number; inDelivery: number; delivered: number }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadOrders = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const result = await request<{ data: Order[] }>('/orders?page=1&limit=50');
      setOrders(result.data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load orders');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!session || session.user.role !== application) return;
    void loadOrders();
    if (application === 'ADMIN') {
      void request<Registration[]>('/admin/registrations').then(setRegistrations).catch((cause) => setError(cause.message));
      void request<Choice[]>('/admin/pharmacies').then(setPharmacies).catch((cause) => setError(cause.message));
      void request<Choice[]>('/admin/delivery-partners').then(setPartners).catch((cause) => setError(cause.message));
      void request<typeof metrics>('/admin/metrics').then((result) => setMetrics(result as typeof metrics)).catch((cause) => setError(cause.message));
    }
  }, [session, application, loadOrders]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    try {
      const result = await request<Session>('/auth/login', { method: 'POST', body: JSON.stringify({ email: form.get('email'), password: form.get('password') }) });
      if (result.user.role !== application) throw new Error(`Sign in with a ${application.toLowerCase()} account`);
      localStorage.setItem('medigo-token', result.accessToken);
      localStorage.setItem('medigo-user', JSON.stringify(result.user));
      setSession(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign in failed');
    }
  }

  async function openOrder(id: string) {
    setError('');
    try { setSelected(await request<Order>(`/orders/${id}`)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load order'); }
  }

  async function mutate(path: string, body: unknown, message: string) {
    setError('');
    setNotice('');
    try {
      await request(path, { method: 'POST', body: JSON.stringify(body) });
      await loadOrders();
      if (selected) await openOrder(selected.id);
      setNotice(message);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Update failed'); }
  }

  async function downloadPrescription(orderId: string, fileId: string, filename: string) {
    const response = await fetch(`${apiUrl}/orders/${orderId}/prescriptions/${fileId}`, { headers: { authorization: `Bearer ${localStorage.getItem('medigo-token')}` } });
    if (!response.ok) throw new Error('Prescription download was denied');
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!session) return <main className="login-wrap"><form className="login-card" onSubmit={login}><div className="brand-mark">M</div><p className="eyebrow">MEDIGO OPERATIONS</p><h1>{application === 'ADMIN' ? 'Admin sign in' : 'Pharmacy sign in'}</h1><label>Email<input name="email" type="email" autoComplete="username" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label>{error && <p className="error">{error}</p>}<button className="primary">Sign in</button></form></main>;
  if (session.user.role !== application) return <main className="login-wrap"><p>This portal requires a {application.toLowerCase()} account.</p><button onClick={() => { localStorage.removeItem('medigo-token'); localStorage.removeItem('medigo-user'); setSession(null); }}>Sign out</button></main>;

  const navigation = application === 'ADMIN' ? ['Overview', 'Orders', 'Applications'] : ['Assigned orders'];
  return <div className="dashboard-shell"><aside className="sidebar"><a className="brand"><span className="brand-mark">M</span><span>MediGo<small>OPERATIONS</small></span></a><p className="eyebrow">WORKSPACE</p>{navigation.map((item) => <button className={page === item ? 'nav active' : 'nav'} key={item} onClick={() => { setPage(item); setSelected(null); }}>{item}</button>)}<div className="user-bottom"><span>{session.user.email}</span><button className="nav" onClick={() => { localStorage.removeItem('medigo-token'); localStorage.removeItem('medigo-user'); setSession(null); }}>Sign out</button></div></aside><main className="main"><header className="topbar"><span>{application === 'ADMIN' ? 'Administration' : 'Pharmacy workspace'}</span><button onClick={() => void loadOrders()}>Refresh</button></header><section className="content"><p className="eyebrow">{page.toUpperCase()}</p><h1>{selected ? `Order ${selected.publicId}` : page}</h1>{error && <p className="error">{error}</p>}{notice && <p className="success">{notice}</p>}{busy && <p className="muted">Loading…</p>}
    {selected ? <OrderDetails application={application} order={selected} pharmacies={pharmacies} partners={partners} mutate={mutate} back={() => setSelected(null)} download={downloadPrescription} onError={(message) => setError(message)} /> : page === 'Applications' ? <section className="panel"><h2>Pending access requests</h2>{registrations.length ? registrations.map((item) => <div className="list-row" key={item.id}><div><strong>{item.organizationName || item.name}</strong><small>{item.role} · {item.user?.email || item.email || item.phone} · {item.area || ''}</small></div><div className="actions"><button onClick={() => void request(`/admin/registrations/${item.id}/approve`, { method: 'POST', body: '{}' }).then(() => request<Registration[]>('/admin/registrations').then(setRegistrations)).catch((cause) => setError(cause.message))}>Approve</button><button className="quiet" onClick={() => void request(`/admin/registrations/${item.id}/reject`, { method: 'POST', body: '{}' }).then(() => request<Registration[]>('/admin/registrations').then(setRegistrations)).catch((cause) => setError(cause.message))}>Reject</button></div></div>) : <p className="muted">No requests awaiting review.</p>}</section> : page === 'Overview' && application === 'ADMIN' ? <><div className="metrics">{[['Orders today', metrics?.ordersToday], ['Awaiting action', metrics?.awaiting], ['In delivery', metrics?.inDelivery], ['Delivered', metrics?.delivered]].map(([label, value]) => <article className="metric" key={String(label)}><span>{label}</span><strong>{value ?? '—'}</strong></article>)}</div><OrdersPanel orders={orders} openOrder={openOrder} /></> : <OrdersPanel orders={orders} openOrder={openOrder} />}
  </section></main></div>;
}

function OrdersPanel({ orders, openOrder }: { orders: Order[]; openOrder: (id: string) => void }) {
  return <section className="panel"><h2>Recent orders <span className="muted">{orders.length} results</span></h2><div className="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Pharmacy</th><th>Status</th><th>Created</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id} onClick={() => openOrder(order.id)}><td><button className="text-button">{order.publicId}</button></td><td>{order.customer?.name || order.customer?.phone || 'Customer'}</td><td>{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned'}</td><td><span className="status">{order.status.replaceAll('_', ' ')}</span></td><td>{new Date(order.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table>{orders.length === 0 && <p className="muted empty">No orders found.</p>}</div></section>;
}

function OrderDetails({ application, order, pharmacies, partners, mutate, back, download, onError }: { application: Role; order: Order; pharmacies: Choice[]; partners: Choice[]; mutate: (path: string, body: unknown, message: string) => Promise<void>; back: () => void; download: (orderId: string, fileId: string, filename: string) => Promise<void>; onError: (message: string) => void }) {
  const [estimateItems, setEstimateItems] = useState(() => (order.items || []).map((item) => ({ description: item.description, quantity: item.quantity, unitPrice: '' })));
  return <section className="panel detail"><button className="quiet" onClick={back}>← All orders</button><div className="detail-grid"><div><span className="muted">STATUS</span><strong>{order.status.replaceAll('_', ' ')}</strong></div><div><span className="muted">CUSTOMER</span><strong>{order.customer?.name || order.customer?.phone || 'Customer'}</strong></div><div><span className="muted">DELIVERY ADDRESS</span><strong>{[order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ') || 'Not provided'}</strong></div><div><span className="muted">PHARMACY</span><strong>{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned'}</strong></div></div>
    {order.files?.length ? <div><h3>Prescription files</h3>{order.files.map((file) => <button className="text-button file-button" key={file.id} onClick={() => void download(order.id, file.id, file.originalName).catch((cause) => onError(cause instanceof Error ? cause.message : 'Could not download prescription'))}>{file.originalName} · Download</button>)}</div> : null}
    <h3>Requested items</h3>{order.items?.map((item) => <div className="list-row" key={item.id}><span>{item.description}</span><strong>× {item.quantity}</strong></div>)}
    {order.estimates?.[0] && <div className="estimate-summary"><h3>Current estimate · v{order.estimates[0].version}</h3>{order.estimates[0].items.map((item, index) => <div className="list-row" key={index}><span>{item.description} × {item.quantity}</span><strong>₹{item.unitPrice}</strong></div>)}<p>Total: ₹{order.estimates[0].total}</p></div>}
    {application === 'ADMIN' ? <div className="action-grid"><label>Assign pharmacy<select id="pharmacy-choice"><option value="">Choose pharmacy</option>{pharmacies.filter((item) => item.active !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button onClick={() => { const pharmacyId = (document.getElementById('pharmacy-choice') as HTMLSelectElement).value; if (pharmacyId) void mutate(`/orders/${order.id}/assign-pharmacy`, { pharmacyId }, 'Pharmacy assigned'); }}>Assign</button></label><label>Assign delivery partner<select id="partner-choice"><option value="">Choose partner</option>{partners.filter((item) => item.active !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button onClick={() => { const partnerId = (document.getElementById('partner-choice') as HTMLSelectElement).value; if (partnerId) void mutate(`/orders/${order.id}/assign-delivery`, { partnerId }, 'Delivery partner assigned'); }}>Assign</button></label></div> : <div className="pharmacy-actions"><h3>Pharmacy workflow</h3><div className="actions">{order.status === 'ASSIGNED' && <button onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'REVIEWING' }, 'Order marked as reviewing')}>Start review</button>}{order.status === 'APPROVED' && <button onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'PREPARING' }, 'Preparation started')}>Start preparation</button>}{order.status === 'PREPARING' && <button onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'READY' }, 'Order ready for pickup')}>Ready for pickup</button>}</div>{['ASSIGNED', 'REVIEWING'].includes(order.status) && <form onSubmit={(event) => { event.preventDefault(); void mutate(`/orders/${order.id}/estimate`, { items: estimateItems.map((item) => ({ ...item, unitPrice: Number(item.unitPrice) })) }, 'Estimate submitted'); }}><h4>Submit itemized estimate</h4>{estimateItems.map((item, index) => <label className="estimate-row" key={`${item.description}-${index}`}>{item.description}<input aria-label={`${item.description} unit price`} type="number" min="0" step="0.01" required value={item.unitPrice} onChange={(event) => setEstimateItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, unitPrice: event.target.value } : line))} /></label>)}<button className="primary">Submit estimate</button></form>}</div>}
  </section>;
}

export default DashboardApp;
