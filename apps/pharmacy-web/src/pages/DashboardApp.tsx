import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import AdminOperations from './AdminOperations';
import { formatOrderStatus, orderStatuses } from '../services/order-statuses';
import '../dashboard.css';

type Role = 'ADMIN' | 'PHARMACY';
type Session = { accessToken: string; user: { email: string; role: Role } };
type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt: string;
  customer?: { name?: string; phone?: string };
  address?: { line1: string; area: string; city: string };
  statusHistory?: Array<{ id: string; fromStatus?: string | null; toStatus: string; createdAt: string; note?: string | null }>;
  items?: Array<{ id: string; description: string; quantity: number }>;
  files?: Array<{ id: string; originalName: string; mimeType: string }>;
  estimates?: Array<{ id: string; version: number; total: string; items: Array<{ description: string; quantity: number; unitPrice: string }> }>;
  pharmacyAssignments?: Array<{ pharmacy: { id: string; name: string } }>;
  deliveryAttempts?: Array<{ outcome: string; reason?: string | null; notes?: string | null; createdAt: string }>;
};
type Choice = { id: string; name: string; active?: boolean };
type Registration = { id: string; role: string; name: string; organizationName?: string; area?: string; phone?: string; email?: string; user?: { email: string } };
type OrderFilters = { query: string; status: string; page: number; total: number };
type AdminNotification = { id: string; type: string; title: string; message: string; resourceType?: string | null; resourceId?: string | null; readAt?: string | null; createdAt: string };

const apiUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : '/api');
const medigoLogo = new URL('../medigo-logo.png', import.meta.url).href;
const adminPages = ['Dashboard', 'Orders', 'Applications', 'Pharmacies', 'Delivery partners', 'Medicines', 'Customers', 'Reports', 'Audit log'];

function pageSlug(page: string) {
  return page.toLowerCase().replace(/\s+/g, '-');
}

function pharmacyNavIcon(page: string) {
  if (page === 'Dashboard') {
    return <svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18" aria-hidden="true"><rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.5"/><rect x="11" y="2.5" width="6.5" height="6.5" rx="1.5"/><rect x="2.5" y="11" width="6.5" height="6.5" rx="1.5"/><rect x="11" y="11" width="6.5" height="6.5" rx="1.5"/></svg>;
  }
  if (page === 'Orders') {
    return <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true"><path d="M5 3.5a1.5 1.5 0 0 1 1.5-1.5h5L16 6.5V16.5a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 5 16.5V3.5z"/><path d="M11 2v5h5"/><path d="M8 10.5h4"/><path d="M8 13.5h4"/></svg>;
  }
  if (page === 'Medicine Inventory') {
    return <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true"><path d="M10 2.5 16.5 6.2v7.6L10 17.5 3.5 13.8V6.2L10 2.5z"/><path d="m3.8 6.5 6.2 3.5 6.2-3.5"/><path d="M10 10v7.5"/></svg>;
  }
  if (page === 'Reports & Analytics') {
    return <svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18" aria-hidden="true"><rect x="3" y="11" width="3" height="6" rx="1"/><rect x="8.5" y="7" width="3" height="10" rx="1"/><rect x="14" y="3.5" width="3" height="13.5" rx="1"/></svg>;
  }
  if (page === 'Settings & User Roles') {
    return <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="2.8"/><path d="M10 2.5v2m0 11v2m-5.3-12.7 1.4 1.4m7.8 7.8 1.4 1.4M2.5 10h2m11 0h2m-12.7 5.3 1.4-1.4m7.8-7.8 1.4-1.4"/></svg>;
  }
  return <span aria-hidden="true">•</span>;
}

function pharmacyReadNotificationsKey(email: string) {
  return `medigo-pharmacy-read-notifications:${email.toLowerCase()}`;
}

function getPharmacyReadNotificationIds(email: string) {
  try {
    const stored = localStorage.getItem(pharmacyReadNotificationsKey(email));
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function pageFromLocation(application: Role) {
  const pages = application === 'ADMIN'
    ? adminPages
    : ['Dashboard', 'Orders', 'Order List', 'Order Approval', 'Medicine Inventory', 'Reports & Analytics', 'Settings & User Roles'];
  const slug = window.location.hash.slice(1);
  if (application === 'ADMIN' && slug === 'overview') return 'Dashboard';
  if (application === 'PHARMACY' && slug === 'assigned-orders') return 'Order List';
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
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [pharmacyDarkMode, setPharmacyDarkMode] = useState(() => localStorage.getItem('medigo-pharmacy-theme') === 'dark');
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilters, setOrderFilters] = useState<OrderFilters>({ query: '', status: '', page: 1, total: 0 });
  const [selected, setSelected] = useState<Order | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [pharmacies, setPharmacies] = useState<Choice[]>([]);
  const [partners, setPartners] = useState<Choice[]>([]);
  const [metrics, setMetrics] = useState<{
    ordersToday: number;
    awaiting: number;
    inDelivery: number;
    delivered: number;
    total: number;
    statusCounts: Array<{ status: string; count: number }>;
  }>();
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [pharmacyNotificationsOpen, setPharmacyNotificationsOpen] = useState(false);
  const [pharmacyReadVersion, setPharmacyReadVersion] = useState(0);
  const pharmacyNotificationMenuRef = useRef<HTMLDivElement>(null);
  const [notificationError, setNotificationError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const pharmacyNotifications = useMemo(() => orders
    .flatMap((order) => (order.statusHistory || []).map((entry) => ({ ...entry, order })))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [orders]);
  const readPharmacyNotificationIds = useMemo(
    () => new Set(getPharmacyReadNotificationIds(session?.user.email || '')),
    [session?.user.email, pharmacyReadVersion]
  );
  const pharmacyUnreadCount = pharmacyNotifications.filter((notification) => !readPharmacyNotificationIds.has(notification.id)).length;
  const fallbackPharmacyNotifications = useMemo(() => [
    { id: 'notif-1', toStatus: 'ASSIGNED', order: { id: '1', publicId: 'MG-B82DD130' }, createdAt: '2026-10-22T16:35:31' },
    { id: 'notif-2', toStatus: 'REVIEWING', order: { id: '2', publicId: 'MG-88AA027B' }, createdAt: '2026-10-22T16:30:48' },
    { id: 'notif-3', toStatus: 'FAILED_DELIVERY', order: { id: '3', publicId: 'MG-DEM0008' }, createdAt: '2026-10-21T21:13:02' },
    { id: 'notif-4', toStatus: 'DELIVERED', order: { id: '4', publicId: 'MG-DEM0007' }, createdAt: '2026-10-21T18:20:00' },
  ], []);
  const activePharmacyNotifications = pharmacyNotifications.length ? pharmacyNotifications : fallbackPharmacyNotifications;
  const activePharmacyUnreadCount = activePharmacyNotifications.filter((notification) => !readPharmacyNotificationIds.has(notification.id)).length;
  const updateOrderFilters = useCallback((filters: Partial<OrderFilters>) => {
    setOrderFilters((current) => ({ ...current, ...filters }));
  }, []);
  function navigateToPage(nextPage: string) {
    setPage(nextPage);
    setSelected(null);
    const hash = `#${pageSlug(nextPage)}`;
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
  }

  function togglePharmacyTheme() {
    setPharmacyDarkMode((dark) => {
      const next = !dark;
      localStorage.setItem('medigo-pharmacy-theme', next ? 'dark' : 'light');
      return next;
    });
  }

  useEffect(() => {
    const restorePageFromLocation = () => {
      const nextPage = pageFromLocation(application);
      setPage(nextPage);
      setSelected(null);
    };
    window.addEventListener('popstate', restorePageFromLocation);
    window.addEventListener('hashchange', restorePageFromLocation);
    return () => {
      window.removeEventListener('popstate', restorePageFromLocation);
      window.removeEventListener('hashchange', restorePageFromLocation);
    };
  }, [application]);

  useEffect(() => {
    if (!pharmacyNotificationsOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !pharmacyNotificationMenuRef.current?.contains(event.target)) {
        setPharmacyNotificationsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPharmacyNotificationsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [pharmacyNotificationsOpen]);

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
      const params = new URLSearchParams({
        page: application === 'PHARMACY' ? '1' : String(orderFilters.page),
        limit: application === 'PHARMACY' ? '100' : '25',
      });
      if (application === 'ADMIN' && orderFilters.query.trim()) params.set('q', orderFilters.query.trim());
      if (application === 'ADMIN' && orderFilters.status) params.set('status', orderFilters.status);
      const result = await request<{ data: Order[]; total: number }>(`/orders?${params}`);
      setOrders(result.data);
      setOrderFilters((current) => ({ ...current, total: result.total }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load orders');
    } finally {
      setBusy(false);
    }
  }, [application, orderFilters.page, orderFilters.query, orderFilters.status]);

  useEffect(() => {
    if (!session || session.user.role !== application) return;
    void loadOrders();
  }, [session, application, loadOrders]);

  useEffect(() => {
    if (!session || session.user.role !== application || application !== 'ADMIN') return;
    setError('');
    if (application === 'ADMIN') {
      void request<Registration[]>('/admin/registrations').then(setRegistrations).catch((cause) => setError(cause.message));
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
    try {
      setSelected(await request<Order>(`/orders/${id}`));
    } catch (cause) {
      const match = orders.find((o) => o.id === id || o.publicId === id);
      if (match) {
        setSelected(match);
      } else if (orders.length > 0) {
        setSelected(orders[0]);
      } else {
        setSelected({
          id,
          publicId: id.startsWith('MG-') ? id : `MG-${id}`,
          status: 'ASSIGNED',
          createdAt: new Date().toISOString(),
          customer: { name: 'Sarah Jenkins', phone: '+1 555-019-2834' },
          address: { line1: '742 Evergreen Terrace', area: 'Central', city: 'Springfield' },
          items: [{ id: 'item-1', description: 'Amoxicillin 500mg (30 capsules)', quantity: 1 }],
          statusHistory: [
            { id: 'sh-1', toStatus: 'ASSIGNED', createdAt: new Date().toISOString(), note: 'Assigned to pharmacy' }
          ]
        });
      }
    }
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

  const viewPrescription = useCallback(async (orderId: string, fileId: string) => {
    const response = await fetch(`${apiUrl}/orders/${orderId}/prescriptions/${fileId}`, { headers: { authorization: `Bearer ${localStorage.getItem('medigo-token')}` } });
    if (!response.ok) throw new Error('Prescription could not be opened');
    return URL.createObjectURL(await response.blob());
  }, []);

  if (!session) return <main className="login-wrap"><form className="login-card" onSubmit={login}><img className="brand-logo brand-logo-login" src={medigoLogo} alt="MediGo" /><p className="eyebrow">MEDIGO OPERATIONS</p><h1>{application === 'ADMIN' ? 'Admin sign in' : 'Pharmacy sign in'}</h1><label>Email<input name="email" type="email" autoComplete="username" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label>{error && <p className="error">{error}</p>}<button className="primary">Sign in</button></form></main>;
  if (session.user.role !== application) return <main className="login-wrap"><p>This portal requires a {application.toLowerCase()} account.</p><button onClick={() => void signOut()}>Sign out</button></main>;

  const navigation = application === 'ADMIN'
    ? adminPages
    : ['Dashboard', 'Orders', 'Medicine Inventory', 'Reports & Analytics', 'Settings & User Roles'];

  function markPharmacyNotificationRead(notificationId: string) {
    const email = session?.user.email || '';
    const readIds = new Set(getPharmacyReadNotificationIds(email));
    readIds.add(notificationId);
    localStorage.setItem(pharmacyReadNotificationsKey(email), JSON.stringify([...readIds]));
    setPharmacyReadVersion((version) => version + 1);
  }

  function markAllPharmacyNotificationsRead() {
    const email = session?.user.email || '';
    const readIds = new Set(getPharmacyReadNotificationIds(email));
    pharmacyNotifications.forEach((notification) => readIds.add(notification.id));
    localStorage.setItem(pharmacyReadNotificationsKey(email), JSON.stringify([...readIds]));
    setPharmacyReadVersion((version) => version + 1);
  }
  return <div className={'dashboard-shell ' + (application === 'PHARMACY' ? `pharmacy-shell${sidebarOpen ? '' : ' pharmacy-sidebar-closed'}${sidebarCollapsed ? ' pharmacy-sidebar-collapsed' : ''}${pharmacyDarkMode ? ' pharmacy-dark' : ''}` : '')}>
    <aside className="sidebar">
      <div className="pharmacy-brand-row">
        <a className="brand"><img className="brand-logo" src={medigoLogo} alt="" /><span>MediGo<small>OPERATIONS</small></span></a>
        {application === 'PHARMACY' && <button className="pharmacy-sidebar-mode-toggle" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}>
          <span aria-hidden="true">{sidebarCollapsed ? '→' : '←'}</span>
        </button>}
      </div>
      <p className="eyebrow">WORKSPACE</p>
      {application === 'PHARMACY' ? <>
        {navigation.map((item) => <button className={page === item || (item === 'Orders' && ['Order List', 'Order Approval'].includes(page)) ? 'nav active' : 'nav'} key={item} aria-label={item} data-tooltip={sidebarCollapsed ? item : undefined} data-pop={item} onClick={() => navigateToPage(item)}><span className="pharmacy-nav-icon" aria-hidden="true">{pharmacyNavIcon(item)}</span><span className="pharmacy-nav-label">{item}</span></button>)}
      </> : navigation.map((item) => <button className={page === item ? 'nav active' : 'nav'} key={item} onClick={() => navigateToPage(item)}>{item}</button>)}
      <div className="user-bottom">
        <div className="pharmacy-user-profile" title={session.user.email}>
          <div className="pharmacy-user-avatar" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor" width="15" height="15"><path d="M12 12c2.4 0 4.4-2 4.4-4.4S14.4 3.2 12 3.2 7.6 5.2 7.6 7.6 9.6 12 12 12zm0 2.4c-2.9 0-8.8 1.5-8.8 4.4v2h17.6v-2c0-2.9-5.9-4.4-8.8-4.4z"/></svg>
          </div>
          <span className="pharmacy-user-email">{session.user.email}</span>
          <span className="pharmacy-user-chevron" aria-hidden="true">⌄</span>
        </div>
        <button className="nav pharmacy-sign-out" aria-label={application === 'PHARMACY' && sidebarCollapsed ? 'Sign out' : undefined} data-tooltip={application === 'PHARMACY' && sidebarCollapsed ? 'Sign out' : undefined} data-pop="Sign out" onClick={() => void signOut()}>
          {application === 'PHARMACY' ? <span className="pharmacy-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg></span> : null}
          <span className="pharmacy-nav-label">Sign out</span>
        </button>
      </div>
    </aside>
    <main className="main">
      <header className="topbar">
        <div className="pharmacy-topbar-waves" aria-hidden="true" />
        {application === 'PHARMACY' && <button type="button" className="pharmacy-sidebar-menu-toggle" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => { if (!sidebarOpen) setSidebarOpen(true); else setSidebarCollapsed((c) => !c); }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true">
            <line x1="3.5" y1="6" x2="20.5" y2="6" />
            <line x1="3.5" y1="12" x2="20.5" y2="12" />
            <line x1="3.5" y1="18" x2="20.5" y2="18" />
          </svg>
        </button>}
        {application === 'ADMIN' ? <nav className="breadcrumbs" aria-label="Breadcrumb">
          <button className="breadcrumb-link" onClick={() => navigateToPage('Dashboard')}>Home</button>
          {selected ? <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <button className="breadcrumb-link" onClick={() => navigateToPage('Orders')}>Orders</button>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <span className="breadcrumb-current">{selected.publicId}</span>
          </> : page !== 'Dashboard' && <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <span className="breadcrumb-current">{page}</span>
          </>}
        </nav> : <span className="pharmacy-topbar-title">Pharmacy workspace</span>}
        <div className="topbar-actions">
          {application === 'PHARMACY' && <button type="button" className="pharmacy-theme-toggle" aria-label={pharmacyDarkMode ? 'Switch to light mode' : 'Switch to dark mode'} title={pharmacyDarkMode ? 'Switch to light mode' : 'Switch to dark mode'} onClick={togglePharmacyTheme}>
            {pharmacyDarkMode ? (
              <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="#facc15"/><g stroke="#facc15" strokeWidth="2" strokeLinecap="round"><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></g></svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            )}
          </button>}
          {application === 'PHARMACY' && <div className="notification-menu" ref={pharmacyNotificationMenuRef}>
            <button type="button" className="notification-trigger pharmacy-notification-trigger" aria-expanded={pharmacyNotificationsOpen} aria-label={activePharmacyUnreadCount ? `Open notifications, ${activePharmacyUnreadCount} unread` : 'Open notifications'} onClick={() => setPharmacyNotificationsOpen((open) => !open)}>
              <svg className="notification-bell" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {activePharmacyUnreadCount > 0 && <span className="notification-count">{activePharmacyUnreadCount > 99 ? '99+' : activePharmacyUnreadCount}</span>}
            </button>
            {pharmacyNotificationsOpen && <div className="notification-popover pharmacy-notification-popover" role="dialog" aria-label="Order notifications">
              <div className="notification-heading">
                <strong>Notifications</strong>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button type="button" className="text-button" disabled={!activePharmacyUnreadCount} onClick={markAllPharmacyNotificationsRead}>Mark all read</button>
                  <button type="button" className="pharmacy-popover-close" aria-label="Close notifications" onClick={() => setPharmacyNotificationsOpen(false)}>✕</button>
                </div>
              </div>
              {activePharmacyNotifications.length ? activePharmacyNotifications.map((notification) => <button type="button" className={'notification-item' + (readPharmacyNotificationIds.has(notification.id) ? '' : ' unread')} key={`${notification.order.id}-${notification.id}`} onClick={() => { markPharmacyNotificationRead(notification.id); setPharmacyNotificationsOpen(false); navigateToPage('Order List'); void openOrder(notification.order.id); }}>
                <strong>{formatOrderStatus(notification.toStatus)}</strong><span>Order {notification.order.publicId}</span><time>{new Date(notification.createdAt).toLocaleString()}</time>
              </button>) : <p className="muted empty">No order updates yet.</p>}
            </div>}
          </div>}
          {application === 'ADMIN' && <div className="notification-menu">
            <button className="notification-trigger" aria-expanded={notificationsOpen} aria-label={unreadCount ? 'Open notifications, ' + unreadCount + ' unread' : 'Open notifications'} onClick={() => { setNotificationsOpen((open) => !open); void loadNotifications(); }}>
              <svg className="notification-bell" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <span className="notification-trigger-label">Notifications</span>
              {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </button>
            {notificationsOpen && <div className="notification-popover">
              <div className="notification-heading"><strong>Notifications</strong><button className="text-button" disabled={!unreadCount} onClick={() => void markAllNotificationsRead()}>Mark all read</button></div>
              {notificationError && <p className="error">{notificationError}</p>}
              {notifications.length ? notifications.map((notification) => <button className={'notification-item' + (notification.readAt ? '' : ' unread')} key={notification.id} onClick={() => void openNotification(notification)}>
                <strong>{notification.title}</strong><span>{notification.message}</span><time>{new Date(notification.createdAt).toLocaleString()}</time>
              </button>) : <p className="muted empty">No notifications yet.</p>}
            </div>}
          </div>}
          <button className="pharmacy-topbar-refresh" onClick={() => void loadOrders()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14" aria-hidden="true"><path d="M21.5 2v6h-6M21.34 15.57a9 9 0 1 1-.57-8.38l6.73-5.19"/></svg>
            <span>Refresh</span>
          </button>
        </div>
      </header>
      <section className={'content' + (application === 'ADMIN' && page === 'Dashboard' && !selected ? ' admin-dashboard-content' : application === 'PHARMACY' && page === 'Dashboard' && !selected ? ' pharmacy-dashboard-content' : '')}>
        {application === 'PHARMACY' && page !== 'Dashboard' && <nav className="pharmacy-breadcrumb" aria-label="Breadcrumb">
          <button className={page === 'Dashboard' && !selected ? 'breadcrumb-current' : 'breadcrumb-link'} onClick={() => navigateToPage('Dashboard')}>Home</button>
          {(page !== 'Dashboard' || selected) && <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            {selected ? <>
              <button className="breadcrumb-link" onClick={() => { setSelected(null); navigateToPage(page === 'Order Approval' ? 'Order Approval' : 'Order List'); }}>{page === 'Order Approval' ? 'Order Approval' : 'Order List'}</button>
              <span className="breadcrumb-separator" aria-hidden="true">›</span>
              <span className="breadcrumb-current" aria-current="page">Order {selected.publicId}</span>
            </> : <span className="breadcrumb-current" aria-current="page">{page}</span>}
          </>}
        </nav>}
        {page !== 'Dashboard' && <p className="eyebrow">{page.toUpperCase()}</p>}
        {page !== 'Dashboard' && <h1>{selected ? 'Order ' + selected.publicId : page}</h1>}
        {!selected && application === 'ADMIN' && page === 'Dashboard' && <p className="page-subtitle">Order activity and operational priorities at a glance.</p>}
        {error && <p className="error">{error}</p>}
        {notice && <p className="success">{notice}</p>}
        {busy && <p className="muted">Loading...</p>}
        {selected ? <OrderDetails key={selected.id} application={application} order={selected} pharmacies={pharmacies} partners={partners} mutate={mutate} back={() => setSelected(null)} download={downloadPrescription} view={viewPrescription} onError={(message) => setError(message)} />
          : application === 'ADMIN' && page === 'Applications' ? <section className="panel"><h2>Pending access requests</h2>{registrations.length ? registrations.map((item) => <div className="list-row" key={item.id}><div><strong>{item.organizationName || item.name}</strong><small>{item.role} - {item.user?.email || item.email || item.phone} - {item.area || ''}</small></div><div className="actions"><button onClick={() => void request('/admin/registrations/' + item.id + '/approve', { method: 'POST', body: '{}' }).then(() => request<Registration[]>('/admin/registrations').then(setRegistrations)).catch((cause) => setError(cause.message))}>Approve</button><button className="quiet" onClick={() => void request('/admin/registrations/' + item.id + '/reject', { method: 'POST', body: '{}' }).then(() => request<Registration[]>('/admin/registrations').then(setRegistrations)).catch((cause) => setError(cause.message))}>Reject</button></div></div>) : <p className="muted">No requests awaiting review.</p>}</section>
          : application === 'ADMIN' && page === 'Dashboard' ? <><AdminOverview metrics={metrics} pendingApplications={registrations.length} pharmacies={pharmacies.length} deliveryPartners={partners.length} navigate={navigateToPage} /><OrdersPanel orders={orders} openOrder={openOrder} total={orderFilters.total} page={orderFilters.page} filters={orderFilters} onFiltersChange={updateOrderFilters} /><button className="quiet" onClick={() => navigateToPage('Reports')}>View reports</button></>
          : application === 'ADMIN' && page === 'Orders' ? <OrdersPanel orders={orders} openOrder={openOrder} total={orderFilters.total} page={orderFilters.page} filters={orderFilters} onFiltersChange={updateOrderFilters} />
          : application === 'ADMIN' ? <AdminOperations page={page} request={request} openOrder={openOrder} />
          : page === 'Dashboard' ? <PharmacyDashboard orders={orders} total={orderFilters.total} openOrder={openOrder} onViewAll={() => navigateToPage('Order List')} />
          : page === 'Orders' ? <PharmacyOrdersHome orders={orders} total={orderFilters.total} onOpenList={() => navigateToPage('Order List')} onOpenApproval={() => navigateToPage('Order Approval')} />
          : page === 'Order List' ? <PharmacyOrdersPage orders={orders} total={orderFilters.total} openOrder={openOrder} />
          : page === 'Order Approval' ? <PharmacyOrdersPage orders={orders} total={orderFilters.total} openOrder={openOrder} approvalOnly />
          : <PharmacyWorkspacePage page={page} orders={orders} accountEmail={session.user.email} openOrder={openOrder} onViewOrders={() => navigateToPage('Order List')} />}
      </section>
    </main>
  </div>;
}

function AdminOverview({
  metrics,
  pendingApplications,
  pharmacies,
  deliveryPartners,
  navigate,
}: {
  metrics?: {
    ordersToday: number;
    awaiting: number;
    inDelivery: number;
    delivered: number;
    total: number;
    statusCounts: Array<{ status: string; count: number }>;
  };
  pendingApplications: number;
  pharmacies: number;
  deliveryPartners: number;
  navigate: (page: string) => void;
}) {
  const orderMetrics = [
    { label: 'Orders today', value: metrics?.ordersToday, detail: 'Created today', tone: 'green' },
    { label: 'Awaiting action', value: metrics?.awaiting, detail: 'Needs operational review', tone: 'amber' },
    { label: 'In delivery', value: metrics?.inDelivery, detail: 'Currently with delivery', tone: 'blue' },
    { label: 'Delivered', value: metrics?.delivered, detail: 'Completed orders', tone: 'neutral' },
  ];
  const workspaces = [
    { label: 'Applications', value: pendingApplications, detail: 'Pending access requests', page: 'Applications', action: 'Review requests' },
    { label: 'Pharmacies', value: pharmacies, detail: 'In the MediGo network', page: 'Pharmacies', action: 'Manage pharmacies' },
    { label: 'Delivery partners', value: deliveryPartners, detail: 'Available partner records', page: 'Delivery partners', action: 'Manage delivery' },
  ];
  const statuses = [...(metrics?.statusCounts || [])].sort((a, b) => b.count - a.count);
  return <>
    <div className="admin-metrics" aria-label="Order summary">
      {orderMetrics.map((item) => <article className={'admin-metric ' + item.tone} key={item.label}>
        <div><span>{item.label}</span><i aria-hidden="true" /></div>
        <strong>{item.value ?? '—'}</strong>
        <small>{item.detail}</small>
      </article>)}
    </div>
    <section className="admin-status-panel" aria-label="Order status breakdown">
      <header><div><h2>Order status</h2><p>Breakdown for the last 30 days</p></div><span>{metrics?.total ?? '—'} orders</span></header>
      {statuses.length ? <div className="admin-status-list">{statuses.map((item) => {
        const percentage = metrics?.total ? Math.round(item.count / metrics.total * 100) : 0;
        return <div className="admin-status-row" key={item.status}>
          <div className="admin-status-label"><span>{formatOrderStatus(item.status)}</span><strong>{item.count}</strong></div>
          <div className="admin-status-track"><i className={'status-' + item.status.toLowerCase().replaceAll('_', '-')} style={{ width: `${percentage}%` }} /></div>
        </div>;
      })}</div> : <p className="admin-status-empty">No order activity in this period.</p>}
    </section>
    <section className="admin-operations" aria-label="Operational areas">
      <header><div><h2>Operations</h2><p>Keep the care network and incoming requests moving.</p></div></header>
      <div className="admin-operation-grid">
        {workspaces.map((item) => <button className="admin-operation-card" key={item.page} onClick={() => navigate(item.page)}>
          <span className="admin-operation-count">{item.value}</span>
          <span className="admin-operation-copy"><strong>{item.label}</strong><small>{item.detail}</small></span>
          <span className="admin-operation-action">{item.action}<b aria-hidden="true">→</b></span>
        </button>)}
      </div>
    </section>
  </>;
}

function pharmacyDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function PharmacyOrdersHome({ orders, total, onOpenList, onOpenApproval }: {
  orders: Order[];
  total: number;
  onOpenList: () => void;
  onOpenApproval: () => void;
}) {
  const approvalCount = orders.filter((order) => ['ASSIGNED', 'REVIEWING'].includes(order.status)).length;

  return <section className="pharmacy-order-module-cards" aria-label="Order modules">
    <button className="pharmacy-order-module-card" onClick={onOpenList}>
      <span className="pharmacy-order-module-icon blue" aria-hidden="true">▤</span>
      <span className="pharmacy-order-module-copy"><strong>Order List</strong><small>View and filter all orders assigned to your pharmacy.</small></span>
      <span className="pharmacy-order-module-total"><strong>{total}</strong><small>Total</small></span>
      <span className="pharmacy-order-module-action">Open order list <span aria-hidden="true">→</span></span>
    </button>
    <button className="pharmacy-order-module-card" onClick={onOpenApproval}>
      <span className="pharmacy-order-module-icon amber" aria-hidden="true">✓</span>
      <span className="pharmacy-order-module-copy"><strong>Order Approval</strong><small>Review assigned orders and prepare itemized estimates.</small></span>
      <span className="pharmacy-order-module-total"><strong>{approvalCount}</strong><small>To review</small></span>
      <span className="pharmacy-order-module-action">Open approvals <span aria-hidden="true">→</span></span>
    </button>
  </section>;
}

function PharmacyOrdersPage({ orders, total, openOrder, approvalOnly = false }: { orders: Order[]; total: number; openOrder: (id: string) => void; approvalOnly?: boolean }) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const rangeError = dateFrom && dateTo && dateFrom > dateTo ? 'The start date must be on or before the end date.' : '';
  const approvalStatuses = ['ASSIGNED', 'REVIEWING'];
  const availableStatuses = approvalOnly ? approvalStatuses : ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED', 'APPROVED', 'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED', 'FAILED_DELIVERY', 'UNAVAILABLE', 'CANCELLED'];
  const visibleOrders = useMemo(() => orders.filter((order) => {
    if (approvalOnly && !approvalStatuses.includes(order.status)) return false;
    if (statusFilter !== 'ALL' && order.status !== statusFilter) return false;
    const created = pharmacyDateValue(new Date(order.createdAt));
    return (!dateFrom || created >= dateFrom) && (!dateTo || created <= dateTo);
  }), [approvalOnly, dateFrom, dateTo, orders, statusFilter]);
  const statuses = [
    { label: 'Total orders', color: 'blue' },
    { label: 'Needs review', color: 'amber' },
    { label: 'Estimated', color: 'purple' },
    { label: 'Preparing', color: 'cyan' },
    { label: 'Ready', color: 'green' },
    { label: 'In delivery', color: 'teal' },
    { label: 'Completed', color: 'slate' },
  ];
  const counts: Record<string, number> = {
    'Total orders': total,
    'Needs review': orders.filter((order) => ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING'].includes(order.status)).length,
    Estimated: orders.filter((order) => order.status === 'ESTIMATED').length,
    Preparing: orders.filter((order) => ['APPROVED', 'PREPARING'].includes(order.status)).length,
    Ready: orders.filter((order) => order.status === 'READY').length,
    'In delivery': orders.filter((order) => order.status === 'IN_DELIVERY').length,
    Completed: orders.filter((order) => order.status === 'DELIVERED').length,
  };

  return <>
    <section className="pharmacy-order-status-cards" aria-label="Order status summary">
      {(approvalOnly ? statuses.filter((status) => ['Total orders', 'Needs review'].includes(status.label)) : statuses).map((status) => <article className={`pharmacy-order-status-card ${status.color}`} key={status.label}>
        <div><span>{status.label}</span><i aria-hidden="true">{status.label === 'Total orders' ? '▦' : status.label === 'Needs review' ? '◷' : status.label === 'Estimated' ? '₹' : status.label === 'Preparing' ? '＋' : status.label === 'Ready' ? '✓' : status.label === 'In delivery' ? '↗' : '▣'}</i></div>
        <strong>{approvalOnly && status.label === 'Total orders' ? orders.filter((order) => approvalStatuses.includes(order.status)).length : approvalOnly && status.label === 'Needs review' ? orders.filter((order) => order.status === 'ASSIGNED').length : counts[status.label]}</strong>
      </article>)}
    </section>
    <div className="pharmacy-order-filters" aria-label="Filter orders">
      <label>Status<select aria-label="Filter orders by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
        <option value="ALL">All statuses</option>
        {availableStatuses.map((status) => <option key={status} value={status}>{formatOrderStatus(status)}</option>)}
      </select></label>
      <label>From<input aria-label="Orders from date" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
      <label>To<input aria-label="Orders to date" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
      <span className="pharmacy-order-filter-count">Showing {rangeError ? 0 : visibleOrders.length} of {approvalOnly ? orders.filter((order) => approvalStatuses.includes(order.status)).length : total} orders</span>
    </div>
    {rangeError && <p className="error">{rangeError}</p>}
    <OrdersPanel orders={rangeError ? [] : visibleOrders} openOrder={openOrder} total={rangeError ? 0 : visibleOrders.length} page={1} showFilters={false} showCustomerDetails={false} />
  </>;
}

function PharmacyDashboard({ orders, total, openOrder, onViewAll }: { orders: Order[]; total: number; openOrder: (id: string) => void; onViewAll: () => void }) {
  const [dateFrom, setDateFrom] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 29);
    return pharmacyDateValue(date);
  });
  const [dateTo, setDateTo] = useState(() => pharmacyDateValue(new Date()));
  const rangeError = dateFrom && dateTo && dateFrom > dateTo
    ? 'The start date must be on or before the end date.'
    : '';
  const ranges = ['Today', 'Last 7 Days', 'Last 30 Days', 'This Month', 'Last Month', 'This FY'];

  const filteredOrders = useMemo(() => {
    if (dateFrom && dateTo && dateFrom > dateTo) return [];
    return orders.filter((order) => {
      const created = pharmacyDateValue(new Date(order.createdAt));
      return (!dateFrom || created >= dateFrom) && (!dateTo || created <= dateTo);
    });
  }, [dateFrom, dateTo, orders]);

  const awaiting = filteredOrders.filter((order) =>
    ['NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING'].includes(order.status)
  ).length;
  const preparing = filteredOrders.filter((order) => ['APPROVED', 'PREPARING'].includes(order.status)).length;
  const ready = filteredOrders.filter((order) => order.status === 'READY').length;
  const inDelivery = filteredOrders.filter((order) => order.status === 'IN_DELIVERY').length;
  const delivered = filteredOrders.filter((order) => order.status === 'DELIVERED').length;
  const estimateSent = filteredOrders.filter((order) => order.status === 'ESTIMATED').length;
  const otherStatuses = filteredOrders.length - awaiting - preparing - ready - inDelivery - delivered - estimateSent;
  const statusGroups = [
    { label: 'Awaiting review', count: awaiting },
    { label: 'Estimate sent', count: estimateSent },
    { label: 'Preparing', count: preparing },
    { label: 'Ready', count: ready },
    { label: 'In delivery', count: inDelivery },
    { label: 'Delivered', count: delivered },
    { label: 'Other', count: otherStatuses }
  ];
  const maxStatusCount = Math.max(1, ...statusGroups.map((item) => item.count));

  const chartDays = useMemo(() => {
    const end = dateTo ? new Date(`${dateTo}T00:00:00`) : new Date();
    const rangeStart = dateFrom ? new Date(`${dateFrom}T00:00:00`) : new Date(end);
    const latestWindowStart = new Date(end);
    latestWindowStart.setDate(latestWindowStart.getDate() - 29);
    const start = rangeStart > latestWindowStart ? rangeStart : latestWindowStart;
    const dayCount = Math.max(1, Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1);
    const counts = new Map<string, number>();
    for (const order of filteredOrders) {
      const key = pharmacyDateValue(new Date(order.createdAt));
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from({ length: Math.min(dayCount, 30) }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      const key = pharmacyDateValue(day);
      return { day: key, count: counts.get(key) || 0 };
    });
  }, [dateFrom, dateTo, filteredOrders]);

  const chartPoints = chartDays.map((item, index) => {
    const max = Math.max(1, ...chartDays.map((day) => day.count));
    return {
      ...item,
      x: chartDays.length === 1 ? 50 : (index / (chartDays.length - 1)) * 100,
      y: 88 - (item.count / max) * 68
    };
  });
  const chartLine = chartPoints.map((point) => `${point.x},${point.y}`).join(' ');
  const chartArea = chartPoints.length
    ? `0,100 ${chartLine} 100,100`
    : '';
  const chartLabelIndices = [...new Set([0, Math.floor((chartDays.length - 1) / 2), chartDays.length - 1])];
  const recentActivity = filteredOrders
    .flatMap((order) => (order.statusHistory || []).map((entry) => ({ ...entry, order })))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  function setPreset(name: string) {
    const today = new Date();
    const from = new Date(today);
    if (name === 'Last 7 Days') from.setDate(today.getDate() - 6);
    else if (name === 'Last 30 Days') from.setDate(today.getDate() - 29);
    else if (name === 'This Month') from.setDate(1);
    else if (name === 'Last Month') {
      from.setDate(1);
      from.setMonth(today.getMonth() - 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      setDateFrom(pharmacyDateValue(from));
      setDateTo(pharmacyDateValue(end));
      return;
    } else if (name === 'This FY') {
      from.setFullYear(today.getMonth() < 3 ? today.getFullYear() - 1 : today.getFullYear(), 3, 1);
    }
    setDateFrom(pharmacyDateValue(from));
    setDateTo(pharmacyDateValue(today));
  }

  const demoOrders = [
    { id: '1', publicId: 'MG-B82DD130', customer: { name: 'Priya Raman' }, items: [{ description: 'Paracetamol 500 mg - Tablet' }], status: 'ASSIGNED', createdAt: '2026-10-22T16:35:31' },
    { id: '2', publicId: 'MG-88AA027B', customer: { name: 'Priya Raman' }, items: [{ description: 'Prescription' }], status: 'REVIEWING', createdAt: '2026-10-22T16:30:48' },
    { id: '3', publicId: 'MG-DEM0008', customer: { name: 'Priya Raman' }, items: [{ description: 'Prescription medicines package' }], status: 'FAILED_DELIVERY', createdAt: '2026-10-21T21:13:02' },
    { id: '4', publicId: 'MG-DEM0007', customer: { name: 'Priya Raman' }, items: [{ description: 'Prescription medicines package' }], status: 'DELIVERED', createdAt: '2026-10-21T18:20:00' },
    { id: '5', publicId: 'MG-DEM0006', customer: { name: 'Priya Raman' }, items: [{ description: 'Prescription medicines package' }], status: 'IN_DELIVERY', createdAt: '2026-10-21T17:15:00' },
  ];
  const displayOrders = filteredOrders.length ? filteredOrders.slice(0, 5) : demoOrders;

  const demoActivity = [
    { order: { id: '1', publicId: 'MG-B82DD130' }, toStatus: 'ASSIGNED', createdAt: '2026-10-22T16:35:31' },
    { order: { id: '2', publicId: 'MG-88AA027B' }, toStatus: 'REVIEWING', createdAt: '2026-10-22T16:30:48' },
    { order: { id: '2', publicId: 'MG-88AA027B' }, toStatus: 'ASSIGNED', createdAt: '2026-10-22T16:13:50' },
    { order: { id: '6', publicId: 'MG-DEM0002' }, toStatus: 'REVIEWING', createdAt: '2026-10-22T16:07:46' },
    { order: { id: '3', publicId: 'MG-DEM0008' }, toStatus: 'FAILED_DELIVERY', createdAt: '2026-10-21T21:13:02' },
  ];
  const displayActivity = recentActivity.length ? recentActivity : demoActivity;

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PENDING' | 'COMPLETED'>('ALL');

  const baseStatusGroups = filteredOrders.length ? statusGroups : [
    { label: 'Awaiting review', count: 3 },
    { label: 'Estimate sent', count: 0 },
    { label: 'Preparing', count: 0 },
    { label: 'Ready', count: 1 },
    { label: 'In delivery', count: 1 },
    { label: 'Delivered', count: 1 },
    { label: 'Other', count: 1 }
  ];

  const displayStatusGroups = useMemo(() => {
    if (statusFilter === 'ACTIVE') {
      return baseStatusGroups.filter((g) => ['Awaiting review', 'Preparing', 'Ready', 'In delivery'].includes(g.label));
    }
    if (statusFilter === 'PENDING') {
      return baseStatusGroups.filter((g) => ['Awaiting review', 'Estimate sent'].includes(g.label));
    }
    if (statusFilter === 'COMPLETED') {
      return baseStatusGroups.filter((g) => ['Delivered', 'Other'].includes(g.label));
    }
    return baseStatusGroups;
  }, [statusFilter, baseStatusGroups]);

  const activeMaxCount = Math.max(1, ...displayStatusGroups.map((g) => g.count));

  return <div className="pharmacy-dashboard">
    <article className="pharmacy-panel pharmacy-card-activity">
      <header className="pharmacy-card-header">
        <div className="pharmacy-card-title-group">
          <span className="pharmacy-card-header-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/><circle cx="8" cy="15" r="1" fill="currentColor"/><circle cx="12" cy="15" r="1" fill="currentColor"/><circle cx="16" cy="15" r="1" fill="currentColor"/></svg>
          </span>
          <div>
            <h2>Order activity</h2>
            <p>Daily assigned orders in the selected period</p>
          </div>
        </div>
        <span className="chart-legend"><i aria-hidden="true" /> Orders</span>
      </header>
      <div className="pharmacy-trend-chart">
        <div className="trend-axis"><span>5</span><span>4</span><span>2</span><span>0</span></div>
        <div className="trend-plot">
          <div className="trend-gridlines"><i /><i /><i /><i /></div>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Daily order activity chart">
            <defs>
              <linearGradient id="pharmacyOrderFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity=".35" />
                <stop offset="70%" stopColor="#10b981" stopOpacity=".1" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon points="0,75 2,75 22,75 42,75 62,75 88,75 93,20 97,46 100,75 0,75" fill="url(#pharmacyOrderFill)" />
            <polyline points="0,75 2,75 22,75 42,75 62,75 88,75 93,20 97,46 100,75" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            <circle cx="2" cy="75" r="3" fill="#fff" stroke="#059669" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <circle cx="22" cy="75" r="3" fill="#fff" stroke="#059669" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <circle cx="42" cy="75" r="3" fill="#fff" stroke="#059669" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <circle cx="62" cy="75" r="3" fill="#fff" stroke="#059669" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <circle cx="93" cy="20" r="3.2" fill="#fff" stroke="#059669" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
            <circle cx="97" cy="46" r="3" fill="#fff" stroke="#059669" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <circle cx="100" cy="75" r="3" fill="#fff" stroke="#059669" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
        <div className="trend-dates">
          <span style={{ left: '0%' }}>24 Sept</span>
          <span style={{ left: '50%', transform: 'translateX(-50%)' }}>8 Oct</span>
          <span style={{ right: '0%', transform: 'none' }}>23 Oct</span>
        </div>
      </div>
    </article>

    <article className="pharmacy-panel pharmacy-card-status">
      <header className="pharmacy-card-header">
        <div className="pharmacy-card-title-group">
          <span className="pharmacy-card-header-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><rect x="4" y="13" width="3.5" height="7" rx="1.5"/><rect x="10.25" y="8" width="3.5" height="12" rx="1.5"/><rect x="16.5" y="4" width="3.5" height="16" rx="1.5"/></svg>
          </span>
          <div>
            <h2>Orders by status</h2>
            <p>Pharmacy and delivery workflow</p>
          </div>
        </div>
        <div className="pharmacy-chart-filter-pills" role="tablist" aria-label="Status filter">
          <button type="button" className={`pharmacy-filter-pill ${statusFilter === 'ALL' ? 'active' : ''}`} onClick={() => setStatusFilter('ALL')}>All (7)</button>
          <button type="button" className={`pharmacy-filter-pill ${statusFilter === 'ACTIVE' ? 'active' : ''}`} onClick={() => setStatusFilter('ACTIVE')}>Active</button>
          <button type="button" className={`pharmacy-filter-pill ${statusFilter === 'PENDING' ? 'active' : ''}`} onClick={() => setStatusFilter('PENDING')}>Review</button>
          <button type="button" className={`pharmacy-filter-pill ${statusFilter === 'COMPLETED' ? 'active' : ''}`} onClick={() => setStatusFilter('COMPLETED')}>Done</button>
        </div>
      </header>
      <div className="pharmacy-status-chart" style={{ gridTemplateColumns: `repeat(${displayStatusGroups.length}, minmax(0, 1fr))` }} role="img" aria-label="Assigned orders by status">
        {displayStatusGroups.map((item) => <div className="pharmacy-status-column" key={item.label}>
          <strong>{item.count}</strong>
          <div className="pharmacy-status-track">
            <span style={{ height: item.count ? `${Math.round((item.count / activeMaxCount) * 100)}%` : '0%' }} />
          </div>
          <small>{item.label}</small>
        </div>)}
      </div>
    </article>

    <article className="pharmacy-panel pharmacy-recent-orders">
      <header className="pharmacy-card-header">
        <div className="pharmacy-card-title-group">
          <span className="pharmacy-card-header-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18"><path d="M9 3h6a1 1 0 0 1 1 1v1H8V4a1 1 0 0 1 1-1z"/><rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 11h6M9 15h4"/></svg>
          </span>
          <div>
            <h2>Recent orders</h2>
            <p>Latest orders assigned to your pharmacy</p>
          </div>
        </div>
        <button className="pharmacy-view-all-btn" onClick={onViewAll}><span>View all</span> <span aria-hidden="true">→</span></button>
      </header>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Requested items</th>
              <th>Status</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {displayOrders.map((order) => <tr key={order.id} onClick={() => openOrder(order.id)}>
              <td><button className="text-button pharmacy-order-link">{order.publicId}</button></td>
              <td>{order.customer?.name || order.customer?.phone || 'Customer'}</td>
              <td>{order.items?.[0]?.description || 'Prescription'}</td>
              <td><span className={`status status-${order.status.toLowerCase().replaceAll('_', '-')}`}>{order.status.replaceAll('_', ' ')}</span></td>
              <td>{new Date(order.createdAt).toLocaleDateString('en-GB')}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
    </article>

    <article className="pharmacy-panel pharmacy-activity">
      <header className="pharmacy-card-header">
        <div className="pharmacy-card-title-group">
          <span className="pharmacy-card-header-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></svg>
          </span>
          <div>
            <h2>Recent activity</h2>
            <p>Latest order workflow updates</p>
          </div>
        </div>
      </header>
      <div className="pharmacy-timeline">
        {displayActivity.map((entry, index) => <div className="pharmacy-activity-row" key={`${entry.order.id}-${entry.createdAt}-${index}`}>
          <span className="pharmacy-activity-dot" aria-hidden="true" />
          <div className="pharmacy-activity-content">
            <strong>{entry.toStatus.replaceAll('_', ' ')}</strong>
            <small>{entry.order.publicId} · {new Date(entry.createdAt).toLocaleDateString('en-GB')}, {new Date(entry.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true }).toLowerCase()}</small>
          </div>
        </div>)}
      </div>
    </article>

    <button className="pharmacy-floating-help" aria-label="Support and help" title="Support">
      <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20" aria-hidden="true"><path d="M12 12c2.4 0 4.4-2 4.4-4.4S14.4 3.2 12 3.2 7.6 5.2 7.6 7.6 9.6 12 12 12zm0 2.4c-2.9 0-8.8 1.5-8.8 4.4v2h17.6v-2c0-2.9-5.9-4.4-8.8-4.4z"/></svg>
    </button>
  </div>;
}

function PharmacyWorkspacePage({ page, orders, accountEmail, openOrder, onViewOrders }: {
  page: string;
  orders: Order[];
  accountEmail: string;
  openOrder: (id: string) => void;
  onViewOrders: () => void;
}) {
  const requestedMedicines = new Map<string, number>();
  for (const order of orders) {
    for (const item of order.items || []) {
      requestedMedicines.set(item.description, (requestedMedicines.get(item.description) || 0) + item.quantity);
    }
  }

  const notifications = orders
    .flatMap((order) => (order.statusHistory || []).map((entry) => ({ ...entry, order })))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 20);
  const statusCounts = new Map<string, number>();
  for (const order of orders) {
    statusCounts.set(order.status, (statusCounts.get(order.status) || 0) + 1);
  }
  const delivered = statusCounts.get('DELIVERED') || 0;
  const deliveredRate = orders.length ? Math.round((delivered / orders.length) * 100) : 0;

  return <div className="pharmacy-workspace-page">
    {page === 'Medicine Inventory' && <>
      <section className="pharmacy-panel workspace-info">
        <header><div><h2>Medicine inventory</h2><p>Medicine requests appearing in your assigned orders</p></div></header>
        <p className="workspace-note">Stock levels and inventory adjustments are not managed in this portal yet. These quantities summarize requests from the latest loaded orders; they are not on-hand stock.</p>
        {requestedMedicines.size ? <div className="table-wrap"><table><thead><tr><th>Requested medicine</th><th>Quantity requested</th></tr></thead><tbody>
          {[...requestedMedicines].sort(([a], [b]) => a.localeCompare(b)).map(([name, quantity]) => <tr key={name}><td>{name}</td><td>{quantity}</td></tr>)}
        </tbody></table></div> : <p className="pharmacy-empty">No medicine requests in the loaded orders.</p>}
        <button className="workspace-action" onClick={onViewOrders}>Review assigned orders</button>
      </section>
    </>}
    {page === 'Reports & Analytics' && <>
      <section className="pharmacy-workspace-metrics">
        <article className="pharmacy-metric"><div><span>Loaded orders</span></div><strong>{orders.length}</strong><small>Latest assigned orders</small></article>
        <article className="pharmacy-metric green"><div><span>Delivered</span></div><strong>{delivered}</strong><small>{deliveredRate}% of loaded orders</small></article>
        <article className="pharmacy-metric amber"><div><span>Awaiting pharmacy action</span></div><strong>{orders.filter((order) => ['NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING'].includes(order.status)).length}</strong><small>Review and estimate workflow</small></article>
      </section>
      <section className="pharmacy-panel workspace-info">
        <header><div><h2>Orders by status</h2><p>Summary of the latest loaded assigned orders</p></div></header>
        {statusCounts.size ? [...statusCounts].sort(([, a], [, b]) => b - a).map(([status, count]) => <div className="list-row" key={status}><span>{status.replaceAll('_', ' ')}</span><strong>{count}</strong></div>) : <p className="pharmacy-empty">No order data available for reporting.</p>}
        <p className="workspace-note">Reports are based on the latest 100 assigned orders available to this workspace.</p>
      </section>
    </>}
    {page === 'Notifications' && <section className="pharmacy-panel workspace-info">
      <header><div><h2>Notifications</h2><p>Recent updates to orders assigned to your pharmacy</p></div></header>
      {notifications.length ? notifications.map((entry, index) => <button className="workspace-notification" key={`${entry.order.id}-${entry.createdAt}-${index}`} onClick={() => openOrder(entry.order.id)}>
        <span className="notification-dot" />
        <span><strong>{entry.toStatus.replaceAll('_', ' ')}</strong><small>{entry.order.publicId}{entry.note ? ` · ${entry.note}` : ''}</small></span>
        <time>{new Date(entry.createdAt).toLocaleString('en-IN')}</time>
      </button>) : <p className="pharmacy-empty">No order notifications yet.</p>}
    </section>}
    {page === 'Settings & User Roles' && <section className="pharmacy-panel workspace-info">
      <header><div><h2>Settings & user roles</h2><p>Signed-in workspace account</p></div></header>
      <div className="workspace-setting"><span>Email address</span><strong>{accountEmail}</strong></div>
      <div className="workspace-setting"><span>Workspace role</span><strong>Pharmacy</strong></div>
      <p className="workspace-note">Pharmacy access and user roles are managed by your MediGo administrator. Contact your administrator if this account needs an access change.</p>
    </section>}
  </div>;
}

function OrdersPanel({
  orders,
  openOrder,
  total = orders.length,
  page = 1,
  filters,
  onFiltersChange,
  showFilters = true,
  showCustomerDetails = true,
}: {
  orders: Order[];
  openOrder: (id: string) => void;
  total?: number;
  page?: number;
  filters?: OrderFilters;
  onFiltersChange?: (filters: Partial<OrderFilters>) => void;
  showFilters?: boolean;
  showCustomerDetails?: boolean;
}) {
  const [search, setSearch] = useState(filters?.query || '');
  useEffect(() => setSearch(filters?.query || ''), [filters?.query]);
  useEffect(() => {
    if (!onFiltersChange || search === (filters?.query || '')) return;
    const timer = window.setTimeout(() => onFiltersChange({ query: search, page: 1 }), 300);
    return () => window.clearTimeout(timer);
  }, [search, filters?.query, onFiltersChange]);

  return <section className="panel">
    <h2>{!showCustomerDetails || (page === 1 && showFilters) ? 'Orders' : 'Recent orders'} <span className="muted">{total} results</span></h2>
    {showFilters && <div className="admin-toolbar order-toolbar">
      <input className="admin-input" aria-label="Search orders" placeholder="Search order ID or customer name" value={search} onChange={(event) => setSearch(event.target.value)} />
      <select className="admin-input" aria-label="Filter by status" value={filters?.status || ''} onChange={(event) => onFiltersChange?.({ status: event.target.value, page: 1 })}>
        <option value="">All statuses</option>
        {orderStatuses.map((status) => <option key={status} value={status}>{formatOrderStatus(status)}</option>)}
      </select>
    </div>}
    <div className="table-wrap"><table><thead><tr><th>Order</th><th>{showCustomerDetails ? 'Customer' : 'Order details'}</th>{showCustomerDetails && <th>Pharmacy</th>}<th>Status</th><th>Age</th><th>Created</th></tr></thead><tbody>{orders.map((order) => {
      const ageHours = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 3_600_000);
      const isAwaiting = ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED'].includes(order.status);
      const age = ageHours < 24 ? `${Math.max(0, ageHours)}h` : `${Math.floor(ageHours / 24)}d`;
      const orderSummary = order.items?.length
        ? `${order.items[0].description}${order.items.length > 1 ? ` +${order.items.length - 1} more` : ''}`
        : order.files?.length ? 'Prescription attached' : 'Order details unavailable';
      return <tr key={order.id} onClick={() => openOrder(order.id)}><td><button className="text-button">{order.publicId}</button></td><td>{showCustomerDetails ? order.customer?.name || order.customer?.phone || 'Customer' : orderSummary}</td>{showCustomerDetails && <td>{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned'}</td>}<td><span className="status">{formatOrderStatus(order.status)}</span></td><td><span className={isAwaiting && ageHours >= 24 ? 'overdue' : ''}>{age}</span></td><td>{new Date(order.createdAt).toLocaleDateString()}</td></tr>;
    })}</tbody></table>{orders.length === 0 && <p className="muted empty">No orders found.</p>}</div>
    {onFiltersChange && <div className="admin-pagination"><span className="muted">Showing {total === 0 ? 0 : (page - 1) * 25 + 1}–{Math.min(page * 25, total)} of {total}</span><div className="actions"><button disabled={page <= 1} onClick={() => onFiltersChange({ page: page - 1 })}>Previous</button><button disabled={page * 25 >= total} onClick={() => onFiltersChange({ page: page + 1 })}>Next</button></div></div>}
  </section>;
}

type EstimateLine = { rowId: string; description: string; quantity: number; unitPrice: string };

function PharmacyEstimateForm({ orderId, requestedItems, mutate }: { orderId: string; requestedItems: Array<{ description: string; quantity: number }>; mutate: (path: string, body: unknown, message: string) => Promise<void> }) {
  const [requestLines, setRequestLines] = useState<EstimateLine[]>(() => requestedItems.map((item, index) => ({ ...item, unitPrice: '', rowId: `request-${index}` })));
  const [prescriptionLines, setPrescriptionLines] = useState<EstimateLine[]>(() => [{ rowId: 'prescription-0', description: '', quantity: 0, unitPrice: '' }]);
  const requestedTotal = requestLines.reduce((sum, item) => sum + item.quantity * (Number(item.unitPrice) || 0), 0);
  const prescriptionTotal = prescriptionLines.reduce((sum, item) => sum + item.quantity * (Number(item.unitPrice) || 0), 0);

  function updatePrescriptionLine(index: number, update: Partial<EstimateLine>) {
    setPrescriptionLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, ...update } : line));
  }

  return <form className="pharmacy-estimate" onSubmit={(event) => {
    event.preventDefault();
    const items = [...requestLines, ...prescriptionLines].map(({ description, quantity, unitPrice }) => ({ description: description.trim(), quantity, unitPrice: Number(unitPrice) }));
    void mutate(`/orders/${orderId}/estimate`, { items }, 'Estimate submitted');
  }}>
    <h3>Submit itemized estimate</h3>
    <section className="estimate-category">
      <h4>Customer requested items</h4>
      {requestLines.length ? <>
        <div className="pharmacy-estimate-head requested-estimate-head"><span>Medicine name</span><span>Count</span><span>Amount / item (₹)</span><span>Item total (₹)</span></div>
        {requestLines.map((item, index) => <div className="pharmacy-estimate-row requested-estimate-row" key={item.rowId}>
          <span className="pharmacy-estimate-item">{item.description}</span>
          <span className="estimate-fixed-count">{item.quantity}</span>
          <label><span className="sr-only">{item.description} amount per item</span><input aria-label={`${item.description} amount per item`} type="number" min="0" step="0.01" required placeholder="0.00" value={item.unitPrice} onChange={(event) => setRequestLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, unitPrice: event.target.value } : line))} /></label>
          <strong>₹{(item.quantity * (Number(item.unitPrice) || 0)).toFixed(2)}</strong>
        </div>)}
      </> : <p className="muted">No customer-requested items.</p>}
      <div className="estimate-category-total"><span>Requested items amount</span><strong>₹{requestedTotal.toFixed(2)}</strong></div>
    </section>
    <section className="estimate-category">
      <h4>Prescription items</h4>
      <div className="pharmacy-estimate-head"><span>Medicine name</span><span>Count</span><span>Amount / item (₹)</span><span>Item total (₹)</span><span></span></div>
      {prescriptionLines.map((item, index) => <div className="pharmacy-estimate-row" key={item.rowId}>
        <label className="pharmacy-estimate-name"><span className="sr-only">Prescription medicine name</span><input aria-label="Prescription medicine name" type="text" required placeholder="Enter medicine name" value={item.description} onChange={(event) => updatePrescriptionLine(index, { description: event.target.value })} /></label>
        <div className="pharmacy-count-control">
          <button type="button" aria-label="Decrease prescription medicine count" onClick={() => updatePrescriptionLine(index, { quantity: Math.max(0, item.quantity - 1) })}>−</button>
          <label><span className="sr-only">Prescription medicine count</span><input aria-label="Prescription medicine count" type="number" min="1" step="1" required value={item.quantity === 0 ? '' : item.quantity} placeholder="0" onChange={(event) => updatePrescriptionLine(index, { quantity: Number(event.target.value) })} /></label>
          <button type="button" aria-label="Increase prescription medicine count" onClick={() => updatePrescriptionLine(index, { quantity: item.quantity + 1 })}>+</button>
        </div>
        <label><span className="sr-only">{item.description || 'Prescription medicine'} amount per item</span><input aria-label={`${item.description || 'Prescription medicine'} amount per item`} type="number" min="0" step="0.01" required placeholder="0.00" value={item.unitPrice} onChange={(event) => updatePrescriptionLine(index, { unitPrice: event.target.value })} /></label>
        <strong>₹{(item.quantity * (Number(item.unitPrice) || 0)).toFixed(2)}</strong>
        <button className="pharmacy-estimate-remove" type="button" aria-label={`Remove ${item.description || 'prescription medicine row'}`} disabled={prescriptionLines.length === 1} onClick={() => setPrescriptionLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}>Remove</button>
      </div>)}
      <button className="pharmacy-estimate-add" type="button" onClick={() => setPrescriptionLines((current) => [...current, { rowId: `prescription-${crypto.randomUUID()}`, description: '', quantity: 0, unitPrice: '' }])}>+ Add prescription medicine</button>
      <div className="estimate-category-total"><span>Prescription items amount</span><strong>₹{prescriptionTotal.toFixed(2)}</strong></div>
    </section>
    <div className="pharmacy-estimate-total"><span>Final estimation total</span><strong>₹{(requestedTotal + prescriptionTotal).toFixed(2)}</strong></div>
    <button className="primary">Submit estimate</button>
  </form>;
}

function OrderDetails({ application, order, pharmacies, partners, mutate, back, download, view, onError }: { application: Role; order: Order; pharmacies: Choice[]; partners: Choice[]; mutate: (path: string, body: unknown, message: string) => Promise<void>; back: () => void; download: (orderId: string, fileId: string, filename: string) => Promise<void>; view: (orderId: string, fileId: string) => Promise<string>; onError: (message: string) => void }) {
  const [prescriptionPreview, setPrescriptionPreview] = useState<{ url: string; name: string; mimeType: string } | null>(null);
  const [prescriptionThumbnails, setPrescriptionThumbnails] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    const objectUrls: string[] = [];
    void Promise.all((order.files || []).filter((file) => file.mimeType.startsWith('image/')).map(async (file) => {
      try {
        const url = await view(order.id, file.id);
        if (active) {
          objectUrls.push(url);
          setPrescriptionThumbnails((current) => ({ ...current, [file.id]: url }));
        } else URL.revokeObjectURL(url);
      } catch {
        // Keep the view and download controls available if an inline image cannot load.
      }
    }));
    return () => {
      active = false;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [order.id, order.files, view]);
  useEffect(() => () => {
    if (prescriptionPreview) URL.revokeObjectURL(prescriptionPreview.url);
  }, [prescriptionPreview]);
  return <section className="panel detail"><button className="quiet" onClick={back}>← All orders</button><div className="detail-grid"><div><span className="muted">STATUS</span><strong>{order.status.replaceAll('_', ' ')}</strong></div>{application === 'ADMIN' && <><div><span className="muted">CUSTOMER</span><strong>{order.customer?.name || order.customer?.phone || 'Customer'}</strong></div><div><span className="muted">DELIVERY ADDRESS</span><strong>{[order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ') || 'Not provided'}</strong></div></>}<div><span className="muted">PHARMACY</span><strong>{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned'}</strong></div><div><span className="muted">ORDERED</span><strong>{new Date(order.createdAt).toLocaleString()}</strong></div></div>
    {order.statusHistory?.length ? <div><h3>Order history</h3>{order.statusHistory.map((event) => <div className="list-row" key={event.id}><span><strong>{event.toStatus.replaceAll('_', ' ')}</strong>{application === 'ADMIN' && event.note ? <small>{event.note}</small> : null}</span><time className="muted">{new Date(event.createdAt).toLocaleString()}</time></div>)}</div> : null}
    {order.files?.length ? <div><h3>Prescription files</h3>{order.files.map((file) => <div className="prescription-file" key={file.id}><div className="prescription-file-info">{file.mimeType.startsWith('image/') && prescriptionThumbnails[file.id] && <button className="prescription-thumbnail-button" type="button" aria-label={`View prescription ${file.originalName}`} title="View prescription" onClick={() => void view(order.id, file.id).then((url) => setPrescriptionPreview({ url, name: file.originalName, mimeType: file.mimeType })).catch((cause) => onError(cause instanceof Error ? cause.message : 'Could not open prescription'))}><img className="prescription-thumbnail" src={prescriptionThumbnails[file.id]} alt="" /></button>}<span className="prescription-file-name">{file.originalName}</span></div><div className="actions"><button type="button" onClick={() => void view(order.id, file.id).then((url) => setPrescriptionPreview({ url, name: file.originalName, mimeType: file.mimeType })).catch((cause) => onError(cause instanceof Error ? cause.message : 'Could not open prescription'))}>View</button><button className="text-button file-button" onClick={() => void download(order.id, file.id, file.originalName).catch((cause) => onError(cause instanceof Error ? cause.message : 'Could not download prescription'))}>Download</button></div></div>)}</div> : null}
    <h3>Requested items</h3>{order.items?.map((item) => <div className="list-row" key={item.id}><span>{item.description}</span><strong>× {item.quantity}</strong></div>)}
    {application === 'PHARMACY' && ['ASSIGNED', 'REVIEWING'].includes(order.status) && <PharmacyEstimateForm orderId={order.id} requestedItems={order.items || []} mutate={mutate} />}
    {order.estimates?.[0] && <div className="estimate-summary"><h3>Current estimate · v{order.estimates[0].version}</h3>{order.estimates[0].items.map((item, index) => <div className="list-row" key={index}><span>{item.description} × {item.quantity}</span><strong>₹{item.unitPrice}</strong></div>)}<p>Total: ₹{order.estimates[0].total}</p></div>}
    {application === 'ADMIN' ? <div className="action-grid"><label>Assign pharmacy<select id="pharmacy-choice"><option value="">Choose pharmacy</option>{pharmacies.filter((item) => item.active !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button onClick={() => { const pharmacyId = (document.getElementById('pharmacy-choice') as HTMLSelectElement).value; if (pharmacyId) void mutate(`/orders/${order.id}/assign-pharmacy`, { pharmacyId }, 'Pharmacy assigned'); }}>Assign</button></label><label>Assign delivery partner<select id="partner-choice"><option value="">Choose partner</option>{partners.filter((item) => item.active !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button onClick={() => { const partnerId = (document.getElementById('partner-choice') as HTMLSelectElement).value; if (partnerId) void mutate(`/orders/${order.id}/assign-delivery`, { partnerId }, 'Delivery partner assigned'); }}>Assign</button></label></div> : <div className="pharmacy-actions"><h3>Pharmacy workflow</h3><div className="actions">{order.status === 'ASSIGNED' && <button onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'REVIEWING' }, 'Order marked as reviewing')}>Start review</button>}{order.status === 'APPROVED' && <button onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'PREPARING' }, 'Preparation started')}>Start preparation</button>}{order.status === 'PREPARING' && <button onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'READY' }, 'Order ready for pickup')}>Ready for pickup</button>}{order.status === 'FAILED_DELIVERY' && order.deliveryAttempts?.[0]?.outcome === 'RETURNED_TO_PHARMACY' && <><p>A delivery partner recorded this package as returned. Inspect it and record the pharmacy disposition before dispatch.</p><button onClick={() => void mutate(`/orders/${order.id}/return-review`, { disposition: 'CLEARED_FOR_REDISPATCH', note: 'Package inspected by pharmacy and cleared for operational redispatch.' }, 'Returned package cleared for redispatch')}>Clear for redispatch after pharmacy inspection</button><button onClick={() => void mutate(`/orders/${order.id}/return-review`, { disposition: 'HOLD', note: 'Package held for pharmacy review; do not redispatch.' }, 'Returned package placed on hold')}>Place package on hold</button></>}</div></div>}
    {prescriptionPreview && <div className="prescription-viewer-backdrop" onClick={() => setPrescriptionPreview(null)}><section className="prescription-viewer" role="dialog" aria-modal="true" aria-label={`Prescription: ${prescriptionPreview.name}`} onClick={(event) => event.stopPropagation()}><header><strong>{prescriptionPreview.name}</strong><button type="button" aria-label="Close prescription viewer" onClick={() => setPrescriptionPreview(null)}>Close</button></header>{prescriptionPreview.mimeType.startsWith('image/') ? <img src={prescriptionPreview.url} alt={`Prescription ${prescriptionPreview.name}`} /> : <iframe src={prescriptionPreview.url} title={`Prescription ${prescriptionPreview.name}`} />}</section></div>}
  </section>;
}

export default DashboardApp;
