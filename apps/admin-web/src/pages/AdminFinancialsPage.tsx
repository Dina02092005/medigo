import { useEffect, useState } from 'react';
import { InlineIcon } from '../components/InlineIcon';

type Request = <T>(path: string, options?: RequestInit) => Promise<T>;
type Period = 'THIS_MONTH' | 'LAST_30_DAYS' | 'ALL_TIME';
type SummaryValue = { count: number; amount: number };
type FinancialTransaction = {
  id: string;
  type: string;
  partyName: string;
  orderPublicId: string | null;
  payoutReference: string | null;
  status: string;
  amount: number;
  currency: string;
  date: string;
  reference: string | null;
  method: string | null;
};
type TransactionResponse = {
  data: FinancialTransaction[];
  summary: {
    customer: SummaryValue;
    pharmacy: SummaryValue;
    deliveryPartner: SummaryValue;
    refunds: SummaryValue;
  };
};
type PharmacyDirectoryResponse = {
  summary: { dueAmount: number; pendingAmount: number };
  pharmacies: Array<{ id: string; name: string; dueAmount: number }>;
};
type PendingEarning = { partner?: { id: string; name: string }; amount: number; earningsCount: number };
type RefundRecord = {
  status: string;
  refundStatus?: string | null;
  refundAmount?: number | string | null;
};

const workflows = [
  {
    title: 'Transactions',
    description: 'Review customer payments, partner settlements, payouts, and refunds.',
    action: 'Open transaction history',
    page: 'Transactions',
  },
  {
    title: 'Payment settlements',
    description: 'Review pharmacy balances and record completed manual payments.',
    action: 'Manage settlements',
    page: 'Pharmacy Settlements',
  },
  {
    title: 'Delivery payouts',
    description: 'Batch pending delivery earnings and record completed transfers.',
    action: 'Manage delivery payouts',
    page: 'Delivery Settlements',
  },
  {
    title: 'Refunds & cancellations',
    description: 'Review eligible cancellations and record manual refund outcomes.',
    action: 'Review refunds',
    page: 'Refunds',
  },
];

function localDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function periodQuery(period: Period) {
  if (period === 'ALL_TIME') return '';
  const to = new Date();
  const from = new Date(to);
  if (period === 'THIS_MONTH') from.setDate(1);
  else from.setDate(from.getDate() - 29);
  const query = new URLSearchParams({ from: localDateValue(from), to: localDateValue(to), page: '1', limit: '20' });
  return `?${query.toString()}`;
}

function formatINR(value: number | string | null | undefined) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function transactionLabel(type: string) {
  const labels: Record<string, string> = {
    CUSTOMER_PAYMENT: 'Customer payment',
    PHARMACY_SETTLEMENT: 'Pharmacy settlement',
    DELIVERY_PAYOUT: 'Delivery payout',
    REFUND: 'Customer refund',
  };
  return labels[type] || type.replaceAll('_', ' ').toLowerCase().replace(/(^| )\w/g, (letter) => letter.toUpperCase());
}

function periodLabel(period: Period) {
  if (period === 'THIS_MONTH') return 'This month';
  if (period === 'LAST_30_DAYS') return 'Last 30 days';
  return 'All time';
}

export default function AdminFinancialsPage({ request, navigate }: { request: Request; navigate: (page: string) => void }) {
  const [period, setPeriod] = useState<Period>('THIS_MONTH');
  const [activeView, setActiveView] = useState<'home' | 'overview'>('home');
  const [transactions, setTransactions] = useState<TransactionResponse | null>(null);
  const [pharmacyDirectory, setPharmacyDirectory] = useState<PharmacyDirectoryResponse | null>(null);
  const [pendingEarnings, setPendingEarnings] = useState<PendingEarning[] | null>(null);
  const [refunds, setRefunds] = useState<RefundRecord[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrors([]);
    const results = Promise.allSettled([
      request<TransactionResponse>(`/admin/transactions${periodQuery(period)}`),
      request<PharmacyDirectoryResponse>('/admin/financials/pharmacies?status=HAS_DUE'),
      request<PendingEarning[]>('/admin/earnings/pending'),
      request<RefundRecord[]>('/admin/refunds'),
    ]);
    void results.then(([transactionResult, pharmacyResult, earningResult, refundResult]) => {
      if (!active) return;
      const nextErrors: string[] = [];
      if (transactionResult.status === 'fulfilled') setTransactions(transactionResult.value);
      else nextErrors.push('Payment and settlement totals could not be loaded.');
      if (pharmacyResult.status === 'fulfilled') setPharmacyDirectory(pharmacyResult.value);
      else nextErrors.push('Pharmacy amounts due could not be loaded.');
      if (earningResult.status === 'fulfilled') setPendingEarnings(earningResult.value);
      else nextErrors.push('Pending delivery earnings could not be loaded.');
      if (refundResult.status === 'fulfilled') setRefunds(refundResult.value);
      else nextErrors.push('Refund queue could not be loaded.');
      setErrors(nextErrors);
      setLoading(false);
    });
    return () => { active = false; };
  }, [request, period]);

  const summary = transactions?.summary;
  const pendingRefunds = refunds?.filter((refund) => refund.refundStatus === 'PENDING' || refund.status === 'REFUND_PENDING') ?? [];
  const pendingRefundAmount = refunds === null ? null : pendingRefunds.reduce((sum, refund) => sum + (Number(refund.refundAmount) || 0), 0);
  const pendingDeliveryAmount = pendingEarnings === null ? null : pendingEarnings.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  const pendingDeliveryCount = pendingEarnings === null ? null : pendingEarnings.reduce((sum, row) => sum + (Number(row.earningsCount) || 0), 0);
  const metricCards = [
    { label: 'Paid customer order value', amount: summary?.customer.amount, count: summary?.customer.count, note: 'Orders with a confirmed online payment', icon: 'check' as const, tone: 'green' },
    { label: 'Pharmacy settlements paid', amount: summary?.pharmacy.amount, count: summary?.pharmacy.count, note: 'Recorded pharmacy settlement transfers', icon: 'file' as const, tone: 'orange' },
    { label: 'Delivery payouts paid', amount: summary?.deliveryPartner.amount, count: summary?.deliveryPartner.count, note: 'Delivery payout batches marked paid', icon: 'truck' as const, tone: 'blue' },
    { label: 'Customer refunds completed', amount: summary?.refunds.amount, count: summary?.refunds.count, note: 'Refund outcomes recorded by admins', icon: 'report' as const, tone: 'red' },
    { label: 'Pharmacy settlement due', amount: pharmacyDirectory?.summary.dueAmount, count: pharmacyDirectory?.pharmacies.length, note: 'Due for delivered, customer-paid orders', icon: 'alert' as const, tone: 'amber' },
    { label: 'Delivery earnings pending', amount: pendingDeliveryAmount ?? undefined, count: pendingDeliveryCount ?? undefined, note: 'Credits not yet included in a payout batch', icon: 'truck' as const, tone: 'cyan' },
    { label: 'Refunds awaiting action', amount: pendingRefundAmount ?? undefined, count: refunds === null ? undefined : pendingRefunds.length, note: 'Refund requests recorded as pending', icon: 'clock' as const, tone: 'rose' },
  ];
  const workflowContext = (page: string) => {
    if (page === 'Pharmacy Settlements') {
      return pharmacyDirectory
        ? `${formatINR(pharmacyDirectory.summary.dueAmount)} currently due · ${pharmacyDirectory.pharmacies.length} pharmacies`
        : loading ? 'Loading pharmacy balances…' : 'Pharmacy balances unavailable';
    }
    if (page === 'Delivery Settlements') {
      return pendingDeliveryAmount === null
        ? loading ? 'Loading pending earnings…' : 'Pending earnings unavailable'
        : `${pendingDeliveryCount?.toLocaleString() ?? 0} credits · ${formatINR(pendingDeliveryAmount)} pending across ${pendingEarnings?.length ?? 0} partners`;
    }
    if (page === 'Refunds') {
      return pendingRefundAmount === null
        ? loading ? 'Loading refund queue…' : 'Refund queue unavailable'
        : `${pendingRefunds.length} pending refunds · ${formatINR(pendingRefundAmount)}`;
    }
    return null;
  };
  const customerActivities = transactions?.data.filter((entry) => entry.type === 'CUSTOMER_PAYMENT').slice(0, 5) ?? [];
  const partnerActivities = transactions?.data.filter((entry) => entry.type !== 'CUSTOMER_PAYMENT').slice(0, 5) ?? [];

  const renderActivityList = (rows: FinancialTransaction[]) => rows.length ? <div className="financial-overview-activity-list">
    {rows.map((entry) => <article className="financial-overview-activity-row" key={entry.id}>
      <span className={`financial-overview-activity-icon ${entry.type.toLowerCase()}`}><InlineIcon name={entry.type === 'CUSTOMER_PAYMENT' ? 'check' : entry.type === 'DELIVERY_PAYOUT' ? 'truck' : entry.type === 'REFUND' ? 'report' : 'file'} size={16} /></span>
      <div className="financial-overview-activity-copy"><strong>{entry.partyName}</strong><small>{transactionLabel(entry.type)}{entry.orderPublicId ? ` · ${entry.orderPublicId}` : entry.payoutReference ? ` · ${entry.payoutReference}` : ''}</small><time dateTime={entry.date}>{new Date(entry.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</time></div>
      <div className="financial-overview-activity-value"><strong>{entry.currency === 'INR' ? formatINR(entry.amount) : `${entry.currency} ${Number(entry.amount).toFixed(2)}`}</strong><span className={`financial-overview-activity-status ${['PAID', 'REFUNDED'].includes(entry.status) ? 'paid' : ['FAILED', 'REJECTED'].includes(entry.status) ? 'failed' : 'pending'}`}>{entry.status.replaceAll('_', ' ')}</span></div>
    </article>)}
  </div> : <p className="financial-overview-empty">No activity for this period.</p>;

  if (activeView === 'overview') {
    return <section className="workspace financial-overview">
      <header className="financial-overview-detail-heading">
        <div><p className="financial-overview-eyebrow">MEDIGO ADMIN FINANCE</p><h2>Financials overview</h2><p>Customer payments, pharmacy settlements, delivery payouts, and refunds.</p></div>
        <label className="financial-overview-period">Reporting period
          <select className="admin-input" value={period} onChange={(event) => setPeriod(event.target.value as Period)}>
            <option value="THIS_MONTH">This month</option><option value="LAST_30_DAYS">Last 30 days</option><option value="ALL_TIME">All time</option>
          </select>
        </label>
      </header>
      {errors.length > 0 && <div className="financial-overview-errors" role="status"><strong>Some finance data is unavailable.</strong><span>{errors.join(' ')}</span></div>}
      <section className="financial-overview-metrics" aria-label={`${periodLabel(period)} financial totals`} aria-busy={loading}>
        {metricCards.map((card) => <article className={`financial-overview-metric ${card.tone}`} key={card.label}>
          <div className="financial-overview-metric-heading"><span>{card.label}</span><i><InlineIcon name={card.icon} size={17} /></i></div>
          <strong>{card.amount === undefined ? '—' : formatINR(card.amount)}</strong>
          <small>{card.count === undefined ? 'Loading total' : `${card.count.toLocaleString()} records`} · {card.note}</small>
        </article>)}
      </section>
      <p className="financial-overview-note">Settled totals follow the selected period; pharmacy, delivery, and refund amounts show current queues. Customer order value reflects orders currently marked paid, not provider reconciliation or a general ledger.</p>
      <section id="financial-recent-activities" className="financial-overview-recent-grid" aria-label="Recent financial activity">
        {loading && !transactions ? <div className="financial-panel"><p className="financial-overview-empty" role="status">Loading financial activity…</p></div> : <>
          <section className="financial-panel financial-overview-activity">
            <header className="financial-overview-panel-heading"><div><h3>Customer payment activity</h3><p>Recent customer order payment records.</p></div><span className="financial-overview-panel-count">{customerActivities.length}</span></header>
            {renderActivityList(customerActivities)}
          </section>
          <section className="financial-panel financial-overview-activity">
            <header className="financial-overview-panel-heading"><div><h3>Partner payments & refunds</h3><p>Recorded pharmacy settlements, delivery payouts, and refunds.</p></div><span className="financial-overview-panel-count">{partnerActivities.length}</span></header>
            {renderActivityList(partnerActivities)}
          </section>
        </>}
      </section>
    </section>;
  }

  return <section className="workspace financial-overview">
    {errors.length > 0 && <div className="financial-overview-errors" role="status">
      <strong>Some finance data is unavailable.</strong>
      <span>{errors.join(' ')}</span>
    </div>}

    <div className="admin-partner-operation-cards orders-home-cards financial-workflow-cards">
      <button type="button" className="admin-partner-operation-card orders-home-card" onClick={() => setActiveView('overview')}>
        <span className="admin-partner-operation-copy"><span className="orders-home-card-heading"><strong>Financials overview</strong></span><small>Review payment, settlement, payout, and refund totals with recent activity.</small></span>
        <span className="admin-partner-operation-action">Open financial overview <span aria-hidden="true">→</span></span>
      </button>

      {workflows.map((workflow) => <button key={workflow.page} type="button" className="admin-partner-operation-card orders-home-card" onClick={() => navigate(workflow.page)}>
        <span className="admin-partner-operation-copy">
          <span className="orders-home-card-heading"><strong>{workflow.title}</strong></span>
          <small>{workflow.description}</small>
          {workflowContext(workflow.page) && <small className="financial-overview-workflow-context">{workflowContext(workflow.page)}</small>}
        </span>
        <span className="admin-partner-operation-action">{workflow.action} <span aria-hidden="true">→</span></span>
      </button>)}
    </div>
  </section>;
}
