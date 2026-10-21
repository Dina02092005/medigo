<script setup lang="ts">
import { inject, onMounted, ref, watch, type Ref } from 'vue';
import { useSession } from '../../stores/session';
import { api } from '../../services/api';
import OrderTable from '../../components/OrderTable.vue';
import { formatMoney, formatOrderStatus } from '../../utils';
import { ORDER_STATUSES } from '@medigo/shared';

const session = useSession();
const openOrder = inject<(o: any) => void>('openOrder')!;
const openNewOrder = inject<() => void>('openNewOrder')!;
const ordersRefreshKey = inject<Ref<number>>('ordersRefreshKey')!;

const loading = ref(false);
const apiError = ref('');
const orders = ref<any[]>([]);
const total = ref(0);
const pageNum = ref(1);
const search = ref('');
const status = ref('');
let filterTimer: any = null;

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
    const result = await api(
      `/orders?page=${pageNum.value}&limit=20${search.value ? '&q=' + encodeURIComponent(search.value) : ''}${status.value ? '&status=' + status.value : ''}`
    );
    orders.value = result.data;
    total.value = result.total;
  } catch (e: any) {
    apiError.value = e instanceof Error ? e.message : 'Unable to load orders';
  } finally {
    loading.value = false;
  }
}

watch([search, status], () => {
  pageNum.value = 1;
  clearTimeout(filterTimer);
  filterTimer = setTimeout(load, 250);
});

watch(pageNum, () => {
  load();
});

watch(ordersRefreshKey, () => {
  void load();
});

onMounted(() => {
  load();
});
</script>

<template>
  <div>
    <div class="page-heading">
      <div>
        <div class="eyebrow">WORKSPACE</div>
        <h1>Orders</h1>
        <p>Track requests from prescription to doorstep.</p>
      </div>
      <q-btn
        v-if="session.user?.role === 'ADMIN' || session.user?.role === 'CUSTOMER'"
        color="primary"
        unelevated
        no-caps
        icon="add"
        label="Create order"
        @click="openNewOrder"
      />
    </div>

    <div v-if="apiError" class="error-banner">
      <q-icon name="error_outline" /> {{ apiError }}
      <q-btn flat dense no-caps label="Retry" @click="load" />
    </div>

    <q-inner-loading :showing="loading" label="Loading orders…" />

    <div class="toolbar">
      <q-input v-model="search" dense outlined placeholder="Search customer or order ID" debounce="250">
        <template #prepend>
          <q-icon name="search" />
        </template>
      </q-input>
      <q-select
        v-model="status"
        dense
        outlined
        clearable
        emit-value
        map-options
        :options="ORDER_STATUSES.map((x) => ({ label: statusLabel(x), value: x }))"
        label="Status"
      />
    </div>

    <OrderTable :orders="orders" :money="money" :status-label="statusLabel" :initials="initials" @open="openOrder" />

    <div class="row justify-end q-mt-md">
      <q-pagination v-model="pageNum" :max="Math.max(1, Math.ceil(total / 20))" max-pages="6" direction-links color="primary" />
    </div>
  </div>
</template>
