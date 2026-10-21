<script setup lang="ts">
import { computed, inject, onMounted, ref } from 'vue';
import { useSession } from '../../stores/session';
import { api } from '../../services/api';
import OrderTable from '../../components/OrderTable.vue';
import { formatMoney, formatOrderStatus } from '../../utils';

type DailyMetric = { day: string; count: number };
type StatusMetric = { status: string; count: number };
type DashboardMetrics = {
  ordersToday: number;
  total: number;
  awaiting: number;
  inDelivery: number;
  delivered: number;
  daily: DailyMetric[];
  statusCounts: StatusMetric[];
};

const session = useSession();
const openOrder = inject<(order: any) => void>('openOrder')!;
const openNewOrder = inject<() => void>('openNewOrder')!;

const ranges = ['Today', 'Last 7 Days', 'Last 30 Days', 'This Month', 'Last Month', 'This FY'];
const loading = ref(false);
const apiError = ref('');
const orders = ref<any[]>([]);
const metrics = ref<DashboardMetrics>({
  ordersToday: 0,
  total: 0,
  awaiting: 0,
  inDelivery: 0,
  delivered: 0,
  daily: [],
  statusCounts: []
});
const activity = ref<any[]>([]);
const dateFrom = ref('');
const dateTo = ref('');
const selectedRange = ref('Last 30 Days');

const chartPoints = computed(() => {
  const daily = metrics.value.daily;
  const max = Math.max(1, ...daily.map((item) => item.count));
  return daily.map((item, index) => ({
    ...item,
    x: daily.length === 1 ? 50 : (index / (daily.length - 1)) * 100,
    y: 88 - (item.count / max) * 68
  }));
});
const chartLine = computed(() => chartPoints.value.map((point) => `${point.x},${point.y}`).join(' '));
const chartArea = computed(() => {
  const points = chartPoints.value;
  if (!points.length) return '';
  return `0,100 ${points.map((point) => `${point.x},${point.y}`).join(' ')} 100,100`;
});
const chartLabels = computed(() => {
  const points = chartPoints.value;
  if (!points.length) return [];
  const indices = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
  return indices.map((index) => ({
    ...points[index],
    label: new Date(`${points[index].day}T00:00:00`).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short'
    })
  }));
});
const readyForDelivery = computed(
  () => metrics.value.statusCounts.find((item) => item.status === 'READY')?.count ?? 0
);
const completionRate = computed(() =>
  metrics.value.total ? Math.round((metrics.value.delivered / metrics.value.total) * 100) : 0
);
const statusBars = computed(() => {
  const counts = metrics.value.statusCounts;
  const max = Math.max(1, ...counts.map((item) => item.count));
  return counts.map((item) => ({
    ...item,
    height: item.count ? Math.max(8, Math.round((item.count / max) * 100)) : 0,
    label: statusLabel(item.status)
  }));
});

function money(value: string | number) {
  return formatMoney(value);
}

function statusLabel(status: string) {
  return formatOrderStatus(status);
}

function initials(value: string | null) {
  return (value || 'Customer')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function dateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function load() {
  if (Boolean(dateFrom.value) !== Boolean(dateTo.value)) {
    apiError.value = 'Choose both a start date and an end date.';
    return;
  }
  if (dateFrom.value && dateFrom.value > dateTo.value) {
    apiError.value = 'The start date must be on or before the end date.';
    return;
  }

  loading.value = true;
  apiError.value = '';
  try {
    const ordersResult = await api('/orders?page=1&limit=8');
    orders.value = ordersResult.data;

    if (session.user?.role === 'ADMIN') {
      metrics.value = await api(
        `/admin/metrics${dateFrom.value && dateTo.value ? `?from=${dateFrom.value}&to=${dateTo.value}` : ''}`
      );
      activity.value = await api('/admin/audit');
    }
  } catch (error: unknown) {
    apiError.value = error instanceof Error ? error.message : 'Unable to load dashboard data';
  } finally {
    loading.value = false;
  }
}

function setRange(name: string) {
  const today = new Date();
  const from = new Date(today);
  let to = new Date(today);

  if (name === 'Today') {
    // Keep the default date.
  } else if (name === 'Last 7 Days') {
    from.setDate(today.getDate() - 6);
  } else if (name === 'Last 30 Days') {
    from.setDate(today.getDate() - 29);
  } else if (name === 'This Month') {
    from.setDate(1);
  } else if (name === 'Last Month') {
    from.setDate(1);
    from.setMonth(today.getMonth() - 1);
    to = new Date(today.getFullYear(), today.getMonth(), 0);
  } else if (name === 'This FY') {
    from.setFullYear(today.getMonth() < 3 ? today.getFullYear() - 1 : today.getFullYear(), 3, 1);
  }

  dateFrom.value = dateInputValue(from);
  dateTo.value = dateInputValue(to);
  selectedRange.value = name;
  void load();
}

onMounted(() => {
  setRange('Last 30 Days');
});
</script>

<template>
  <div class="dashboard-view">
    <div class="page-heading dashboard-heading">
      <div>
        <div class="eyebrow">MEDIGO OPERATIONS</div>
        <h1>Dashboard</h1>
        <p>Your order activity and operations at a glance.</p>
      </div>
      <div class="dashboard-actions">
        <q-btn
          flat
          no-caps
          icon="refresh"
          label="Refresh"
          :disable="loading"
          class="dashboard-refresh"
          @click="load"
        />
        <q-btn
          v-if="session.user?.role === 'ADMIN'"
          color="primary"
          unelevated
          no-caps
          icon="add"
          label="New order"
          class="dashboard-new-order"
          @click="openNewOrder"
        />
      </div>
    </div>

    <div v-if="apiError" class="error-banner">
      <q-icon name="error_outline" />
      <span>{{ apiError }}</span>
      <q-space />
      <q-btn flat dense no-caps label="Retry" @click="load" />
    </div>

    <div class="dashboard-content" :aria-busy="loading">
      <q-inner-loading :showing="loading" label="Loading dashboard…" />

      <section class="dashboard-filter" aria-label="Filter dashboard by date">
        <div class="dashboard-date-fields">
          <label>
            <span>From</span>
            <q-input
              v-model="dateFrom"
              type="date"
              dense
              outlined
              aria-label="Start date"
              @update:model-value="selectedRange = ''"
            />
          </label>
          <label>
            <span>To</span>
            <q-input
              v-model="dateTo"
              type="date"
              dense
              outlined
              aria-label="End date"
              @update:model-value="selectedRange = ''"
            />
          </label>
          <q-btn
            unelevated
            no-caps
            color="primary"
            label="Apply"
            class="dashboard-apply"
            @click="load"
          />
        </div>
        <div class="dashboard-presets" aria-label="Quick date ranges">
          <q-btn
            v-for="range in ranges"
            :key="range"
            unelevated
            no-caps
            :label="range"
            :class="{ 'preset-active': selectedRange === range }"
            @click="setRange(range)"
          />
        </div>
      </section>

      <section class="dashboard-kpis" aria-label="Order summary">
        <article class="dashboard-kpi kpi-total">
          <div class="kpi-label">
            <span>Total orders</span>
            <q-icon name="inventory_2" />
          </div>
          <strong>{{ metrics.total }}</strong>
          <small>In selected period</small>
        </article>
        <article class="dashboard-kpi kpi-attention">
          <div class="kpi-label">
            <span>Awaiting action</span>
            <q-icon name="schedule" />
          </div>
          <strong>{{ metrics.awaiting }}</strong>
          <small>Needs pharmacy review</small>
        </article>
        <article class="dashboard-kpi kpi-delivery">
          <div class="kpi-label">
            <span>In delivery</span>
            <q-icon name="moped" />
          </div>
          <strong>{{ metrics.inDelivery }}</strong>
          <small>Currently on the way</small>
        </article>
        <article class="dashboard-kpi kpi-delivered">
          <div class="kpi-label">
            <span>Delivered</span>
            <q-icon name="task_alt" />
          </div>
          <strong>{{ metrics.delivered }}</strong>
          <small>Completed in this period</small>
        </article>
      </section>

      <section class="dashboard-highlights" aria-label="Delivery highlights">
        <article class="highlight-card highlight-today">
          <span class="highlight-icon"><q-icon name="today" /></span>
          <div>
            <small>Orders today</small>
            <strong>{{ metrics.ordersToday }}</strong>
          </div>
        </article>
        <article class="highlight-card highlight-ready">
          <span class="highlight-icon"><q-icon name="inventory" /></span>
          <div>
            <small>Ready for delivery</small>
            <strong>{{ readyForDelivery }}</strong>
          </div>
        </article>
        <article class="highlight-card highlight-completion">
          <span class="highlight-icon"><q-icon name="verified" /></span>
          <div>
            <small>Delivered this period</small>
            <strong>{{ completionRate }}<span>%</span></strong>
          </div>
        </article>
      </section>

      <section class="dashboard-charts">
        <article class="dashboard-panel order-trend-panel">
          <div class="panel-heading">
            <div>
              <h2>Order activity</h2>
              <p>Orders created over the selected period</p>
            </div>
            <span class="chart-legend"><i /> Orders</span>
          </div>
          <div v-if="chartPoints.length" class="trend-chart">
            <div class="chart-axis-labels" aria-hidden="true">
              <span>{{ Math.max(1, ...metrics.daily.map((item) => item.count)) }}</span>
              <span>0</span>
            </div>
            <div class="trend-plot">
              <div class="chart-gridlines" aria-hidden="true"><i /><i /><i /><i /></div>
              <svg
                class="trend-svg"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                role="img"
                :aria-label="`Order activity across ${chartPoints.length} days`"
              >
                <defs>
                  <linearGradient id="orderTrendFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stop-color="#397eae" stop-opacity=".25" />
                    <stop offset="100%" stop-color="#397eae" stop-opacity=".02" />
                  </linearGradient>
                </defs>
                <polygon :points="chartArea" fill="url(#orderTrendFill)" />
                <polyline :points="chartLine" fill="none" stroke="#397eae" stroke-width="1.5" vector-effect="non-scaling-stroke" />
                <circle
                  v-for="point in chartPoints"
                  :key="point.day"
                  :cx="point.x"
                  :cy="point.y"
                  r="1.2"
                  fill="#fff"
                  stroke="#397eae"
                  stroke-width=".7"
                  vector-effect="non-scaling-stroke"
                />
              </svg>
            </div>
            <div class="chart-date-labels" aria-hidden="true">
              <span
                v-for="point in chartLabels"
                :key="point.day"
                :style="{ left: `${point.x}%` }"
              >{{ point.label }}</span>
            </div>
          </div>
          <div v-else class="dashboard-empty">No orders in this period.</div>
        </article>

        <article class="dashboard-panel status-panel">
          <div class="panel-heading">
            <div>
              <h2>Order status</h2>
              <p>Breakdown for the selected period</p>
            </div>
          </div>
          <div v-if="statusBars.length" class="status-chart" role="img" aria-label="Orders grouped by status">
            <div v-for="item in statusBars" :key="item.status" class="status-bar-column">
              <strong>{{ item.count }}</strong>
              <div class="status-bar-track">
                <span :style="{ height: `${item.height}%` }" />
              </div>
              <small :title="item.label">{{ item.label }}</small>
            </div>
          </div>
          <div v-else class="dashboard-empty">No orders in this period.</div>
        </article>
      </section>

      <section class="dashboard-lower">
        <article class="dashboard-panel recent-panel">
          <div class="panel-heading">
            <div>
              <h2>Recent orders</h2>
              <p>Latest orders across your workspace</p>
            </div>
            <q-btn flat dense no-caps color="primary" label="View all" to="/orders" />
          </div>
          <OrderTable
            :orders="orders.slice(0, 5)"
            :money="money"
            :status-label="statusLabel"
            :initials="initials"
            @open="openOrder"
          />
        </article>

        <article class="dashboard-panel activity-panel">
          <div class="panel-heading">
            <div>
              <h2>Recent activity</h2>
              <p>Latest workspace updates</p>
            </div>
          </div>
          <div v-for="item in activity.slice(0, 7)" :key="item.id" class="activity-item">
            <span class="activity-dot" />
            <div>
              <b>{{ item.action.replaceAll('_', ' ') }}</b>
              <small>{{ item.resourceType }} · {{ new Date(item.createdAt).toLocaleString('en-IN') }}</small>
            </div>
          </div>
          <div v-if="!activity.length" class="dashboard-empty">No recent activity yet.</div>
        </article>
      </section>

      <div class="notice dashboard-notice">
        <b>Prescription safety</b> — prescription images are not included in this web MVP. Configure private object storage and the authorization endpoint before handling real health data.
      </div>
    </div>
  </div>
</template>

<style scoped>
.dashboard-view {
  --dashboard-ink: #213743;
  --dashboard-muted: #84929a;
  --dashboard-border: #e5eaed;
  --dashboard-green: #287d67;
  color: var(--dashboard-ink);
}

:global(.dashboard-shell .topbar) {
  background: linear-gradient(105deg, #263f91, #1c347d);
  border-bottom-color: #1d347c;
}

:global(.dashboard-shell .sidebar) {
  background: #101a2b;
}

:global(.dashboard-shell .sidebar .nav-list .nav-active) {
  background: linear-gradient(105deg, #355ab5, #243e89);
  color: #fff;
}

:global(.dashboard-shell .sidebar .nav-list .nav-active .q-icon) {
  color: #fff;
}

:global(.dashboard-shell .sidebar .nav-list .q-item:hover) {
  background: #1b2b45;
  color: #fff;
}

:global(.dashboard-shell .topbar .crumb),
:global(.dashboard-shell .topbar .crumb span),
:global(.dashboard-shell .topbar .date-label),
:global(.dashboard-shell .topbar > .q-btn),
:global(.dashboard-shell .topbar > .q-avatar) {
  color: #fff;
}

:global(.dashboard-shell .topbar .crumb b) {
  color: #fff;
}

:global(.dashboard-shell .topbar > .q-avatar) {
  background: #fff !important;
  color: #29458f !important;
}

.dashboard-heading {
  margin-bottom: 22px;
}

.dashboard-heading h1 {
  margin-top: 5px;
}

.dashboard-actions {
  display: flex;
  align-items: center;
  gap: 9px;
}

.dashboard-actions :deep(.q-btn) {
  min-height: 38px;
  border-radius: 8px;
  font-weight: 600;
}

.dashboard-refresh {
  border: 1px solid var(--dashboard-border);
  background: #fff;
  color: #566a74;
}

.dashboard-content {
  position: relative;
  min-height: 300px;
}

.dashboard-filter {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 15px;
  padding: 14px 16px;
  border: 1px solid var(--dashboard-border);
  border-radius: 11px;
  background: #fff;
}

.dashboard-date-fields {
  display: flex;
  align-items: end;
  gap: 10px;
}

.dashboard-date-fields label {
  display: grid;
  gap: 5px;
  color: #687a83;
  font-size: 10px;
  font-weight: 600;
}

.dashboard-date-fields :deep(.q-field) {
  width: 145px;
}

.dashboard-date-fields :deep(.q-field__control) {
  height: 36px;
  border-radius: 7px;
}

.dashboard-apply {
  min-height: 36px;
  padding: 0 15px;
  border-radius: 7px;
}

.dashboard-presets {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 5px;
}

.dashboard-presets :deep(.q-btn) {
  min-height: 30px;
  padding: 0 10px;
  border-radius: 6px;
  background: #f2f5f6;
  color: #596d77;
  font-size: 10px;
  font-weight: 600;
}

.dashboard-presets :deep(.q-btn.preset-active) {
  background: #e9f3ef;
  color: #246e59;
}

.dashboard-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 14px;
}

.dashboard-kpi {
  min-width: 0;
  padding: 14px 15px;
  border: 1px solid var(--dashboard-border);
  border-radius: 10px;
  background: #fff;
}

.kpi-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: #657780;
  font-size: 11px;
  font-weight: 600;
}

.kpi-label .q-icon {
  padding: 7px;
  border-radius: 7px;
  background: #eaf2f7;
  color: #41618b;
  font-size: 15px;
}

.kpi-attention .q-icon {
  background: #fff4e4;
  color: #b27c31;
}

.kpi-delivery .q-icon {
  background: #e9f3fb;
  color: #397eae;
}

.kpi-delivered .q-icon {
  background: #e8f5ed;
  color: #3e8a5e;
}

.dashboard-kpi strong {
  display: block;
  margin: 8px 0 1px;
  color: #1d3440;
  font: 700 25px/1.2 Manrope, sans-serif;
}

.dashboard-kpi small {
  color: var(--dashboard-muted);
  font-size: 10px;
}

.dashboard-highlights {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 14px;
}

.highlight-card {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid var(--dashboard-border);
  border-radius: 9px;
  background: #fff;
}

.highlight-icon {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 8px;
  background: #eaf0fb;
  color: #34559d;
}

.highlight-ready .highlight-icon {
  background: #fff3e2;
  color: #ba7a25;
}

.highlight-completion .highlight-icon {
  background: #e6f4eb;
  color: #388557;
}

.highlight-card small,
.highlight-card strong {
  display: block;
}

.highlight-card small {
  color: #75858d;
  font-size: 10px;
}

.highlight-card strong {
  margin-top: 2px;
  color: #263f91;
  font: 700 18px/1.2 Manrope, sans-serif;
}

.highlight-card strong span {
  font-size: 13px;
}

.dashboard-charts {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(280px, 1fr);
  gap: 14px;
  margin-bottom: 14px;
}

.dashboard-panel {
  min-width: 0;
  padding: 17px;
  border: 1px solid var(--dashboard-border);
  border-radius: 10px;
  background: #fff;
}

.panel-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.panel-heading h2 {
  margin: 0;
  color: #263d48;
  font-size: 13px;
  font-weight: 700;
}

.panel-heading p {
  margin: 4px 0 0;
  color: var(--dashboard-muted);
  font-size: 10px;
}

.chart-legend {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #70818a;
  font-size: 10px;
}

.chart-legend i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #397eae;
}

.trend-chart {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  grid-template-rows: 165px 20px;
  column-gap: 8px;
  padding-top: 2px;
}

.chart-axis-labels {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 4px 0 1px;
  color: #96a1a7;
  font-size: 9px;
  text-align: right;
}

.trend-plot {
  position: relative;
  min-width: 0;
  min-height: 0;
}

.chart-gridlines {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.chart-gridlines i {
  height: 1px;
  background: #edf0f2;
}

.trend-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.chart-date-labels {
  position: relative;
  grid-column: 2;
  color: #87949b;
  font-size: 9px;
}

.chart-date-labels span {
  position: absolute;
  top: 5px;
  transform: translateX(-50%);
  white-space: nowrap;
}

.chart-date-labels span:first-child {
  transform: none;
}

.chart-date-labels span:last-child {
  transform: translateX(-100%);
}

.status-chart {
  display: grid;
  height: 183px;
  grid-auto-columns: minmax(34px, 1fr);
  grid-auto-flow: column;
  gap: 8px;
  overflow-x: auto;
  padding: 7px 2px 0;
  background: repeating-linear-gradient(
    to bottom,
    transparent 0,
    transparent 44px,
    #edf0f2 45px,
    transparent 46px
  );
}

.status-bar-column {
  display: flex;
  min-width: 34px;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
}

.status-bar-column > strong {
  margin-bottom: 4px;
  color: #60737e;
  font-size: 9px;
}

.status-bar-track {
  display: flex;
  width: 100%;
  height: 112px;
  align-items: flex-end;
  justify-content: center;
}

.status-bar-track span {
  width: min(24px, 75%);
  min-height: 3px;
  border-radius: 5px 5px 1px 1px;
  background: linear-gradient(180deg, #4c6ec0, #2b478f);
}

.status-bar-column small {
  display: block;
  width: 100%;
  min-height: 26px;
  overflow: hidden;
  margin-top: 7px;
  color: #71818a;
  font-size: 8px;
  line-height: 1.25;
  text-align: center;
}

.dashboard-empty {
  display: grid;
  min-height: 110px;
  place-items: center;
  color: #8a979d;
  font-size: 11px;
}

.dashboard-lower {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(260px, 1fr);
  gap: 14px;
}

.recent-panel {
  overflow: hidden;
}

.recent-panel .panel-heading {
  align-items: center;
  padding: 0 1px;
}

.recent-panel :deep(.orders-panel) {
  border: 0;
  border-radius: 0;
}

.recent-panel :deep(.orders-panel > .q-card__section) {
  display: none;
}

.recent-panel :deep(.orders-panel > .q-separator) {
  display: none;
}

.recent-panel :deep(.orders-table th) {
  background: #f8fafb;
}

.activity-panel {
  align-self: start;
}

.activity-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid #edf1f3;
}

.activity-item:last-of-type {
  border-bottom: 0;
}

.activity-dot {
  width: 7px;
  height: 7px;
  margin: 4px 1px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: #32866f;
}

.activity-item b,
.activity-item small {
  display: block;
}

.activity-item b {
  color: #304650;
  font-size: 10px;
  font-weight: 650;
  text-transform: capitalize;
}

.activity-item small {
  margin-top: 4px;
  color: #84929a;
  font-size: 9px;
}

.dashboard-notice {
  margin-top: 14px;
}

@media (max-width: 1100px) {
  .dashboard-filter {
    align-items: flex-start;
    flex-direction: column;
  }

  .dashboard-presets {
    justify-content: flex-start;
  }
}

@media (max-width: 900px) {
  .dashboard-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dashboard-highlights {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .dashboard-charts,
  .dashboard-lower {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .dashboard-heading {
    align-items: flex-start;
  }

  .dashboard-actions {
    gap: 5px;
  }

  .dashboard-actions :deep(.q-btn) {
    min-height: 34px;
    padding: 0 8px;
    font-size: 10px;
  }

  .dashboard-date-fields {
    width: 100%;
    flex-wrap: wrap;
  }

  .dashboard-date-fields label {
    flex: 1;
    min-width: 120px;
  }

  .dashboard-date-fields :deep(.q-field) {
    width: 100%;
  }

  .dashboard-apply {
    flex: 1;
  }

  .dashboard-presets {
    gap: 4px;
  }

  .dashboard-presets :deep(.q-btn) {
    padding: 0 7px;
    font-size: 9px;
  }

  .dashboard-kpis {
    gap: 8px;
  }

  .dashboard-highlights {
    gap: 7px;
  }

  .highlight-card {
    align-items: flex-start;
    flex-direction: column;
    gap: 7px;
    padding: 10px;
  }

  .highlight-card strong {
    font-size: 16px;
  }

  .dashboard-kpi {
    padding: 12px;
  }

  .dashboard-kpi strong {
    font-size: 22px;
  }

  .dashboard-panel {
    padding: 14px;
  }

  .trend-chart {
    grid-template-rows: 140px 20px;
  }
}
</style>
