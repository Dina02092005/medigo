import { useCallback, useEffect, useState, type FormEvent } from 'react';
import AdminOperations from './AdminOperations';
import { formatOrderStatus, orderStatuses } from './order-statuses';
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
  statusHistory?: Array<{ id: string; fromStatus?: string; toStatus: string; createdAt: string; note?: string | null }>;
  items?: Array<{ id: string; description: string; quantity: number }>;
  files?: Array<{ id: string; originalName: string }>;
  estimates?: Array<{ id: string; version: number; total: string; items: Array<{ description: string; quantity: number; unitPrice: string }> }>;
  pharmacyAssignments?: Array<{ pharmacy: { id: string; name: string } }>;
};
type Choice = { id: string; name: string; active?: boolean };
type OrderFilters = { query: string; status: string; page: number; total: number };
type AdminNotification = { id: string; type: string; title: string; message: string; resourceType?: string | null; resourceId?: string | null; readAt?: string | null; createdAt: string };

const apiUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : '/api');
const medigoLogo = new URL('./medigo-logo.png', import.meta.url).href;
const adminPages = ['Overview', 'Orders', 'Pharmacies', 'Delivery partners', 'Medicines', 'Customers', 'Reports', 'Audit log'];

function pageSlug(page: string) {
  return page.toLowerCase().replace(/\s+/g, '-');
}

function pageFromLocation(application: Role) {
  const pages = application === 'ADMIN' ? adminPages : ['Assigned orders'];
  const slug = window.location.hash.slice(1);
  return pages.find((page) => pageSlug(page) === slug) || pages[0];
}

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
  const [page, setPage] = useState(() => pageFromLocation(application));
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilters, setOrderFilters] = useState<OrderFilters>({ query: '', status: '', page: 1, total: 0 });
  const [selected, setSelected] = useState<Order | null>(null);
  const [pharmacies, setPharmacies] = useState<Choice[]>([]);
  const [partners, setPartners] = useState<Choice[]>([]);
  const [metrics, setMetrics] = useState<{ ordersToday: number; awaiting: number; inDelivery: number; delivered: number }>();
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationError, setNotificationError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const updateOrderFilters = useCallback((filters: Partial<OrderFilters>) => {
    setOrderFilters((current) => ({ ...current, ...filters }));
  }, []);
  function navigateToPage(nextPage: string) {
    setPage(nextPage);
    setSelected(null);
    const hash = `#${pageSlug(nextPage)}`;
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
  }

  useEffect(() => {
    const restorePageFromLocation = () => {
      setPage(pageFromLocation(application));
      setSelected(null);
    };
    window.addEventListener('popstate', restorePageFromLocation);
    window.addEventListener('hashchange', restorePageFromLocation);
    return () => {
      window.removeEventListener('popstate', restorePageFromLocation);
      window.removeEventListener('hashchange', restorePageFromLocation);
    };
  }, [application]);

  const loadNotifications = useCallback(async () => {
    try {
      const result = await request<{ data: AdminNotification[]; unreadCount: number }>('/admin/notifications');
      setNotifications(result.data);
      setUnreadCount(result.unreadCount);
      setNotificationError('');
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not load notifications');
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(orderFilters.page), limit: '25' });
      if (orderFilters.query.trim()) params.set('q', orderFilters.query.trim());
      if (orderFilters.status) params.set('status', orderFilters.status);
      const result = await request<{ data: Order[]; total: number }>(`/orders?${params}`);
      setOrders(result.data);
      setOrderFilters((current) => ({ ...current, total: result.total }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load orders');
    } finally {
      setBusy(false);
    }
  }, [orderFilters.page, orderFilters.query, orderFilters.status]);

  useEffect(() => {
    if (!session || session.user.role !== application) return;
    void loadOrders();
  }, [session, application, loadOrders]);

  useEffect(() => {
    if (!session || session.user.role !== application || application !== 'ADMIN') return;
    setError('');
    if (application === 'ADMIN') {
      void request<Choice[]>('/admin/pharmacies').then(setPharmacies).catch((cause) => setError(cause.message));
      void request<Choice[]>('/admin/delivery-partners').then(setPartners).catch((cause) => setError(cause.message));
      void request<typeof metrics>('/admin/metrics').then((result) => setMetrics(result as typeof metrics)).catch((cause) => setError(cause.message));
    }
  }, [session, application]);

  useEffect(() => {
    if (!session || session.user.role !== 'ADMIN') return;
    void loadNotifications();
    const interval = window.setInterval(() => void loadNotifications(), 15000);
    return () => window.clearInterval(interval);
  }, [session, loadNotifications]);

  async function signOut() {
    try {
      await request('/auth/logout', { method: 'POST', body: '{}' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not record sign out');
    } finally {
      localStorage.removeItem('medigo-token');
      localStorage.removeItem('medigo-user');
      setSession(null);
    }
  }

  async function openNotification(notification: AdminNotification) {
    setNotificationError('');
    try {
      if (!notification.readAt) {
        await request(`/admin/notifications/${notification.id}/read`, { method: 'PATCH', body: '{}' });
      }
      await loadNotifications();
      setNotificationsOpen(false);
      if (notification.resourceType === 'Order' && notification.resourceId) {
        navigateToPage('Orders');
        await openOrder(notification.resourceId);
      } else if (notification.resourceType === 'DeliveryPartner') {
        navigateToPage('Delivery partners');
      }
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not open notification');
    }
  }

  async function markAllNotificationsRead() {
    setNotificationError('');
    try {
      await request('/admin/notifications/read-all', { method: 'POST', body: '{}' });
      await loadNotifications();
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not mark notifications as read');
    }
  }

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

  if (!session) return <main className="login-wrap"><form className="login-card" onSubmit={login}><img className="brand-logo brand-logo-login" src={medigoLogo} alt="MediGo" /><p className="eyebrow">MEDIGO OPERATIONS</p><h1>{application === 'ADMIN' ? 'Admin sign in' : 'Pharmacy sign in'}</h1><label>Email<input name="email" type="email" autoComplete="username" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label>{error && <p className="error">{error}</p>}<button className="primary">Sign in</button></form></main>;
  if (session.user.role !== application) return <main className="login-wrap"><p>This portal requires a {application.toLowerCase()} account.</p><button onClick={() => void signOut()}>Sign out</button></main>;

  const navigation = application === 'ADMIN'
    ? adminPages
    : ['Assigned orders'];
  return <div className="dashboard-shell"><aside className="sidebar"><a className="brand"><img className="brand-logo" src={medigoLogo} alt="" /><span>MediGo<small>OPERATIONS</small></span></a><p className="eyebrow">WORKSPACE</p>{navigation.map((item) => <button className={page === item ? 'nav active' : 'nav'} key={item} onClick={() => navigateToPage(item)}>{item}</button>)}<div className="user-bottom"><span>{session.user.email}</span><button className="nav" onClick={() => void signOut()}>Sign out</button></div></aside><main className="main"><header className="topbar"><span>{application === 'ADMIN' ? 'Administration' : 'Pharmacy workspace'}</span><div className="topbar-actions">{application === 'ADMIN' && <div className="notification-menu"><button className="notification-trigger" aria-expanded={notificationsOpen} aria-label={unreadCount ? `Open notifications, ${unreadCount} unread` : 'Open notifications'} onClick={() => { setNotificationsOpen((open) => !open); void loadNotifications(); }}><svg className="notification-bell" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg><span className="notification-trigger-label">Notifications</span>{unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}</button>{notificationsOpen && <div className="notification-popover"><div className="notification-heading"><strong>Notifications</strong><button className="text-button" disabled={!unreadCount} onClick={() => void markAllNotificationsRead()}>Mark all read</button></div>{notificationError && <p className="error">{notificationError}</p>}{notifications.length ? notifications.map((notification) => <button className={`notification-item${notification.readAt ? '' : ' unread'}`} key={notification.id} onClick={() => void openNotification(notification)}><strong>{notification.title}</strong><span>{notification.message}</span><time>{new Date(notification.createdAt).toLocaleString()}</time></button>) : <p className="muted empty">No notifications yet.</p>}</div>}</div>}<button onClick={() => void loadOrders()}>Refresh</button></div></header><section className="content"><p className="eyebrow">{page.toUpperCase()}</p><h1>{selected ? `Order ${selected.publicId}` : page}</h1>{error && <p className="error">{error}</p>}{notice && <p className="success">{notice}</p>}{busy && <p className="muted">Loading…</p>}
    {selected ? <OrderDetails key={selected.id} application={application} order={selected} pharmacies={pharmacies} partners={partners} mutate={mutate} back={() => setSelected(null)} download={downloadPrescription} onError={(message) => setError(message)} /> : page === 'Overview' && application === 'ADMIN' ? <><div className="metrics">{[['Orders today', metrics?.ordersToday], ['Awaiting action', metrics?.awaiting], ['In delivery', metrics?.inDelivery], ['Delivered', metrics?.delivered]].map(([label, value]) => <article className="metric" key={String(label)}><span>{label}</span><strong>{value ?? '—'}</strong></article>)}</div><OrdersPanel orders={orders} openOrder={openOrder} total={orderFilters.total} page={orderFilters.page} filters={orderFilters} onFiltersChange={updateOrderFilters} /> <button className="quiet" onClick={() => navigateToPage('Reports')}>View reports</button></> : application === 'ADMIN' && page !== 'Orders' && page !== 'Overview' ? <AdminOperations page={page} request={request} openOrder={openOrder} /> : <OrdersPanel orders={orders} openOrder={openOrder} total={orderFilters.total} page={orderFilters.page} filters={orderFilters} onFiltersChange={updateOrderFilters} />}
  </section></main></div>;
}

function OrdersPanel({
  orders,
  openOrder,
  total = orders.length,
  page = 1,
  filters,
  onFiltersChange,
  showFilters = true,
}: {
  orders: Order[];
  openOrder: (id: string) => void;
  total?: number;
  page?: number;
  filters?: OrderFilters;
  onFiltersChange?: (filters: Partial<OrderFilters>) => void;
  showFilters?: boolean;
}) {
  const [search, setSearch] = useState(filters?.query || '');
  useEffect(() => setSearch(filters?.query || ''), [filters?.query]);
  useEffect(() => {
    if (!onFiltersChange || search === (filters?.query || '')) return;
    const timer = window.setTimeout(() => onFiltersChange({ query: search, page: 1 }), 300);
    return () => window.clearTimeout(timer);
  }, [search, filters?.query, onFiltersChange]);

  return <section className="panel">
    <h2>{page === 1 && showFilters ? 'Orders' : 'Recent orders'} <span className="muted">{total} results</span></h2>
    {showFilters && <div className="admin-toolbar order-toolbar">
      <input className="admin-input" aria-label="Search orders" placeholder="Search order ID or customer name" value={search} onChange={(event) => setSearch(event.target.value)} />
      <select className="admin-input" aria-label="Filter by status" value={filters?.status || ''} onChange={(event) => onFiltersChange?.({ status: event.target.value, page: 1 })}>
        <option value="">All statuses</option>
        {orderStatuses.map((status) => <option key={status} value={status}>{formatOrderStatus(status)}</option>)}
      </select>
    </div>}
    <div className="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Pharmacy</th><th>Status</th><th>Age</th><th>Created</th></tr></thead><tbody>{orders.map((order) => {
      const ageHours = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 3_600_000);
      const isAwaiting = ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED'].includes(order.status);
      const age = ageHours < 24 ? `${Math.max(0, ageHours)}h` : `${Math.floor(ageHours / 24)}d`;
      return <tr key={order.id} onClick={() => openOrder(order.id)}><td><button className="text-button">{order.publicId}</button></td><td>{order.customer?.name || order.customer?.phone || 'Customer'}</td><td>{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned'}</td><td><span className="status">{formatOrderStatus(order.status)}</span></td><td><span className={isAwaiting && ageHours >= 24 ? 'overdue' : ''}>{age}</span></td><td>{new Date(order.createdAt).toLocaleDateString()}</td></tr>;
    })}</tbody></table>{orders.length === 0 && <p className="muted empty">No orders found.</p>}</div>
    {onFiltersChange && <div className="admin-pagination"><span className="muted">Showing {total === 0 ? 0 : (page - 1) * 25 + 1}–{Math.min(page * 25, total)} of {total}</span><div className="actions"><button disabled={page <= 1} onClick={() => onFiltersChange({ page: page - 1 })}>Previous</button><button disabled={page * 25 >= total} onClick={() => onFiltersChange({ page: page + 1 })}>Next</button></div></div>}
  </section>;
}

function OrderDetails({ application, order, pharmacies, partners, mutate, back, download, onError }: { application: Role; order: Order; pharmacies: Choice[]; partners: Choice[]; mutate: (path: string, body: unknown, message: string) => Promise<void>; back: () => void; download: (orderId: string, fileId: string, filename: string) => Promise<void>; onError: (message: string) => void }) {
  const [estimateItems, setEstimateItems] = useState(() => (order.items || []).map((item) => ({ description: item.description, quantity: item.quantity, unitPrice: '' })));
  return <section className="panel detail"><button className="quiet" onClick={back}>← All orders</button><div className="detail-grid"><div><span className="muted">STATUS</span><strong>{order.status.replaceAll('_', ' ')}</strong></div><div><span className="muted">CUSTOMER</span><strong>{order.customer?.name || order.customer?.phone || 'Customer'}</strong></div><div><span className="muted">DELIVERY ADDRESS</span><strong>{[order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ') || 'Not provided'}</strong></div><div><span className="muted">PHARMACY</span><strong>{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned'}</strong></div></div>
    {order.statusHistory?.length ? <div><h3>Order history</h3>{order.statusHistory.map((event) => <div className="list-row" key={event.id}><span><strong>{event.toStatus.replaceAll('_', ' ')}</strong>{event.note ? <small>{event.note}</small> : null}</span><time className="muted">{new Date(event.createdAt).toLocaleString()}</time></div>)}</div> : null}
    {order.files?.length ? <div><h3>Prescription files</h3>{order.files.map((file) => <button className="text-button file-button" key={file.id} onClick={() => void download(order.id, file.id, file.originalName).catch((cause) => onError(cause instanceof Error ? cause.message : 'Could not download prescription'))}>{file.originalName} · Download</button>)}</div> : null}
    <h3>Requested items</h3>{order.items?.map((item) => <div className="list-row" key={item.id}><span>{item.description}</span><strong>× {item.quantity}</strong></div>)}
    {order.estimates?.[0] && <div className="estimate-summary"><h3>Current estimate · v{order.estimates[0].version}</h3>{order.estimates[0].items.map((item, index) => <div className="list-row" key={index}><span>{item.description} × {item.quantity}</span><strong>₹{item.unitPrice}</strong></div>)}<p>Total: ₹{order.estimates[0].total}</p></div>}
    {application === 'ADMIN' ? <div className="action-grid"><label>Assign pharmacy<select id="pharmacy-choice"><option value="">Choose pharmacy</option>{pharmacies.filter((item) => item.active !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button onClick={() => { const pharmacyId = (document.getElementById('pharmacy-choice') as HTMLSelectElement).value; if (pharmacyId) void mutate(`/orders/${order.id}/assign-pharmacy`, { pharmacyId }, 'Pharmacy assigned'); }}>Assign</button></label><label>Assign delivery partner<select id="partner-choice"><option value="">Choose partner</option>{partners.filter((item) => item.active !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button onClick={() => { const partnerId = (document.getElementById('partner-choice') as HTMLSelectElement).value; if (partnerId) void mutate(`/orders/${order.id}/assign-delivery`, { partnerId }, 'Delivery partner assigned'); }}>Assign</button></label></div> : <div className="pharmacy-actions"><h3>Pharmacy workflow</h3><div className="actions">{order.status === 'ASSIGNED' && <button onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'REVIEWING' }, 'Order marked as reviewing')}>Start review</button>}{order.status === 'APPROVED' && <button onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'PREPARING' }, 'Preparation started')}>Start preparation</button>}{order.status === 'PREPARING' && <button onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'READY' }, 'Order ready for pickup')}>Ready for pickup</button>}</div>{['ASSIGNED', 'REVIEWING'].includes(order.status) && <form onSubmit={(event) => { event.preventDefault(); void mutate(`/orders/${order.id}/estimate`, { items: estimateItems.map((item) => ({ ...item, unitPrice: Number(item.unitPrice) })) }, 'Estimate submitted'); }}><h4>Submit itemized estimate</h4>{estimateItems.map((item, index) => <label className="estimate-row" key={`${item.description}-${index}`}>{item.description}<input aria-label={`${item.description} unit price`} type="number" min="0" step="0.01" required value={item.unitPrice} onChange={(event) => setEstimateItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, unitPrice: event.target.value } : line))} /></label>)}<button className="primary">Submit estimate</button></form>}</div>}
  </section>;
}

export default DashboardApp;
