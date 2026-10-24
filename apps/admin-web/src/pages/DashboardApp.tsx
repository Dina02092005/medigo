import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import AdminOperations from './AdminOperations';
import AdminSignInPage from './AdminSignInPage';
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
  files?: Array<{ id: string; originalName: string }>;
  estimates?: Array<{ id: string; version: number; total: string; items: Array<{ description: string; quantity: number; unitPrice: string }> }>;
  pharmacyAssignments?: Array<{ pharmacy: { id: string; name: string } }>;
};
type Choice = { id: string; name: string; active?: boolean };
type Registration = { id: string; role: string; name: string; organizationName?: string; area?: string; phone?: string; email?: string; licenseRef?: string | null; user?: { email: string } };
type OrderFilters = { query: string; status: string; page: number; pageSize: number; total: number };
type AdminNotification = { id: string; type: string; title: string; message: string; resourceType?: string | null; resourceId?: string | null; readAt?: string | null; createdAt: string };

const apiUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : '/api');
const medigoLogo = new URL('../medigo-logo.png', import.meta.url).href;
const healthcareVisual = new URL('../assets/healthcare-artwork-full.png', import.meta.url).href;
const adminPages = ['Dashboard', 'Orders', 'Pharmacies', 'Delivery partners', 'Medicines', 'Customers', 'Reports', 'Audit log'];
const adminInternalPages = ['Manage pharmacy access', 'Manage delivery access', 'Add pharmacy', 'Add delivery partner', 'Add medicine'];

function pageSlug(page: string) {
  return page.toLowerCase().replace(/\s+/g, '-');
}

function pharmacyNavIcon(page: string) {
  const icons: Record<string, string> = {
    Dashboard: '▦',
    Orders: '▤',
    'Medicine Inventory': '◈',
    'Reports & Analytics': '▥',
    'Settings & User Roles': '⚙',
  };
  return icons[page] || '•';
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
    ? [...adminPages, ...adminInternalPages]
    : ['Dashboard', 'Orders', 'Order List', 'Order Approval', 'Medicine Inventory', 'Reports & Analytics', 'Settings & User Roles'];
  const slug = window.location.hash.slice(1).split('?')[0];
  if (application === 'ADMIN' && slug === 'overview') return 'Dashboard';
  if (application === 'PHARMACY' && slug === 'assigned-orders') return 'Order List';
  return pages.find((page) => pageSlug(page) === slug) || pages[0];
}

function orderStatusFromLocation() {
  const [, query = ''] = window.location.hash.slice(1).split('?');
  const status = new URLSearchParams(query).get('status') || '';
  return orderStatuses.find((knownStatus) => knownStatus === status) || '';
}

function storedAuthItem(key: 'medigo-token' | 'medigo-user') {
  return localStorage.getItem(key) ?? sessionStorage.getItem(key);
}

function clearStoredAuth() {
  localStorage.removeItem('medigo-token');
  localStorage.removeItem('medigo-user');
  sessionStorage.removeItem('medigo-token');
  sessionStorage.removeItem('medigo-user');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = storedAuthItem('medigo-token');
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);
  const response = await fetch(`${apiUrl}${path}`, { ...options, headers });
  if (response.status === 401 && token) {
    clearStoredAuth();
    window.location.reload();
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');
  return body as T;
}

function PartnerRegistrationForm({ onBack }: { onBack: () => void }) {
  const [role, setRole] = useState<'PHARMACY' | 'DELIVERY'>('PHARMACY');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [verificationToken, setVerificationToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  async function sendOtp() {
    if (!email.trim()) {
      setError('Enter an email address before requesting an OTP.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await request('/auth/email-verification/send', { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase() }) });
      setOtpSent(true);
      setVerificationToken('');
      setOtp('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send email verification code');
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp() {
    setBusy(true);
    setError('');
    try {
      const result = await request<{ verificationToken: string }>('/auth/email-verification/verify', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp }),
      });
      setVerificationToken(result.verificationToken);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not verify email address');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!verificationToken) {
      setError('Verify your email address with the OTP before submitting.');
      return;
    }
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await request('/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          role,
          name: form.get('name'),
          email: email.trim().toLowerCase(),
          password: form.get('password'),
          phone,
          emailVerificationToken: verificationToken,
          ...(role === 'PHARMACY' ? {
            organizationName: form.get('organizationName'),
            area: form.get('area'),
            licenseRef: form.get('licenseRef'),
          } : {}),
        }),
      });
      setSubmitted(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit registration');
    } finally {
      setBusy(false);
    }
  }

  if (submitted) {
    return <section className="login-card partner-register-card">
      <img className="brand-logo brand-logo-login" src={medigoLogo} alt="MediGo" />
      <p className="eyebrow">APPLICATION RECEIVED</p>
      <h1>Thanks for registering</h1>
      <p className="muted">Your details are awaiting MediGo admin approval. We’ll send an email when your registration is approved.</p>
      <button type="button" className="primary" onClick={onBack}>Back to sign in</button>
    </section>;
  }

  return <form className="login-card partner-register-card" onSubmit={submit}>
    <img className="brand-logo brand-logo-login" src={medigoLogo} alt="MediGo" />
    <p className="eyebrow">PARTNER ONBOARDING</p>
    <h1>Register with MediGo</h1>
    <label>Partner type<select name="role" value={role} onChange={(event) => { const value = event.currentTarget.value; if (value === 'PHARMACY' || value === 'DELIVERY') setRole(value); }}><option value="PHARMACY">Pharmacy</option><option value="DELIVERY">Delivery partner</option></select></label>
    <label>{role === 'PHARMACY' ? 'Owner / contact name' : 'Full name'}<input name="name" autoComplete="name" required minLength={2} maxLength={120} /></label>
    {role === 'PHARMACY' && <>
      <label>Pharmacy / organization name<input name="organizationName" required minLength={2} maxLength={160} /></label>
      <label>Area<input name="area" required minLength={2} maxLength={100} /></label>
      <label>Drug license number <span className="onboarding-optional">Optional for initial review</span><input name="licenseRef" maxLength={100} /></label>
    </>}
    <label>Mobile number<input name="phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="+91 98765 43210" required value={phone} onChange={(event) => setPhone(event.currentTarget.value)} /></label>
    <label>Email address<input name="email" type="email" autoComplete="email" required value={email} onChange={(event) => { setEmail(event.currentTarget.value); setOtpSent(false); setOtp(''); setVerificationToken(''); }} /></label>
    <div className="partner-register-otp">
      <button type="button" disabled={busy || !email.trim()} onClick={() => void sendOtp()}>{busy ? 'Please wait…' : otpSent ? 'Resend email code' : 'Send code to email'}</button>
      {otpSent && <>
        <label>6-digit verification code<input name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otp} onChange={(event) => setOtp(event.currentTarget.value)} /></label>
        {verificationToken ? <p className="onboarding-email-verified">Email verified</p> : <button type="button" disabled={busy || otp.length !== 6} onClick={() => void verifyOtp()}>{busy ? 'Verifying…' : 'Verify email'}</button>}
      </>}
    </div>
    <label>Create password<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
    {error && <p className="error">{error}</p>}
    <button className="primary" disabled={busy || !verificationToken}>{busy ? 'Submitting…' : 'Submit application'}</button>
    <button className="quiet" type="button" onClick={onBack}>Back to sign in</button>
  </form>;
}

function DashboardApp({ application }: { application: Role }) {
  const [session, setSession] = useState<Session | null>(() => {
    const accessToken = storedAuthItem('medigo-token');
    const user = storedAuthItem('medigo-user');
    return accessToken && user ? { accessToken, user: JSON.parse(user) } : null;
  });
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [page, setPage] = useState(() => pageFromLocation(application));
  const [openPartnerMenu, setOpenPartnerMenu] = useState<'pharmacies' | 'delivery' | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [adminSidebarOpen, setAdminSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [pharmacyDarkMode, setPharmacyDarkMode] = useState(() => localStorage.getItem('medigo-pharmacy-theme') === 'dark');
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilters, setOrderFilters] = useState<OrderFilters>({ query: '', status: '', page: 1, pageSize: 25, total: 0 });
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
  const adminNotificationMenuRef = useRef<HTMLDivElement>(null);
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
  const updateOrderFilters = useCallback((filters: Partial<OrderFilters>) => {
    if (
      application === 'ADMIN'
      && page === 'Orders'
      && filters.status !== undefined
      && filters.status !== orderFilters.status
    ) {
      const hash = filters.status
        ? `#orders?status=${encodeURIComponent(filters.status)}`
        : '#orders';
      window.history.pushState({ orderStatus: filters.status }, '', hash);
    }
    setOrderFilters((current) => ({ ...current, ...filters }));
  }, [application, page, orderFilters.status]);
  function navigateToPage(nextPage: string) {
    setPage(nextPage);
    setSelected(null);
    if (application === 'ADMIN') setAdminSidebarOpen(false);
    const hash = `#${pageSlug(nextPage)}`;
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
  }

  function backFromOrder() {
    if (window.history.state?.orderDetail) {
      window.history.back();
      return;
    }
    setSelected(null);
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
      if (application === 'ADMIN' && nextPage === 'Orders') {
        setOrderFilters((current) => ({
          ...current,
          status: orderStatusFromLocation(),
          page: 1,
        }));
      }
    };
    window.addEventListener('popstate', restorePageFromLocation);
    window.addEventListener('hashchange', restorePageFromLocation);
    return () => {
      window.removeEventListener('popstate', restorePageFromLocation);
      window.removeEventListener('hashchange', restorePageFromLocation);
    };
  }, [application]);

  useEffect(() => {
    if (!notificationsOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !adminNotificationMenuRef.current?.contains(event.target)) {
        setNotificationsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotificationsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [notificationsOpen]);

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

  useEffect(() => {
    if (application !== 'ADMIN' || !adminSidebarOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAdminSidebarOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [application, adminSidebarOpen]);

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
        limit: application === 'PHARMACY' ? '100' : String(orderFilters.pageSize),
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
  }, [application, orderFilters.page, orderFilters.pageSize, orderFilters.query, orderFilters.status]);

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
      clearStoredAuth();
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
    setBusy(true);
    try {
      const rememberMe = application === 'ADMIN' && form.get('rememberMe') === 'on';
      const result = await request<Session>('/auth/login', { method: 'POST', body: JSON.stringify({ email: form.get('email'), password: form.get('password'), rememberMe }) });
      if (result.user.role !== application) throw new Error(`Sign in with a ${application.toLowerCase()} account`);
      clearStoredAuth();
      const storage = application === 'ADMIN' && !rememberMe ? sessionStorage : localStorage;
      storage.setItem('medigo-token', result.accessToken);
      storage.setItem('medigo-user', JSON.stringify(result.user));
      setSession(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  }

  async function openOrder(id: string) {
    setError('');
    try {
      const order = await request<Order>(`/orders/${id}`);
      window.history.pushState({ orderDetail: id, orderStatus: orderFilters.status }, '', window.location.href);
      setSelected(order);
    }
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

  async function reviewRegistration(id: string, decision: 'approve' | 'reject') {
    setError('');
    setNotice('');
    try {
      const result = await request<{ notificationDelivery?: { errors?: string[] } }>(`/admin/registrations/${id}/${decision}`, {
        method: 'POST',
        body: '{}',
      });
      setRegistrations(await request<Registration[]>('/admin/registrations'));
      if (result.notificationDelivery?.errors?.length) {
        const outcome = decision === 'approve' ? 'approved' : 'rejected';
        setError(`Registration ${outcome}, but notification delivery needs attention: ${result.notificationDelivery.errors.join(' ')}`);
      } else if (decision === 'approve') {
        setNotice('Registration approved. Email confirmation sent.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not ${decision} registration`);
    }
  }

  async function downloadPrescription(orderId: string, fileId: string, filename: string) {
    const token = storedAuthItem('medigo-token');
    const response = await fetch(`${apiUrl}/orders/${orderId}/prescriptions/${fileId}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
    if (!response.ok) throw new Error('Prescription download was denied');
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!session) {
    if (application === 'ADMIN') {
      return (
        <AdminSignInPage
          onLogin={login}
          onSendReset={async (email) => {
            await request('/auth/admin-password-reset/send', { method: 'POST', body: JSON.stringify({ email }) });
          }}
          onVerifyReset={async (email, otp) => {
            const result = await request<{ verificationToken: string }>('/auth/admin-password-reset/verify', { method: 'POST', body: JSON.stringify({ email, otp }) });
            return result.verificationToken;
          }}
          onResetPassword={async (email, verificationToken, password) => {
            await request('/auth/admin-password-reset/complete', { method: 'POST', body: JSON.stringify({ email, verificationToken, password }) });
          }}
          busy={busy}
          error={error}
        />
      );
    }

    return (
      <main className="login-wrap">
        {registrationOpen
          ? <PartnerRegistrationForm onBack={() => setRegistrationOpen(false)} />
          : <div className="login-card"><form className="partner-sign-in-form" onSubmit={login}><img className="brand-logo brand-logo-login" src={medigoLogo} alt="MediGo" /><p className="eyebrow">MEDIGO OPERATIONS</p><h1>Pharmacy sign in</h1><label>Email<input name="email" type="email" autoComplete="username" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label>{error && <p className="error">{error}</p>}<button className="primary">Sign in</button></form><button type="button" className="quiet partner-register-link" onClick={() => setRegistrationOpen(true)}>Register as a pharmacy or delivery partner</button></div>}
      </main>
    );
  };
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
  return <div className={'dashboard-shell ' + (application === 'PHARMACY' ? `pharmacy-shell${sidebarOpen ? '' : ' pharmacy-sidebar-closed'}${sidebarCollapsed ? ' pharmacy-sidebar-collapsed' : ''}${pharmacyDarkMode ? ' pharmacy-dark' : ''}` : application === 'ADMIN' ? `admin-mobile-navigation${adminSidebarOpen ? ' is-open' : ''}` : '')}>
    {application === 'ADMIN' && adminSidebarOpen && <button type="button" className="admin-sidebar-backdrop" aria-label="Close navigation menu" onClick={() => setAdminSidebarOpen(false)} />}
    <aside className="sidebar" id={application === 'ADMIN' ? 'admin-sidebar-navigation' : undefined}>
      <div className="pharmacy-brand-row">
        <a className="brand"><img className="brand-logo" src={medigoLogo} alt="" /><span>MediGo<small>OPERATIONS</small></span></a>
        {application === 'PHARMACY' && <button className="pharmacy-sidebar-mode-toggle" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}>
          <span aria-hidden="true">{sidebarCollapsed ? '⇥' : '⇤'}</span>
        </button>}
      </div>
      <p className="eyebrow">WORKSPACE</p>
      {application === 'PHARMACY' ? <>
        {navigation.map((item) => <button className={page === item || (item === 'Orders' && ['Order List', 'Order Approval'].includes(page)) ? 'nav active' : 'nav'} key={item} aria-label={sidebarCollapsed ? item : undefined} data-tooltip={sidebarCollapsed ? item : undefined} onClick={() => navigateToPage(item)}><span className="pharmacy-nav-icon" aria-hidden="true">{pharmacyNavIcon(item)}</span><span className="pharmacy-nav-label">{item}</span></button>)}
      </> : navigation.map((item) => {
        if (application !== 'ADMIN' || !['Pharmacies', 'Delivery partners'].includes(item)) {
          const active = page === item || (item === 'Medicines' && page === 'Add medicine');
          return <button className={active ? 'nav active' : 'nav'} key={item} onClick={() => navigateToPage(item)}>{item}</button>;
        }
        const pharmacies = item === 'Pharmacies';
        const group = pharmacies ? 'pharmacies' : 'delivery';
        const tablePage = pharmacies ? 'Pharmacies' : 'Delivery partners';
        const accessPage = pharmacies ? 'Manage pharmacy access' : 'Manage delivery access';
        const active = page === tablePage || page === (pharmacies ? 'Add pharmacy' : 'Add delivery partner') || page === accessPage;
        const expanded = openPartnerMenu === group;
        return <div className={'admin-nav-group' + (active ? ' active' : '') + (expanded ? ' expanded' : '')} key={item} onMouseEnter={() => setOpenPartnerMenu(group)} onMouseLeave={(event) => { if (!event.currentTarget.contains(document.activeElement)) setOpenPartnerMenu((current) => current === group ? null : current); }} onFocus={() => setOpenPartnerMenu(group)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpenPartnerMenu((current) => current === group ? null : current); }}>
          <div className="admin-nav-group-heading">
            <button className={'nav' + (active ? ' active' : '')} aria-current={active ? 'page' : undefined} aria-expanded={expanded} aria-controls={`admin-menu-${group}`} onClick={() => setOpenPartnerMenu((current) => current === group ? null : group)}>{item}</button>
          </div>
          <div className="admin-nav-submenu" id={`admin-menu-${group}`} aria-label={`${item} options`} aria-hidden={!expanded}>
            <button className={page === accessPage ? 'active' : ''} aria-current={page === accessPage ? 'page' : undefined} tabIndex={expanded ? 0 : -1} onClick={() => { setOpenPartnerMenu(null); navigateToPage(accessPage); }}>Manage access</button>
            <button className={page === tablePage || page === (pharmacies ? 'Add pharmacy' : 'Add delivery partner') ? 'active' : ''} aria-current={page === tablePage || page === (pharmacies ? 'Add pharmacy' : 'Add delivery partner') ? 'page' : undefined} tabIndex={expanded ? 0 : -1} onClick={() => { setOpenPartnerMenu(null); navigateToPage(tablePage); }}>{pharmacies ? 'Pharmacy table' : 'Delivery partner table'}</button>
          </div>
        </div>;
      })}
      <div className="user-bottom">
        <span>{session.user.email}</span>
        <button className="nav pharmacy-sign-out" aria-label={application === 'PHARMACY' && sidebarCollapsed ? 'Sign out' : undefined} data-tooltip={application === 'PHARMACY' && sidebarCollapsed ? 'Sign out' : undefined} onClick={() => void signOut()}>{application === 'PHARMACY' && <span className="pharmacy-nav-icon" aria-hidden="true">↪</span>}<span className="pharmacy-nav-label">Sign out</span></button>
      </div>
    </aside>
    <main className="main">
      <header className="topbar">
        {application === 'ADMIN' && <button type="button" className="admin-sidebar-toggle" aria-label={adminSidebarOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={adminSidebarOpen} aria-controls="admin-sidebar-navigation" onClick={() => setAdminSidebarOpen((open) => !open)}><span aria-hidden="true">{adminSidebarOpen ? '×' : '☰'}</span></button>}
        {application === 'PHARMACY' && <button className="pharmacy-sidebar-menu-toggle" aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'} title={sidebarOpen ? 'Close sidebar' : 'Open sidebar'} onClick={() => setSidebarOpen((open) => !open)}><span aria-hidden="true">☰</span></button>}
        {application === 'ADMIN' ? <nav className="breadcrumbs" aria-label="Breadcrumb">
          <button className="breadcrumb-link" onClick={() => navigateToPage('Dashboard')}>Home</button>
          {selected ? <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <button className="breadcrumb-link" onClick={backFromOrder}>Orders</button>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <span className="breadcrumb-current">{selected.publicId}</span>
          </> : page === 'Add medicine' ? <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <button className="breadcrumb-link" onClick={() => navigateToPage('Medicines')}>Medicines</button>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <span className="breadcrumb-current">Add Medicine</span>
          </> : page !== 'Dashboard' && <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <span className="breadcrumb-current">{page}</span>
          </>}
        </nav> : <span>Pharmacy workspace</span>}
        <div className="topbar-actions">
          {application === 'PHARMACY' && <button className="pharmacy-theme-toggle" aria-label={pharmacyDarkMode ? 'Switch to light mode' : 'Switch to dark mode'} title={pharmacyDarkMode ? 'Switch to light mode' : 'Switch to dark mode'} onClick={togglePharmacyTheme}>
            <span aria-hidden="true">{pharmacyDarkMode ? '☀' : '◐'}</span>
          </button>}
          {application === 'PHARMACY' && <div className="notification-menu" ref={pharmacyNotificationMenuRef}>
            <button className="notification-trigger pharmacy-notification-trigger" aria-expanded={pharmacyNotificationsOpen} aria-label={pharmacyUnreadCount ? `Open notifications, ${pharmacyUnreadCount} unread` : 'Open notifications'} onClick={() => setPharmacyNotificationsOpen((open) => !open)}>
              <svg className="notification-bell" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {pharmacyUnreadCount > 0 && <span className="notification-count">{pharmacyUnreadCount > 99 ? '99+' : pharmacyUnreadCount}</span>}
            </button>
            {pharmacyNotificationsOpen && <div className="notification-popover pharmacy-notification-popover">
              <div className="notification-heading"><strong>Notifications</strong><button className="text-button" disabled={!pharmacyUnreadCount} onClick={markAllPharmacyNotificationsRead}>Mark all as read</button></div>
              {pharmacyNotifications.length ? pharmacyNotifications.map((notification) => <button className={'notification-item' + (readPharmacyNotificationIds.has(notification.id) ? '' : ' unread')} key={`${notification.order.id}-${notification.id}`} onClick={() => { markPharmacyNotificationRead(notification.id); setPharmacyNotificationsOpen(false); navigateToPage('Order List'); void openOrder(notification.order.id); }}>
                <strong>{formatOrderStatus(notification.toStatus)}</strong><span>{notification.order.publicId}</span><time>{new Date(notification.createdAt).toLocaleString()}</time>
              </button>) : <p className="muted empty">No order updates yet.</p>}
            </div>}
          </div>}
          {application === 'ADMIN' && <div className="notification-menu" ref={adminNotificationMenuRef}>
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
          <button onClick={() => void loadOrders()}>Refresh</button>
        </div>
      </header>
      <section className={'content' + (application === 'ADMIN' && page === 'Dashboard' && !selected ? ' admin-dashboard-content' : '')}>
        {application === 'PHARMACY' && <nav className="pharmacy-breadcrumb" aria-label="Breadcrumb">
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
        <p className="eyebrow">{page === 'Add medicine' ? 'MEDICINES' : page.toUpperCase()}</p>
        <h1>{selected ? 'Order ' + selected.publicId : page === 'Add medicine' ? 'Add Medicine' : page}</h1>
        {!selected && application === 'ADMIN' && page === 'Dashboard' && <p className="page-subtitle">Order activity and operational priorities at a glance.</p>}
        {error && <p className="error">{error}</p>}
        {notice && <p className="success">{notice}</p>}
        {busy && <p className="muted">Loading...</p>}
        {selected ? <OrderDetails key={selected.id} application={application} order={selected} pharmacies={pharmacies} partners={partners} mutate={mutate} back={backFromOrder} download={downloadPrescription} onError={(message) => setError(message)} />
          : application === 'ADMIN' && ['Manage pharmacy access', 'Manage delivery access'].includes(page) ? <PartnerAccessRequests role={page === 'Manage pharmacy access' ? 'PHARMACY' : 'DELIVERY'} registrations={registrations} onReview={reviewRegistration} />
          : application === 'ADMIN' && page === 'Dashboard' ? <><AdminOverview metrics={metrics} pharmacies={pharmacies.length} deliveryPartners={partners.length} navigate={navigateToPage} /><OrdersPanel orders={orders} openOrder={openOrder} total={orderFilters.total} page={orderFilters.page} filters={orderFilters} onFiltersChange={updateOrderFilters} /><button className="quiet" onClick={() => navigateToPage('Reports')}>View reports</button></>
          : application === 'ADMIN' && page === 'Orders' ? <OrdersPanel orders={orders} openOrder={openOrder} total={orderFilters.total} page={orderFilters.page} filters={orderFilters} onFiltersChange={updateOrderFilters} showStatusTabs />
          : application === 'ADMIN' ? <AdminOperations page={page} request={request} openOrder={openOrder} navigate={navigateToPage} />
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

function PartnerAccessRequests({
  role,
  registrations,
  onReview,
}: {
  role: 'PHARMACY' | 'DELIVERY';
  registrations: Registration[];
  onReview: (id: string, decision: 'approve' | 'reject') => Promise<void>;
}) {
  const requests = registrations.filter((registration) => registration.role === role);
  const label = role === 'PHARMACY' ? 'pharmacy' : 'delivery partner';

  return <section className="panel partner-access-panel">
    <header className="partner-access-heading">
      <div><span className="eyebrow">PARTNER ONBOARDING</span><h2>{label === 'pharmacy' ? 'Pharmacy access requests' : 'Delivery partner access requests'}</h2><p className="muted">Review and decide who can join the MediGo {label} network.</p></div>
      <span className="partner-access-count">{requests.length} pending</span>
    </header>
    {requests.length ? <div className="partner-access-list">{requests.map((item) => <article className="partner-access-row" key={item.id}>
      <span className="partner-access-avatar" aria-hidden="true">{(item.organizationName || item.name).slice(0, 1).toUpperCase()}</span>
      <div className="partner-access-details">
        <strong>{item.organizationName || item.name}</strong>
        <span>{item.name}{item.area ? ` · ${item.area}` : ''}</span>
        <small>{item.user?.email || item.email || 'No email'}{item.phone ? ` · ${item.phone}` : ''}</small>
      </div>
      {item.licenseRef && <span className="partner-access-license">License {item.licenseRef}</span>}
      <div className="partner-access-actions">
        <button className="primary" onClick={() => void onReview(item.id, 'approve')}>Approve</button>
        <button className="quiet" onClick={() => void onReview(item.id, 'reject')}>Decline</button>
      </div>
    </article>)}</div> : <div className="partner-access-empty">
      <span aria-hidden="true">✓</span><strong>No pending {label} requests</strong><p>New {label} applications will appear here for review.</p>
    </div>}
  </section>;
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

  return <div className="pharmacy-dashboard">
    <section className="pharmacy-date-filter" aria-label="Filter orders by date">
      <label>From<input aria-label="From date" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
      <label>To<input aria-label="To date" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
      <div className="pharmacy-date-presets">{ranges.map((range) => <button key={range} onClick={() => setPreset(range)}>{range}</button>)}</div>
    </section>
    {rangeError && <p className="error">{rangeError}</p>}
    <p className="pharmacy-data-note">Showing {orders.length} of {total} assigned orders. Summary and charts use the loaded orders in the selected period.</p>

    <section className="pharmacy-metrics" aria-label="Order summary">
      {[
        { label: 'Orders in period', value: filteredOrders.length, icon: '▦', tone: 'blue' },
        { label: 'Awaiting review', value: awaiting, icon: '◷', tone: 'amber' },
        { label: 'Being prepared', value: preparing, icon: '+', tone: 'cyan' },
        { label: 'Ready for delivery', value: ready, icon: '✓', tone: 'green' }
      ].map((item) => <article className={`pharmacy-metric ${item.tone}`} key={item.label}>
        <div><span>{item.label}</span><i className="material-symbols-rounded" aria-hidden="true">{item.icon}</i></div>
        <strong>{item.value}</strong>
        <small>Selected period</small>
      </article>)}
    </section>

    <section className="pharmacy-highlights" aria-label="Delivery status">
      <article><span className="highlight-symbol delivery">↗</span><div><small>In delivery</small><strong>{inDelivery}</strong></div></article>
      <article><span className="highlight-symbol complete">✓</span><div><small>Delivered</small><strong>{delivered}</strong></div></article>
      <article><span className="highlight-symbol patients">◎</span><div><small>Customers served</small><strong>{new Set(filteredOrders.map((order) => order.customer?.phone || order.customer?.name).filter(Boolean)).size}</strong></div></article>
    </section>

    <section className="pharmacy-chart-grid">
      <article className="pharmacy-panel">
        <header><div><h2>Order activity</h2><p>Daily assigned orders in the selected period</p></div><span className="chart-legend"><i /> Orders</span></header>
        {filteredOrders.length ? <div className="pharmacy-trend-chart">
          <div className="trend-axis"><span>{Math.max(1, ...chartDays.map((item) => item.count))}</span><span>0</span></div>
          <div className="trend-plot">
            <div className="trend-gridlines"><i /><i /><i /><i /></div>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Daily order activity chart">
              <defs><linearGradient id="pharmacyOrderFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#26735c" stopOpacity=".25" /><stop offset="100%" stopColor="#26735c" stopOpacity=".02" /></linearGradient></defs>
              <polygon points={chartArea} fill="url(#pharmacyOrderFill)" />
              <polyline points={chartLine} fill="none" stroke="#26735c" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
              {chartPoints.filter((_, index) => index === 0 || index === chartPoints.length - 1 || index % 7 === 0).map((point) => <circle key={point.day} cx={point.x} cy={point.y} r="1.2" fill="#fff" stroke="#26735c" strokeWidth=".7" vectorEffect="non-scaling-stroke" />)}
            </svg>
          </div>
          <div className="trend-dates">{chartLabelIndices.map((index) => <span key={chartDays[index].day} style={{ left: `${chartPoints[index].x}%` }}>{new Date(`${chartDays[index].day}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>)}</div>
        </div> : <p className="pharmacy-empty">No assigned orders in this period.</p>}
      </article>

      <article className="pharmacy-panel">
        <header><div><h2>Orders by status</h2><p>Pharmacy and delivery workflow</p></div></header>
        {filteredOrders.length ? <div className="pharmacy-status-chart" role="img" aria-label="Assigned orders by status">
          {statusGroups.map((item) => <div className="pharmacy-status-column" key={item.label}>
            <strong>{item.count}</strong>
            <div className="pharmacy-status-track"><span style={{ height: `${item.count ? Math.max(8, item.count / maxStatusCount * 100) : 0}%` }} /></div>
            <small>{item.label}</small>
          </div>)}
        </div> : <p className="pharmacy-empty">No status activity to show.</p>}
      </article>
    </section>

    <section className="pharmacy-bottom-grid">
      <article className="pharmacy-panel pharmacy-recent-orders">
        <header><div><h2>Recent orders</h2><p>Latest orders assigned to your pharmacy</p></div><button onClick={onViewAll}>View all</button></header>
        <div className="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Requested items</th><th>Status</th><th>Created</th></tr></thead><tbody>
          {filteredOrders.slice(0, 5).map((order) => <tr key={order.id} onClick={() => openOrder(order.id)}>
            <td><button className="text-button">{order.publicId}</button></td>
            <td>{order.customer?.name || order.customer?.phone || 'Customer'}</td>
            <td>{order.items?.[0]?.description || 'Prescription'}</td>
            <td><span className={`status status-${order.status.toLowerCase()}`}>{order.status.replaceAll('_', ' ')}</span></td>
            <td>{new Date(order.createdAt).toLocaleDateString('en-IN')}</td>
          </tr>)}
        </tbody></table>{!filteredOrders.length && <p className="muted empty">No orders in this period.</p>}</div>
      </article>
      <article className="pharmacy-panel pharmacy-activity">
        <header><div><h2>Recent activity</h2><p>Latest order workflow updates</p></div></header>
        {recentActivity.map((entry, index) => <div className="pharmacy-activity-row" key={`${entry.order.id}-${entry.createdAt}-${index}`}>
          <i />
          <div><strong>{entry.toStatus.replaceAll('_', ' ')}</strong><small>{entry.order.publicId} · {new Date(entry.createdAt).toLocaleString('en-IN')}</small></div>
        </div>)}
        {!recentActivity.length && <p className="pharmacy-empty">No recent order activity.</p>}
      </article>
    </section>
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
  showStatusTabs = false,
}: {
  orders: Order[];
  openOrder: (id: string) => void;
  total?: number;
  page?: number;
  filters?: OrderFilters;
  onFiltersChange?: (filters: Partial<OrderFilters>) => void;
  showFilters?: boolean;
  showCustomerDetails?: boolean;
  showStatusTabs?: boolean;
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
      {!showStatusTabs && <select className="admin-input" aria-label="Filter by status" value={filters?.status || ''} onChange={(event) => onFiltersChange?.({ status: event.target.value, page: 1 })}>
          <option value="">All statuses</option>
          {orderStatuses.map((status) => <option key={status} value={status}>{formatOrderStatus(status)}</option>)}
        </select>}
    </div>}
    {showFilters && showStatusTabs && <div className="order-status-filters" role="group" aria-label="Filter orders by status">
      <button type="button" className={!filters?.status ? 'active' : ''} aria-pressed={!filters?.status} onClick={() => onFiltersChange?.({ status: '', page: 1 })}>All statuses</button>
      {orderStatuses.map((status) => <button type="button" key={status} className={filters?.status === status ? 'active' : ''} aria-pressed={filters?.status === status} onClick={() => onFiltersChange?.({ status, page: 1 })}>{formatOrderStatus(status)}</button>)}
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
    {onFiltersChange && (() => {
      const pageSize = filters?.pageSize || 25;
      const pageCount = Math.max(1, Math.ceil(total / pageSize));
      return <div className="admin-pagination">
        <span className="muted">Page {page} of {pageCount}</span>
        <div className="admin-page-controls"><label className="admin-page-size">Rows per page<select className="admin-input" aria-label="Rows per page" value={pageSize} onChange={(event) => onFiltersChange({ pageSize: Number(event.target.value), page: 1 })}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label><div className="actions"><button disabled={page <= 1} onClick={() => onFiltersChange({ page: page - 1 })}>Previous</button><button disabled={page >= pageCount} onClick={() => onFiltersChange({ page: page + 1 })}>Next</button></div></div>
      </div>;
    })()}
  </section>;
}

function OrderDetails({ application, order, pharmacies, partners, mutate, back, download, onError }: { application: Role; order: Order; pharmacies: Choice[]; partners: Choice[]; mutate: (path: string, body: unknown, message: string) => Promise<void>; back: () => void; download: (orderId: string, fileId: string, filename: string) => Promise<void>; onError: (message: string) => void }) {
  const [estimateItems, setEstimateItems] = useState(() => (order.items || []).map((item) => ({ description: item.description, quantity: item.quantity, unitPrice: '' })));
  return <section className="panel detail"><button className="quiet" onClick={back}>← All orders</button><div className="detail-grid"><div><span className="muted">STATUS</span><strong>{order.status.replaceAll('_', ' ')}</strong></div>{application === 'ADMIN' && <><div><span className="muted">CUSTOMER</span><strong>{order.customer?.name || order.customer?.phone || 'Customer'}</strong></div><div><span className="muted">DELIVERY ADDRESS</span><strong>{[order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ') || 'Not provided'}</strong></div></>}<div><span className="muted">PHARMACY</span><strong>{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned'}</strong></div><div><span className="muted">ORDERED</span><strong>{new Date(order.createdAt).toLocaleString()}</strong></div></div>
    {order.statusHistory?.length ? <div><h3>Order history</h3>{order.statusHistory.map((event) => <div className="list-row" key={event.id}><span><strong>{event.toStatus.replaceAll('_', ' ')}</strong>{application === 'ADMIN' && event.note ? <small>{event.note}</small> : null}</span><time className="muted">{new Date(event.createdAt).toLocaleString()}</time></div>)}</div> : null}
    {order.files?.length ? <div><h3>Prescription files</h3>{order.files.map((file) => <button className="text-button file-button" key={file.id} onClick={() => void download(order.id, file.id, file.originalName).catch((cause) => onError(cause instanceof Error ? cause.message : 'Could not download prescription'))}>{application === 'ADMIN' ? `${file.originalName} · Download` : 'Download prescription'}</button>)}</div> : null}
    <h3>Requested items</h3>{order.items?.map((item) => <div className="list-row" key={item.id}><span>{item.description}</span><strong>× {item.quantity}</strong></div>)}
    {order.estimates?.[0] && <div className="estimate-summary"><h3>Current estimate · v{order.estimates[0].version}</h3>{order.estimates[0].items.map((item, index) => <div className="list-row" key={index}><span>{item.description} × {item.quantity}</span><strong>₹{item.unitPrice}</strong></div>)}<p>Total: ₹{order.estimates[0].total}</p></div>}
    {application === 'ADMIN' ? <div className="action-grid"><p className="muted" style={{ gridColumn: '1 / -1' }}>Automatic routing is used by default. Use manual assignment only as an override.</p><label>Assign pharmacy<select id="pharmacy-choice"><option value="">Choose pharmacy</option>{pharmacies.filter((item) => item.active !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button onClick={() => { const pharmacyId = (document.getElementById('pharmacy-choice') as HTMLSelectElement).value; if (pharmacyId) void mutate(`/orders/${order.id}/assign-pharmacy`, { pharmacyId }, 'Pharmacy assigned'); }}>Assign</button></label><label>Assign delivery partner<select id="partner-choice"><option value="">Choose partner</option>{partners.filter((item) => item.active !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button onClick={() => { const partnerId = (document.getElementById('partner-choice') as HTMLSelectElement).value; if (partnerId) void mutate(`/orders/${order.id}/assign-delivery`, { partnerId }, 'Delivery partner assigned'); }}>Assign</button></label></div> : <div className="pharmacy-actions"><h3>Pharmacy workflow</h3><div className="actions">{order.status === 'ASSIGNED' && <button onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'REVIEWING' }, 'Order marked as reviewing')}>Start review</button>}{order.status === 'APPROVED' && <button onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'PREPARING' }, 'Preparation started')}>Start preparation</button>}{order.status === 'PREPARING' && <button onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'READY' }, 'Order ready for pickup')}>Ready for pickup</button>}</div>{['ASSIGNED', 'REVIEWING'].includes(order.status) && <form onSubmit={(event) => { event.preventDefault(); void mutate(`/orders/${order.id}/estimate`, { items: estimateItems.map((item) => ({ ...item, unitPrice: Number(item.unitPrice) })) }, 'Estimate submitted'); }}><h4>Submit itemized estimate</h4>{estimateItems.map((item, index) => <label className="estimate-row" key={`${item.description}-${index}`}>{item.description}<input aria-label={`${item.description} unit price`} type="number" min="0" step="0.01" required value={item.unitPrice} onChange={(event) => setEstimateItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, unitPrice: event.target.value } : line))} /></label>)}<button className="primary">Submit estimate</button></form>}</div>}
  </section>;
}

export default DashboardApp;
