import { useEffect, useState, type FormEvent } from 'react';
import { formatOrderStatus, orderStatuses } from '../services/order-statuses';

type Request = <T>(path: string, options?: RequestInit) => Promise<T>;
type DirectoryRecord = {
  id: string;
  name: string;
  legalName?: string | null;
  ownerName?: string | null;
  area?: string;
  licenseRef?: string | null;
  licenseType?: string | null;
  pharmacistName?: string | null;
  pharmacistRegistrationRef?: string | null;
  phone?: string;
  contactEmail?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  panNumber?: string | null;
  gstin?: string | null;
  openingTime?: string | null;
  closingTime?: string | null;
  identityDocumentType?: string | null;
  identityDocumentRef?: string | null;
  drivingLicenseRef?: string | null;
  ageConfirmed?: boolean;
  vehicleType?: string | null;
  active: boolean;
  user?: { email: string; active?: boolean } | null;
  _count?: { assignments?: number };
};
type Medicine = { id: string; name: string; strength: string; dosageForm: string; active: boolean };
type Customer = {
  id: string;
  name: string;
  phone: string;
  users?: Array<{ email: string; active: boolean }>;
  orders?: Array<{ id: string; publicId: string; status: string; createdAt: string }>;
  _count?: { orders: number };
};
type AuditEvent = { id: string; actorId: string | null; action: string; resourceType: string; resourceId: string | null; createdAt: string };
type DeliverySupportTicket = { id: string; category: string; message: string; status: string; response?: string | null; createdAt: string; partner: { id: string; name: string; phone: string }; resourceId?: string | null };
type Metrics = {
  total: number;
  awaiting: number;
  inDelivery: number;
  delivered: number;
  statusCounts: Array<{ status: string; count: number }>;
  daily: Array<{ day: string; count: number }>;
};

const inputClass = 'admin-input';

export default function AdminOperations({
  page,
  request,
  openOrder,
  navigate,
}: {
  page: string;
  request: Request;
  openOrder: (id: string) => void;
  navigate: (page: string) => void;
}) {
  if (page === 'Pharmacies' || page === 'Delivery partners' || page === 'Add pharmacy' || page === 'Add delivery partner') {
    const directoryPage = page === 'Add pharmacy' ? 'Pharmacies' : page === 'Add delivery partner' ? 'Delivery partners' : page;
    return <NetworkDirectory key={page} page={directoryPage} isCreatePage={page.startsWith('Add ')} request={request} navigate={navigate} />;
  }
  if (page === 'Medicines') return <MedicineCatalog request={request} navigate={navigate} />;
  if (page === 'Add medicine') return <AddMedicinePage request={request} navigate={navigate} />;
  if (page === 'Customers') return <CustomerDirectory request={request} openOrder={openOrder} />;
  if (page === 'Reports') return <Reports request={request} />;
  if (page === 'Audit log') return <AuditLog request={request} />;
  if (page === 'Delivery support') return <DeliverySupport request={request} />;
  return null;
}

function DeliverySupport({ request }: { request: Request }) {
  const [tickets, setTickets] = useState<DeliverySupportTicket[]>([]);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const load = async () => {
    try { setTickets(await request<DeliverySupportTicket[]>('/admin/delivery-support')); setError(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load support tickets'); }
  };
  useEffect(() => { void load(); }, []);
  async function update(ticket: DeliverySupportTicket, status: 'IN_PROGRESS' | 'RESOLVED') {
    setBusyId(ticket.id); setError('');
    try {
      const response = responses[ticket.id]?.trim();
      await request(`/admin/delivery-support/${ticket.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status, ...(response ? { response } : {}) }) });
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update support ticket'); }
    finally { setBusyId(''); }
  }
  return <section className="workspace">
    <header className="workspace-heading"><div><span className="eyebrow">DELIVERY OPERATIONS</span><h1>Delivery support</h1><p>Review delivery partner issues and send persistent responses.</p></div><button type="button" onClick={() => void load()}>Refresh</button></header>
    {error && <p className="error" role="alert">{error}</p>}
    {tickets.length ? tickets.map((ticket) => <article className="panel" key={ticket.id}>
      <div className="row-between"><div><h2>{ticket.category.replaceAll('_', ' ')}</h2><p>{ticket.partner.name} · {ticket.partner.phone} · {new Date(ticket.createdAt).toLocaleString()}</p></div><strong>{ticket.status.replaceAll('_', ' ')}</strong></div>
      {ticket.resourceId && <p>Order reference: {ticket.resourceId}</p>}<p>{ticket.message}</p>{ticket.response && <p><strong>Previous response:</strong> {ticket.response}</p>}
      {ticket.status !== 'RESOLVED' && <><label>Response<textarea value={responses[ticket.id] ?? ticket.response ?? ''} onChange={(event) => setResponses((current) => ({ ...current, [ticket.id]: event.target.value }))} maxLength={2000} /></label><div className="actions"><button disabled={busyId === ticket.id} onClick={() => void update(ticket, 'IN_PROGRESS')}>Save response</button><button className="primary" disabled={busyId === ticket.id} onClick={() => void update(ticket, 'RESOLVED')}>Resolve ticket</button></div></>}
    </article>) : <div className="panel">No delivery support tickets.</div>}
  </section>;
}

function NetworkDirectory({ page, isCreatePage, request, navigate }: { page: string; isCreatePage: boolean; request: Request; navigate: (page: string) => void }) {
  const pharmacy = page === 'Pharmacies';
  const endpoint = pharmacy ? '/admin/pharmacies' : '/admin/delivery-partners';
  const [records, setRecords] = useState<DirectoryRecord[]>([]);
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<DirectoryRecord | 'new' | null>(() => isCreatePage ? 'new' : null);
  const [formStep, setFormStep] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [currentEmail, setCurrentEmail] = useState('');
  const [emailVerification, setEmailVerification] = useState<{ email: string; token: string; sent: boolean }>({ email: '', token: '', sent: false });
  const isNew = editor === 'new';
  const steps = pharmacy
    ? [
        { title: 'Business', caption: 'Name and contacts' },
        { title: 'Location', caption: 'Outlet address' },
        { title: 'Compliance', caption: 'Licenses and tax' },
        { title: 'Hours', caption: 'Operating schedule' },
        ...(isNew ? [{ title: 'Access', caption: 'Optional portal login' }] : []),
      ]
    : [
        { title: 'Contact', caption: 'Personal details' },
        { title: 'Location', caption: 'Home address' },
        { title: 'Identity', caption: 'ID verification details' },
        { title: 'Vehicle', caption: 'Delivery requirements' },
        ...(isNew ? [{ title: 'Access', caption: 'Optional portal login' }] : []),
      ];

  function openEditor(record: DirectoryRecord | 'new') {
    setError('');
    setFormStep(0);
    setOtpCode('');
    setCurrentEmail(record === 'new' ? '' : record.contactEmail || '');
    setEmailVerification({ email: '', token: '', sent: false });
    setEditor(record);
  }

  function contactEmailValue(form: HTMLFormElement) {
    return String(new FormData(form).get('contactEmail') ?? '').trim().toLowerCase();
  }

  function requiresEmailVerification(form: HTMLFormElement) {
    const email = contactEmailValue(form);
    return editor === 'new' || (editor !== null && email !== (editor.contactEmail || '').trim().toLowerCase());
  }

  function emailIsVerified(form: HTMLFormElement) {
    const email = contactEmailValue(form);
    return !requiresEmailVerification(form) || (emailVerification.email === email && Boolean(emailVerification.token));
  }

  const emailVerificationRequired = isNew || (typeof editor === 'object' && editor !== null && currentEmail !== (editor.contactEmail || '').trim().toLowerCase());

  async function sendEmailOtp(form: HTMLFormElement) {
    const email = contactEmailValue(form);
    if (!email) {
      setError('Enter a contact email before requesting an OTP.');
      return;
    }
    setOtpBusy(true);
    setError('');
    try {
      await request('/admin/email-verification/send', { method: 'POST', body: JSON.stringify({ email }) });
      setEmailVerification({ email, token: '', sent: true });
      setOtpCode('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send email verification code');
    } finally {
      setOtpBusy(false);
    }
  }

  async function verifyEmailOtp(form: HTMLFormElement) {
    const email = contactEmailValue(form);
    setOtpBusy(true);
    setError('');
    try {
      const result = await request<{ verificationToken: string }>('/admin/email-verification/verify', {
        method: 'POST',
        body: JSON.stringify({ email, otp: otpCode }),
      });
      setEmailVerification({ email, token: result.verificationToken, sent: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not verify email address');
    } finally {
      setOtpBusy(false);
    }
  }

  function validateStep(form: HTMLFormElement, step: number) {
    const panel = form.querySelector<HTMLElement>(`[data-onboarding-step="${step}"]`);
    if (!panel) return true;
    const invalidField = Array.from(panel.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select'))
      .find((field) => !field.checkValidity());
    if (!invalidField) return true;
    invalidField.reportValidity();
    return false;
  }

  async function load() {
    setBusy(true);
    setError('');
    try {
      const suffix = !pharmacy && query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
      setRecords(await request<DirectoryRecord[]>(`${endpoint}${suffix}`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not load ${page.toLowerCase()}`);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [query, endpoint]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const form = event.currentTarget;
    for (let step = 0; step < steps.length; step += 1) {
      if (!validateStep(form, step)) {
        setFormStep(step);
        return;
      }
      if (step === 0 && !emailIsVerified(form)) {
        setFormStep(0);
        setError('Verify the contact email with the OTP before continuing.');
        return;
      }
    }
    const values = new FormData(event.currentTarget);
    const value = (name: string) => String(values.get(name) ?? '').trim();
    const loginEmail = value('email');
    const loginPassword = String(values.get('password') ?? '');
    const createLogin = isNew && Boolean(loginEmail);
    if (isNew && Boolean(loginEmail) !== Boolean(loginPassword)) {
      setError('Provide both a login email and an initial password to create a portal account.');
      return;
    }
    if (createLogin && loginPassword.length < 8) {
      setError('Enter an initial password when creating a login account.');
      return;
    }
    const payload = pharmacy
      ? {
          name: value('name'),
          legalName: value('legalName'),
          ownerName: value('ownerName'),
          phone: value('phone'),
          ...(requiresEmailVerification(form) ? { emailVerificationToken: emailVerification.token } : {}),
          contactEmail: value('contactEmail'),
          addressLine1: value('addressLine1'),
          area: value('area'),
          city: value('city'),
          state: value('state'),
          postalCode: value('postalCode'),
          licenseType: value('licenseType'),
          licenseRef: value('licenseRef'),
          pharmacistName: value('pharmacistName'),
          pharmacistRegistrationRef: value('pharmacistRegistrationRef'),
          panNumber: value('panNumber'),
          gstin: value('gstin') || undefined,
          openingTime: value('openingTime'),
          closingTime: value('closingTime'),
          ...(createLogin ? { email: loginEmail, password: loginPassword } : {}),
        }
      : {
          name: value('name'),
          phone: value('phone'),
          ...(requiresEmailVerification(form) ? { emailVerificationToken: emailVerification.token } : {}),
          contactEmail: value('contactEmail'),
          addressLine1: value('addressLine1'),
          area: value('area'),
          city: value('city'),
          state: value('state'),
          postalCode: value('postalCode'),
          identityDocumentType: value('identityDocumentType'),
          identityDocumentRef: value('identityDocumentRef'),
          panNumber: value('panNumber'),
          drivingLicenseRef: value('drivingLicenseRef') || undefined,
          ageConfirmed: values.get('ageConfirmed') === 'on',
          vehicleType: value('vehicleType'),
          ...(createLogin ? { email: loginEmail, password: loginPassword } : {}),
        };
    setSaving(true);
    setError('');
    try {
      const id = isNew ? '' : `/${editor.id}`;
      const result = await request<{ notificationDelivery?: { email: string; errors?: string[] } }>(`${endpoint}${id}`, { method: isNew ? 'POST' : 'PATCH', body: JSON.stringify(payload) });
      setEditor(null);
      await load();
      if (result.notificationDelivery?.errors?.length) {
        setError(`Profile saved, but notification delivery needs attention: ${result.notificationDelivery.errors.join(' ')}`);
      }
      if (isNew) navigate(page);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not save ${page.toLowerCase()}`);
    } finally {
      setSaving(false);
    }
  }

  function continueForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (formStep === 0 && !emailIsVerified(event.currentTarget)) {
      setError('Verify the contact email with the OTP before continuing.');
      return;
    }
    if (validateStep(event.currentTarget, formStep)) {
      setError('');
      setFormStep((current) => Math.min(current + 1, steps.length - 1));
    }
  }

  async function toggleActive(record: DirectoryRecord) {
    setError('');
    try {
      await request(`${endpoint}/${record.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !record.active }),
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update status');
    }
  }

  return (
    <section className={isCreatePage ? 'partner-create-page' : 'panel admin-panel'}>
      {isCreatePage ? <header className="partner-create-page-heading">
    <button type="button" className="quiet" onClick={() => navigate(page)}>← Back to {page.toLowerCase()}</button>
    <span className="eyebrow">PARTNER NETWORK</span>
    <h2>Create a {pharmacy ? 'pharmacy' : 'delivery partner'} profile</h2>
    <p>Enter the required details and verify the mobile number to add a new partner.</p>
      </header> : <div className="admin-toolbar">
    <input className={inputClass} aria-label={`Search ${page.toLowerCase()}`} placeholder="Search by name or phone" value={query} onChange={(event) => setQuery(event.target.value)} />
    <button className="primary" onClick={() => navigate(pharmacy ? 'Add pharmacy' : 'Add delivery partner')}>Add {pharmacy ? 'pharmacy' : 'partner'}</button>
    <button onClick={() => void load()} disabled={busy}>Refresh</button>
      </div>}
      {error && <p className="error">{error}</p>}
      {editor && (
        <div className={isCreatePage ? 'partner-create-layout' : undefined}>
        <form className="admin-editor onboarding-form" noValidate onSubmit={(event) => formStep < steps.length - 1 ? continueForm(event) : void save(event)}>
          <header className="onboarding-header">
            <div>
              <p className="eyebrow">{editor === 'new' ? 'NEW NETWORK PROFILE' : 'PROFILE DETAILS'}</p>
              <h3>{editor === 'new' ? 'Add' : 'Edit'} {pharmacy ? 'pharmacy' : 'delivery partner'}</h3>
              <p className="muted">Complete each section to {editor === 'new' ? 'create the profile' : 'update the profile'}. You can revisit completed sections before saving.</p>
            </div>
            <button type="button" className="onboarding-close" aria-label="Close form" onClick={() => { setEditor(null); setError(''); if (isCreatePage) navigate(page); }}>×</button>
          </header>
          <nav className="onboarding-steps" aria-label="Profile form progress">
            {steps.map((step, index) => (
              <button type="button" className={'onboarding-step' + (formStep === index ? ' active' : '') + (formStep > index ? ' complete' : '')} key={step.title} aria-current={formStep === index ? 'step' : undefined} disabled={index > formStep} onClick={() => setFormStep(index)}>
                <span className="onboarding-step-number">{formStep > index ? '✓' : index + 1}</span>
                <span><strong>{step.title}</strong><small>{step.caption}</small></span>
              </button>
            ))}
          </nav>
          <div className="onboarding-progress" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={formStep + 1}>
            <span style={{ width: `${((formStep + 1) / steps.length) * 100}%` }} />
          </div>
          <div className="onboarding-form-body">
            <p className="onboarding-note"><span className="onboarding-secure-icon" aria-hidden="true">✓</span> Sensitive identity numbers are encrypted before storage. This form records document numbers, not scanned proofs. Payout details can be added later if needed.</p>
            {pharmacy ? <>
              <section className="onboarding-step-panel" data-onboarding-step="0" hidden={formStep !== 0}>
                <div className="onboarding-section-heading"><span>01</span><div><h4>Business and contact</h4><p>Tell us how this pharmacy will appear in the MediGo network.</p></div></div>
                <div className="onboarding-fields">
                  <label>Outlet name<input className={inputClass} name="name" required maxLength={160} defaultValue={editor === 'new' ? '' : editor.name} /></label>
                  <label>Legal business name<input className={inputClass} name="legalName" required maxLength={160} defaultValue={editor === 'new' ? '' : editor.legalName || ''} /></label>
                  <label>Owner / authorized contact<input className={inputClass} name="ownerName" required maxLength={120} defaultValue={editor === 'new' ? '' : editor.ownerName || ''} /></label>
                  <label>Contact phone<input className={inputClass} name="phone" type="tel" required autoComplete="tel" placeholder="+91 98765 43210" defaultValue={editor === 'new' ? '' : editor.phone || ''} /></label>
                  <label className="wide">Business email<input className={inputClass} name="contactEmail" type="email" required autoComplete="email" placeholder="name@pharmacy.com" defaultValue={editor === 'new' ? '' : editor.contactEmail || ''} onChange={(event) => { const email = event.currentTarget.value.trim().toLowerCase(); setCurrentEmail(email); setEmailVerification((current) => current.email === email ? current : { email: '', token: '', sent: false }); setOtpCode(''); }} /></label>
                  {emailVerificationRequired && <div className="onboarding-email-verification">
                    <button type="button" disabled={otpBusy} onClick={(event) => { const form = event.currentTarget.form; if (form) void sendEmailOtp(form); }}>{otpBusy ? 'Sending…' : emailVerification.sent ? 'Resend email code' : 'Send code to email'}</button>
                    {emailVerification.sent && <>
                      <label>6-digit verification code<input className={inputClass} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otpCode} onChange={(event) => setOtpCode(event.currentTarget.value)} /></label>
                      {emailVerification.token ? <p className="onboarding-email-verified">Email verified</p> : <button type="button" disabled={otpBusy || otpCode.length !== 6} onClick={(event) => { const form = event.currentTarget.form; if (form) void verifyEmailOtp(form); }}>{otpBusy ? 'Verifying…' : 'Verify email'}</button>}
                    </>}
                  </div>}
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="1" hidden={formStep !== 1}>
                <div className="onboarding-section-heading"><span>02</span><div><h4>Pharmacy location</h4><p>Provide the outlet address used for customer orders and delivery.</p></div></div>
                <div className="onboarding-fields">
                  <label className="wide">Street address<input className={inputClass} name="addressLine1" required maxLength={200} autoComplete="street-address" defaultValue={editor === 'new' ? '' : editor.addressLine1 || ''} /></label>
                  <label>Area<input className={inputClass} name="area" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.area || ''} /></label>
                  <label>City<input className={inputClass} name="city" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.city || ''} /></label>
                  <label>State<input className={inputClass} name="state" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.state || ''} /></label>
                  <label>PIN code<input className={inputClass} name="postalCode" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" placeholder="6-digit PIN" defaultValue={editor === 'new' ? '' : editor.postalCode || ''} /></label>
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="2" hidden={formStep !== 2}>
                <div className="onboarding-section-heading"><span>03</span><div><h4>License and tax information</h4><p>Enter the pharmacy license and registered pharmacist details for verification.</p></div></div>
                <div className="onboarding-fields">
                  <label>Drug license type<select className={inputClass} name="licenseType" required defaultValue={editor === 'new' ? '' : editor.licenseType || ''}><option value="" disabled>Select license type</option><option value="RETAIL">Retail</option><option value="WHOLESALE">Wholesale</option><option value="RETAIL_AND_WHOLESALE">Retail and wholesale</option><option value="OTHER">Other</option></select></label>
                  <label>Drug license number<input className={inputClass} name="licenseRef" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.licenseRef || ''} /></label>
                  <label>Pharmacist in charge<input className={inputClass} name="pharmacistName" required maxLength={120} defaultValue={editor === 'new' ? '' : editor.pharmacistName || ''} /></label>
                  <label>Pharmacist registration number<input className={inputClass} name="pharmacistRegistrationRef" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.pharmacistRegistrationRef || ''} /></label>
                  <label>PAN<input className={inputClass} name="panNumber" type="password" required pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" maxLength={10} autoComplete="off" placeholder="ABCDE1234F" defaultValue={editor === 'new' ? '' : editor.panNumber || ''} /></label>
                  <label>GSTIN <span className="onboarding-optional">Optional</span><input className={inputClass} name="gstin" pattern="[A-Za-z0-9]{15}" maxLength={15} placeholder="15-character GSTIN" defaultValue={editor === 'new' ? '' : editor.gstin || ''} /></label>
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="3" hidden={formStep !== 3}>
                <div className="onboarding-section-heading"><span>04</span><div><h4>Operating hours</h4><p>Set the pharmacy’s usual opening and closing time.</p></div></div>
                <div className="onboarding-fields onboarding-hours">
                  <label>Opening time<input className={inputClass} name="openingTime" type="time" required defaultValue={editor === 'new' ? '' : editor.openingTime || ''} /></label>
                  <span className="onboarding-time-separator">to</span>
                  <label>Closing time<input className={inputClass} name="closingTime" type="time" required defaultValue={editor === 'new' ? '' : editor.closingTime || ''} /></label>
                </div>
              </section>
            </> : <>
              <section className="onboarding-step-panel" data-onboarding-step="0" hidden={formStep !== 0}>
                <div className="onboarding-section-heading"><span>01</span><div><h4>Personal and contact details</h4><p>Enter the delivery partner’s legal name and primary contact information.</p></div></div>
                <div className="onboarding-fields">
                  <label>Full name<input className={inputClass} name="name" required maxLength={120} autoComplete="name" defaultValue={editor === 'new' ? '' : editor.name} /></label>
                  <label>Phone<input className={inputClass} name="phone" type="tel" required autoComplete="tel" placeholder="+91 98765 43210" defaultValue={editor === 'new' ? '' : editor.phone || ''} /></label>
                  <label className="wide">Contact email<input className={inputClass} name="contactEmail" type="email" required autoComplete="email" placeholder="name@example.com" defaultValue={editor === 'new' ? '' : editor.contactEmail || ''} onChange={(event) => { const email = event.currentTarget.value.trim().toLowerCase(); setCurrentEmail(email); setEmailVerification((current) => current.email === email ? current : { email: '', token: '', sent: false }); setOtpCode(''); }} /></label>
                  {emailVerificationRequired && <div className="onboarding-email-verification">
                    <button type="button" disabled={otpBusy} onClick={(event) => { const form = event.currentTarget.form; if (form) void sendEmailOtp(form); }}>{otpBusy ? 'Sending…' : emailVerification.sent ? 'Resend email code' : 'Send code to email'}</button>
                    {emailVerification.sent && <>
                      <label>6-digit verification code<input className={inputClass} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otpCode} onChange={(event) => setOtpCode(event.currentTarget.value)} /></label>
                      {emailVerification.token ? <p className="onboarding-email-verified">Email verified</p> : <button type="button" disabled={otpBusy || otpCode.length !== 6} onClick={(event) => { const form = event.currentTarget.form; if (form) void verifyEmailOtp(form); }}>{otpBusy ? 'Verifying…' : 'Verify email'}</button>}
                    </>}
                  </div>}
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="1" hidden={formStep !== 1}>
                <div className="onboarding-section-heading"><span>02</span><div><h4>Home address</h4><p>Collect the partner’s current address for account records.</p></div></div>
                <div className="onboarding-fields">
                  <label className="wide">Street address<input className={inputClass} name="addressLine1" required maxLength={200} autoComplete="street-address" defaultValue={editor === 'new' ? '' : editor.addressLine1 || ''} /></label>
                  <label>Area<input className={inputClass} name="area" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.area || ''} /></label>
                  <label>City<input className={inputClass} name="city" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.city || ''} /></label>
                  <label>State<input className={inputClass} name="state" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.state || ''} /></label>
                  <label>PIN code<input className={inputClass} name="postalCode" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" placeholder="6-digit PIN" defaultValue={editor === 'new' ? '' : editor.postalCode || ''} /></label>
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="2" hidden={formStep !== 2}>
                <div className="onboarding-section-heading"><span>03</span><div><h4>Identity and tax details</h4><p>Document numbers are protected and encrypted before they are stored.</p></div></div>
                <div className="onboarding-fields">
                  <label>Identity document<select className={inputClass} name="identityDocumentType" required defaultValue={editor === 'new' ? '' : editor.identityDocumentType || ''}><option value="" disabled>Select document</option><option value="AADHAAR">Aadhaar</option><option value="VOTER_ID">Voter ID</option><option value="PASSPORT">Passport</option></select></label>
                  <label>Identity document number<input className={inputClass} name="identityDocumentRef" type="password" required minLength={5} maxLength={24} autoComplete="off" defaultValue={editor === 'new' ? '' : editor.identityDocumentRef || ''} /></label>
                  <label>PAN<input className={inputClass} name="panNumber" type="password" required pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" maxLength={10} autoComplete="off" placeholder="ABCDE1234F" defaultValue={editor === 'new' ? '' : editor.panNumber || ''} /></label>
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="3" hidden={formStep !== 3}>
                <div className="onboarding-section-heading"><span>04</span><div><h4>Vehicle and eligibility</h4><p>Confirm the delivery vehicle and required licence.</p></div></div>
                <div className="onboarding-fields">
                  <label>Vehicle type<select className={inputClass} name="vehicleType" required defaultValue={editor === 'new' ? '' : editor.vehicleType || ''} onChange={(event) => { const license = event.currentTarget.form?.elements.namedItem('drivingLicenseRef'); if (license instanceof HTMLInputElement) license.required = event.currentTarget.value !== 'CYCLE'; }}><option value="" disabled>Select vehicle type</option><option value="TWO_WHEELER">Two-wheeler</option><option value="E_BIKE">E-bike</option><option value="CYCLE">Cycle</option></select></label>
                  <label>Driving licence number <span className="onboarding-optional">Not needed for cycle</span><input className={inputClass} name="drivingLicenseRef" type="password" maxLength={20} autoComplete="off" required={editor === 'new' || editor.vehicleType !== 'CYCLE'} defaultValue={editor === 'new' ? '' : editor.drivingLicenseRef || ''} /></label>
                  <label className="onboarding-checkbox"><input name="ageConfirmed" type="checkbox" required defaultChecked={editor !== 'new' && editor.ageConfirmed === true} /><span>Confirm that this delivery partner is at least 18 years old</span></label>
                </div>
              </section>
            </>}
            {isNew && (
              <section className="onboarding-step-panel" data-onboarding-step={steps.length - 1} hidden={formStep !== steps.length - 1}>
                <div className="onboarding-section-heading"><span>{String(steps.length).padStart(2, '0')}</span><div><h4>Portal access</h4><p>Create sign-in credentials now, or leave these fields blank to add them later.</p></div></div>
                <div className="onboarding-fields">
                  <label className="wide">Portal login email <span className="onboarding-optional">Optional</span><input className={inputClass} name="email" type="email" autoComplete="email" placeholder="partner@example.com" /></label>
                  <label className="wide">Initial password <span className="onboarding-optional">Required with login email · at least 8 characters</span><input className={inputClass} name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" /></label>
                </div>
              </section>
            )}
          </div>
          <footer className="onboarding-footer">
            <button type="button" className="quiet" onClick={() => { setEditor(null); setError(''); if (isCreatePage) navigate(page); }}>Cancel</button>
            <div className="onboarding-footer-actions">
              {formStep > 0 && <button type="button" onClick={() => { setError(''); setFormStep((current) => Math.max(0, current - 1)); }}>Back</button>}
              {formStep < steps.length - 1
                ? <button type="submit" className="primary">Continue <span aria-hidden="true">→</span></button>
                : <button type="submit" className="primary" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create profile' : 'Save changes'}</button>}
            </div>
          </footer>
        </form>
        {isCreatePage && <aside className="partner-create-aside">
          <section className="partner-aside-card partner-current-step" aria-live="polite">
            <span className="partner-aside-kicker">YOU'RE ON</span>
            <span className="partner-aside-step">{String(formStep + 1).padStart(2, '0')} <span>/{String(steps.length).padStart(2, '0')}</span></span>
            <h3>{steps[formStep].title}</h3>
            <p>{steps[formStep].caption}. Complete this section, then continue to the next step.</p>
            <div className="partner-aside-progress"><span style={{ width: `${((formStep + 1) / steps.length) * 100}%` }} /></div>
            <small>{Math.round(((formStep + 1) / steps.length) * 100)}% complete</small>
          </section>
          <section className="partner-aside-card">
            <span className="partner-aside-icon" aria-hidden="true">✓</span>
            <h3>Before you begin</h3>
            <ul>
              <li>Check the contact email inbox for a verification code.</li>
              <li>Have your business or identity details ready to enter.</li>
              <li>Bank and payout information is not required.</li>
            </ul>
          </section>
          <section className="partner-aside-secure">
            <span aria-hidden="true">●</span>
            <p><strong>Your information is protected</strong><br />Sensitive identity numbers are encrypted before storage. Only document references are collected here.</p>
          </section>
        </aside>}
        </div>
      )}
      {!isCreatePage && <div className="table-wrap"><table><thead><tr><th>Name</th><th>{pharmacy ? 'Area' : 'Phone'}</th><th>{pharmacy ? 'License' : 'Login'}</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {records.map((record) => <tr key={record.id}>
          <td>{record.name}</td>
          <td>{pharmacy ? record.area : record.phone}</td>
          <td>{pharmacy ? record.licenseRef || '—' : record.user?.email || 'No login'}</td>
          <td><span className="status">{record.active ? 'Active' : 'Inactive'}</span></td>
          <td><div className="actions"><button onClick={() => openEditor(record)}>Edit</button><button onClick={() => void toggleActive(record)}>{record.active ? 'Deactivate' : 'Activate'}</button></div></td>
        </tr>)}
      </tbody></table>{!busy && records.length === 0 && <p className="muted empty">No {page.toLowerCase()} found.</p>}{busy && <p className="muted">Loading…</p>}</div>}
    </section>
  );
}

function AddMedicinePage({
  request,
  navigate,
}: {
  request: Request;
  navigate: (page: string) => void;
}) {
  const [name, setName] = useState('');
  const [strength, setStrength] = useState('');
  const [dosageForm, setDosageForm] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedStrength = strength.trim();
    const trimmedDosageForm = dosageForm.trim();

    if (!trimmedName || !trimmedStrength || !trimmedDosageForm) {
      setError('Please fill in all required fields.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await request('/admin/medicines', {
        method: 'POST',
        body: JSON.stringify({
          name: trimmedName,
          strength: trimmedStrength,
          dosageForm: trimmedDosageForm,
        }),
      });
      navigate('Medicines');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save medicine');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel admin-panel">
      {error && <p className="error">{error}</p>}
      <form className="admin-editor" onSubmit={save} style={{ margin: 0 }}>
        <h3>Add medicine</h3>
        <label>
          Medicine Name
          <input
            className={inputClass}
            name="name"
            required
            minLength={2}
            maxLength={160}
            placeholder="e.g. Amoxicillin"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </label>
        <label>
          Strength
          <input
            className={inputClass}
            name="strength"
            required
            maxLength={60}
            placeholder="e.g. 500 mg"
            value={strength}
            onChange={(e) => setStrength(e.target.value)}
          />
        </label>
        <label>
          Dosage Form
          <input
            className={inputClass}
            name="dosageForm"
            required
            minLength={2}
            maxLength={80}
            placeholder="e.g. Capsule"
            value={dosageForm}
            onChange={(e) => setDosageForm(e.target.value)}
          />
        </label>
        <div className="actions">
          <button type="submit" className="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" onClick={() => navigate('Medicines')}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}

function MedicineCatalog({ request, navigate }: { request: Request; navigate: (page: string) => void }) {
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<Medicine | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    setError('');
    try {
      const suffix = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
      setMedicines(await request<Medicine[]>(`/admin/medicines${suffix}`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load medicine catalog');
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const values = new FormData(event.currentTarget);
    const payload = {
      name: values.get('name'),
      strength: values.get('strength'),
      dosageForm: values.get('dosageForm'),
    };
    setSaving(true);
    setError('');
    try {
      await request(`/admin/medicines/${editor.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      setEditor(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save medicine');
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(medicine: Medicine) {
    setError('');
    try {
      await request(`/admin/medicines/${medicine.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !medicine.active }),
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update medicine');
    }
  }

  return <section className="panel admin-panel">
    <div className="admin-toolbar"><input className={inputClass} aria-label="Search medicines" placeholder="Search name, strength, or form" value={query} onChange={(event) => setQuery(event.target.value)} /><button className="primary" onClick={() => navigate('Add medicine')}>Add medicine</button><button onClick={() => void load()}>Refresh</button></div>
    {error && <p className="error">{error}</p>}
    {editor && <form className="admin-editor" onSubmit={save}>
      <h3>Edit medicine</h3>
      <label>Medicine Name<input className={inputClass} name="name" required minLength={2} maxLength={160} defaultValue={editor.name} /></label>
      <label>Strength<input className={inputClass} name="strength" required maxLength={60} defaultValue={editor.strength} /></label>
      <label>Dosage form<input className={inputClass} name="dosageForm" required minLength={2} maxLength={80} defaultValue={editor.dosageForm} /></label>
      <div className="actions"><button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button><button type="button" onClick={() => setEditor(null)}>Cancel</button></div>
    </form>}
    <div className="table-wrap"><table><thead><tr><th>Medicine</th><th>Strength</th><th>Dosage form</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {medicines.map((medicine) => <tr key={medicine.id}><td>{medicine.name}</td><td>{medicine.strength}</td><td>{medicine.dosageForm}</td><td><span className="status">{medicine.active ? 'Active' : 'Inactive'}</span></td><td><div className="actions"><button onClick={() => setEditor(medicine)}>Edit</button><button onClick={() => void toggleActive(medicine)}>{medicine.active ? 'Deactivate' : 'Activate'}</button></div></td></tr>)}
    </tbody></table>{medicines.length === 0 && <p className="muted empty">No medicines found.</p>}</div>
  </section>;
}

function CustomerDirectory({ request, openOrder }: { request: Request; openOrder: (id: string) => void }) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    setError('');
    try {
      const suffix = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
      setCustomers(await request<Customer[]>(`/admin/customers${suffix}`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load customers');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  async function showCustomer(id: string) {
    setError('');
    try {
      const result = await request<{ customer: Customer }>(`/admin/customers/${id}`);
      setSelected(result.customer);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load customer details');
    }
  }

  return <section className="panel admin-panel">
    {selected ? <>
      <button className="quiet" onClick={() => setSelected(null)}>← All customers</button>
      <h2>{selected.name}</h2>
      <p className="muted">{selected.phone} · {selected.users?.map((user) => user.email).join(', ') || 'No email account'} · {selected._count?.orders ?? selected.orders?.length ?? 0} orders</p>
      <h3>Recent orders</h3>
      {(selected.orders || []).map((order) => <div className="list-row" key={order.id}><span>{order.publicId} · {order.status.replaceAll('_', ' ')} · {new Date(order.createdAt).toLocaleDateString()}</span><button className="text-button" onClick={() => openOrder(order.id)}>View order</button></div>)}
      {!selected.orders?.length && <p className="muted">No orders for this customer.</p>}
    </> : <>
      <div className="admin-toolbar"><input className={inputClass} aria-label="Search customers" placeholder="Search name, phone, ID, or email" value={query} onChange={(event) => setQuery(event.target.value)} /><button onClick={() => void load()} disabled={busy}>Refresh</button></div>
      {error && <p className="error">{error}</p>}
      <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Phone</th><th>Email</th><th>Orders</th><th></th></tr></thead><tbody>
        {customers.map((customer) => <tr key={customer.id}><td>{customer.name || 'Customer'}</td><td>{customer.phone}</td><td>{customer.users?.map((user) => user.email).join(', ') || '—'}</td><td>{customer._count?.orders ?? customer.orders?.length ?? 0}</td><td><button onClick={() => void showCustomer(customer.id)}>View</button></td></tr>)}
      </tbody></table>{busy && <p className="muted">Loading…</p>}{!busy && customers.length === 0 && <p className="muted empty">No customers found.</p>}</div>
    </>}
  </section>;
}

function Reports({ request }: { request: Request }) {
  const today = new Date();
  const prior = new Date(today);
  prior.setDate(prior.getDate() - 29);
  const [from, setFrom] = useState(prior.toISOString().slice(0, 10));
  const [to, setTo] = useState(today.toISOString().slice(0, 10));
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setBusy(true);
    setError('');
    try {
      setMetrics(await request<Metrics>(`/admin/metrics?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load report');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void load(); }, []);

  const maxStatusCount = (metrics?.statusCounts || []).reduce((max, item) => Math.max(max, item.count), 1);
  const maxDailyCount = (metrics?.daily || []).reduce((max, item) => Math.max(max, item.count), 1);

  return <div>
    <section className="panel admin-panel reports-panel">
      <div className="reports-heading">
        <div><span className="eyebrow">OPERATIONS ANALYTICS</span><h2>Fulfillment overview</h2><p className="muted">Order volume and current delivery progress for your selected period.</p></div>
        <form className="admin-toolbar report-filters" onSubmit={load}>
          <label>From<input className={inputClass} type="date" required value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label>To<input className={inputClass} type="date" required value={to} onChange={(event) => setTo(event.target.value)} /></label>
          <button className="primary" disabled={busy}>{busy ? 'Loading…' : 'Apply range'}</button>
        </form>
      </div>
      {error && <p className="error">{error}</p>}
      {metrics && <>
        <div className="metrics">
          {[
            ['Total orders', metrics.total],
            ['Awaiting action', metrics.awaiting],
            ['In delivery', metrics.inDelivery],
            ['Delivered', metrics.delivered],
          ].map(([label, value]) => <article className="metric" key={String(label)}><span>{label}</span><strong>{value}</strong></article>)}
        </div>
        <div className="report-grid">
          <section className="chart-card">
            <div className="chart-heading"><div><h3>Orders by status</h3><p>Current order distribution</p></div><span className="chart-total">{metrics.total} total</span></div>
            {metrics.statusCounts.length ? <div className="status-chart" role="list" aria-label="Order counts by status">
              {[...metrics.statusCounts].sort((a, b) => b.count - a.count).map((item) => {
                const width = Math.max(3, (item.count / maxStatusCount) * 100);
                return <div className="status-chart-row" key={item.status} role="listitem" aria-label={`${formatOrderStatus(item.status)}: ${item.count} orders`}>
                  <div className="status-chart-label"><span>{formatOrderStatus(item.status)}</span><strong>{item.count}</strong></div>
                  <div className="status-track"><span className={`status-fill status-fill-${item.status.toLowerCase().replaceAll('_', '-')}`} style={{ width: `${width}%` }} /></div>
                </div>;
              })}
            </div> : <p className="chart-empty">No status data for this period.</p>}
          </section>
          <section className="chart-card volume-card">
            <div className="chart-heading"><div><h3>Daily order volume</h3><p>Orders created during the selected period</p></div><span className="chart-total">{metrics.daily.length} active days</span></div>
            {metrics.daily.length ? <div className="volume-chart-scroll">
              <div className="volume-chart" role="list" aria-label="Daily order volume bar chart">
                {metrics.daily.map((item) => {
                  const height = Math.max(5, (item.count / maxDailyCount) * 100);
                  const label = new Date(`${item.day}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
                  return <div className="volume-bar-column" key={item.day} role="listitem" aria-label={`${label}: ${item.count} orders`}>
                    <span className="volume-bar-value">{item.count}</span>
                    <div className="volume-bar-track"><span className="volume-bar" style={{ height: `${height}%` }} /></div>
                    <time>{label}</time>
                  </div>;
                })}
              </div>
            </div> : <p className="chart-empty">No orders were created during this period.</p>}
          </section>
        </div>
      </>}
    </section>
  </div>;
}

function AuditLog({ request }: { request: Request }) {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    setError('');
    try {
      setEvents(await request<AuditEvent[]>('/admin/audit'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load audit log');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void load(); }, []);

  return <section className="panel admin-panel">
    <div className="admin-toolbar"><p className="muted">Latest 100 recorded admin and order actions</p><button onClick={() => void load()} disabled={busy}>Refresh</button></div>
    {error && <p className="error">{error}</p>}
    <div className="table-wrap"><table><thead><tr><th>Action</th><th>Resource</th><th>Resource ID</th><th>Actor ID</th><th>Time</th></tr></thead><tbody>
      {events.map((event) => <tr key={event.id}><td>{event.action.replaceAll('_', ' ')}</td><td>{event.resourceType}</td><td>{event.resourceId || '—'}</td><td>{event.actorId || 'System'}</td><td>{new Date(event.createdAt).toLocaleString()}</td></tr>)}
    </tbody></table>{busy && <p className="muted">Loading…</p>}{!busy && events.length === 0 && <p className="muted empty">No audit events found.</p>}</div>
  </section>;
}
