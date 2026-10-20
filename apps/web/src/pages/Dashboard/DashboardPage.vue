<script setup lang="ts">
import { computed, inject, onMounted, ref } from 'vue';
import { useSession } from '../../stores/session';
import { api } from '../../services/api';
import OrderTable from '../../components/OrderTable.vue';
import { formatMoney, formatOrderStatus } from '../../utils';

const session = useSession();
const openOrder = inject<(o: any) => void>('openOrder')!;
const openNewOrder = inject<() => void>('openNewOrder')!;

const loading = ref(false);
const apiError = ref('');
const orders = ref<any[]>([]);
const metrics = ref<any>({ ordersToday: 0, total: 0, awaiting: 0, inDelivery: 0, delivered: 0, daily: [], statusCounts: [] });
const activity = ref<any[]>([]);
const dateFrom = ref('');
const dateTo = ref('');

function money(v: string | number) {
  return formatMoney(v);
}

function statusLabel(s: string) {
  return formatOrderStatus(s);
}

function initials(s: string | null) {
  return (s || 'Customer')
    .split(' ')
    .map((x) => x[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

async function load() {
  loading.value = true;
  apiError.value = '';
  try {
    const ordersResult = await api(`/orders?page=1&limit=8`);
    orders.value = ordersResult.data;

    if (session.user?.role === 'ADMIN') {
      metrics.value = await api(
        `/admin/metrics${dateFrom.value && dateTo.value ? `?from=${dateFrom.value}&to=${dateTo.value}` : ''}`
      );
      activity.value = await api('/admin/audit');
    }
  } catch (e: any) {
    apiError.value = e instanceof Error ? e.message : 'Unable to load dashboard data';
  } finally {
    loading.value = false;
  }
}

function setRange(name: string) {
  const to = new Date();
  const from = new Date(to);
  if (name === 'Today') from.setHours(0, 0, 0, 0);
  else if (name === 'Last 7 Days') from.setDate(to.getDate() - 6);
  else if (name === 'Last 30 Days') from.setDate(to.getDate() - 29);
  else if (name === 'This Month') from.setDate(1);
  else if (name === 'Last Month') {
    from.setMonth(to.getMonth() - 1, 1);
    to.setDate(0);
  } else if (name === 'This FY') {
    from.setMonth(to.getMonth() < 3 ? 3 : 3, 1);
    if (to.getMonth() < 3) from.setFullYear(to.getFullYear() - 1);
  }
  dateFrom.value = from.toISOString().slice(0, 10);
  dateTo.value = to.toISOString().slice(0, 10);
  load();
}

onMounted(() => {
  const to = new Date();
  const from = new Date(to);
  from.setDate(to.getDate() - 29);
  dateFrom.value = from.toISOString().slice(0, 10);
  dateTo.value = to.toISOString().slice(0, 10);
  load();
});
</script>

<template>
  <div>
    <div class="page-heading">
      <div>
        <div class="eyebrow">MEDIGO OPERATIONS</div>
        <h1>Dashboard</h1>
        <p>Here’s what’s happening with your orders today.</p>
      </div>
      <q-btn
        v-if="session.user?.role === 'ADMIN'"
        color="primary"
        unelevated
        no-caps
        icon="add"
        label="New order"
        @click="openNewOrder"
      />
    </div>

    <div v-if="apiError" class="error-banner">
      <q-icon name="error_outline" /> {{ apiError }}
      <q-btn flat dense no-caps label="Retry" @click="load" />
    </div>

    <q-inner-loading :showing="loading" label="Loading dashboard…" />

    <section class="dash-range">
      <div class="range-dates">
        <label>From <q-input v-model="dateFrom" type="date" dense outlined @update:model-value="load" /></label>
        <label>To <q-input v-model="dateTo" type="date" dense outlined @update:model-value="load" /></label>
      </div>
      <div class="range-presets">
        <q-btn
          v-for="r in ['Today', 'Last 7 Days', 'Last 30 Days', 'This Month', 'Last Month', 'This FY']"
          :key="r"
          unelevated
          no-caps
          rounded
          color="grey-2"
          text-color="dark"
          :label="r"
          @click="setRange(r)"
        />
      </div>
    </section>

    <section class="dash-kpis">
      <article class="dash-kpi">
        <div>Total orders <q-icon name="inventory_2" /></div>
        <strong>{{ metrics.total }}</strong>
        <small>In selected period</small>
      </article>
      <article class="dash-kpi">
        <div>Needs attention <q-icon name="schedule" /></div>
        <strong>{{ metrics.awaiting }}</strong>
        <small>Awaiting action</small>
      </article>
      <article class="dash-kpi">
        <div>Out for delivery <q-icon name="moped" /></div>
        <strong>{{ metrics.inDelivery }}</strong>
        <small>Active deliveries</small>
      </article>
      <article class="dash-kpi">
        <div>Delivered <q-icon name="task_alt" /></div>
        <strong>{{ metrics.delivered || 0 }}</strong>
        <small>Completed successfully</small>
      </article>
    </section>

    <section class="dash-panels">
      <article class="dash-panel">
        <h2>Order activity</h2>
        <p>Orders created each day in this period</p>
        <div v-if="!(metrics.daily || []).length" class="empty-state">No orders in this period.</div>
        <div class="chart-bars">
          <div v-for="(d, i) in metrics.daily || []" :key="i" class="chart-bar-wrap">
            <div
              class="chart-bar"
              :style="{
                height:
                  Math.max(
                    4,
                    Math.round(
                      (d.count / Math.max(1, ...(metrics.daily || []).map((x: any) => x.count))) * 100
                    )
                  ) + '%'
              }"
            />
            <small>{{ new Date(d.day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }}</small>
          </div>
        </div>
      </article>

      <article class="dash-panel">
        <h2>Order status</h2>
        <p>Current order distribution</p>
        <div v-for="s in metrics.statusCounts || []" :key="s.status" class="status-row">
          <div>
            <span>{{ statusLabel(s.status) }}</span>
            <b>{{ s.count }}</b>
          </div>
          <q-linear-progress rounded size="8px" :value="s.count / Math.max(1, metrics.total)" color="primary" track-color="grey-3" />
        </div>
        <div v-if="!(metrics.statusCounts || []).length" class="empty-state">No orders for this period.</div>
      </article>
    </section>

    <section class="dash-panels dash-lower">
      <article class="dash-panel recent-panel">
        <h2>Recent orders</h2>
        <OrderTable :orders="orders.slice(0, 5)" :money="money" :status-label="statusLabel" :initials="initials" @open="openOrder" />
      </article>
      <article class="dash-panel activity-panel">
        <h2>Recent activity</h2>
        <div v-for="a in activity.slice(0, 7)" :key="a.id" class="activity-row">
          <i />
          <div>
            <b>{{ a.action.replaceAll('_', ' ') }}</b>
            <small>{{ a.resourceType }} · {{ new Date(a.createdAt).toLocaleString('en-IN') }}</small>
          </div>
        </div>
        <div v-if="!activity.length" class="empty-state">No recent activity yet.</div>
      </article>
    </section>

    <div class="notice">
      <b>Prescription safety</b> — prescription images are not included in this web MVP. Configure private object storage and the authorization endpoint before handling real health data.
    </div>
  </div>
</template>
