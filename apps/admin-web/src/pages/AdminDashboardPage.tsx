import { InlineIcon } from '../components/InlineIcon';
import { formatOrderStatus } from '../services/order-statuses';
import { OrdersPanel, type AdminOrderFilters, type AdminOrderListItem } from './AdminOrdersPage';

export type AdminDashboardMetrics = {
  ordersToday: number;
  awaiting: number;
  inDelivery: number;
  delivered: number;
  total: number;
  statusCounts: Array<{ status: string; count: number }>;
};

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function AdminOverview({
  metrics,
  pharmacies,
  deliveryPartners,
  navigate,
  openOrders,
}: {
  metrics?: AdminDashboardMetrics;
  pharmacies: number;
  deliveryPartners: number;
  navigate: (page: string) => void;
  openOrders: (status?: string, dateRange?: { from: string; to: string }) => void;
}) {
  const today = new Date();
  const todayRange = { from: localDateString(today), to: localDateString(today) };
  const monthStart = new Date(today);
  monthStart.setDate(monthStart.getDate() - 29);
  const monthRange = { from: localDateString(monthStart), to: localDateString(today) };
  const orderMetrics = [
    { label: 'Orders today', value: metrics?.ordersToday, detail: 'Created today', tone: 'green', icon: 'package' as const, status: '', range: todayRange },
    { label: 'Awaiting action', value: metrics?.awaiting, detail: 'Needs operational review', tone: 'amber', icon: 'clock' as const, status: 'AWAITING_ACTION', range: monthRange },
    { label: 'In delivery', value: metrics?.inDelivery, detail: 'Currently with delivery', tone: 'blue', icon: 'truck' as const, status: 'IN_DELIVERY', range: monthRange },
    { label: 'Delivered', value: metrics?.delivered, detail: 'Completed orders', tone: 'neutral', icon: 'check' as const, status: 'DELIVERED', range: monthRange },
  ];
  const workspaces = [
    { label: 'Pharmacies', value: pharmacies, detail: 'In the MediGo network', page: 'Pharmacies', action: 'Manage pharmacies' },
    { label: 'Delivery partners', value: deliveryPartners, detail: 'Available partner records', page: 'Delivery partners', action: 'Manage delivery' },
  ];
  const statuses = [...(metrics?.statusCounts || [])].sort((a, b) => b.count - a.count);
  return <>
    <div className="admin-metrics" aria-label="Order summary">
      {orderMetrics.map((item) => <button type="button" className={'admin-metric ' + item.tone} key={item.label} onClick={() => openOrders(item.status, item.range)} aria-label={`View ${item.value ?? 0} ${item.label.toLowerCase()} orders`}>
        <div><span>{item.label}</span><span className="admin-metric-icon"><InlineIcon name={item.icon} size={18} /></span></div>
        <strong>{item.value ?? '—'}</strong>
        <small>{item.detail}</small>
      </button>)}
    </div>
    <section className="admin-status-panel" aria-label="Order status breakdown">
      <header><div><h2>Order status</h2><p>Breakdown for the last 30 days</p></div><span>{metrics?.total ?? '—'} orders</span></header>
      {statuses.length ? <div className="admin-status-list">{statuses.map((item) => {
        const percentage = metrics?.total ? Math.round(item.count / metrics.total * 100) : 0;
        return <button type="button" className="admin-status-row" key={item.status} onClick={() => openOrders(`EXACT:${item.status}`, monthRange)} aria-label={`View ${item.count} ${formatOrderStatus(item.status)} orders`}>
          <div className="admin-status-label"><span>{formatOrderStatus(item.status)}</span><strong>{item.count}</strong></div>
          <div className="admin-status-track"><i className={'status-' + item.status.toLowerCase().replaceAll('_', '-')} style={{ width: `${percentage}%` }} /></div>
        </button>;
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

export default function AdminDashboardPage({
  metrics,
  pharmacies,
  deliveryPartners,
  navigate,
  openOrders,
  orders,
  total,
  page,
  filters,
  onFiltersChange,
  openOrder,
}: {
  metrics?: AdminDashboardMetrics;
  pharmacies: number;
  deliveryPartners: number;
  navigate: (page: string) => void;
  openOrders: (status?: string, dateRange?: { from: string; to: string }) => void;
  orders: AdminOrderListItem[];
  total: number;
  page: number;
  filters: AdminOrderFilters;
  onFiltersChange: (filters: Partial<AdminOrderFilters>) => void;
  openOrder: (id: string) => void;
}) {
  return <>
    <AdminOverview metrics={metrics} pharmacies={pharmacies} deliveryPartners={deliveryPartners} navigate={navigate} openOrders={openOrders} />
    <OrdersPanel orders={orders} openOrder={openOrder} total={total} page={page} filters={filters} onFiltersChange={onFiltersChange} />
    <button className="quiet" onClick={() => navigate('Reports')}>View reports</button>
  </>;
}
