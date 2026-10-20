<script setup lang="ts">
import { inject, onMounted, ref } from 'vue';
import { api } from '../../services/api';
import OrderTable from '../../components/OrderTable.vue';
import { formatMoney, formatOrderStatus } from '../../utils';

const openOrder = inject<(o: any) => void>('openOrder')!;

const loading = ref(false);
const apiError = ref('');
const partners = ref<any[]>([]);
const orders = ref<any[]>([]);

function money(v: string | number) {
  return formatMoney(v);
}

function statusLabel(s: string) {
  return formatOrderStatus(s);
}

function initials(s: string | null) {
  return (s || 'Partner')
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
    const [partnersRes, ordersRes] = await Promise.all([
      api('/admin/delivery-partners'),
      api('/orders?page=1&limit=20')
    ]);
    partners.value = partnersRes;
    orders.value = ordersRes.data;
  } catch (e: any) {
    apiError.value = e instanceof Error ? e.message : 'Unable to load delivery data';
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  load();
});
</script>

<template>
  <div>
    <div class="page-heading">
      <div>
        <div class="eyebrow">WORKSPACE</div>
        <h1>Delivery</h1>
        <p>Coordinate pickups and keep customers up to date.</p>
      </div>
    </div>

    <div v-if="apiError" class="error-banner">
      <q-icon name="error_outline" /> {{ apiError }}
      <q-btn flat dense no-caps label="Retry" @click="load" />
    </div>

    <q-inner-loading :showing="loading" label="Loading delivery partners…" />

    <div v-if="partners.length" class="cards-grid">
      <q-card v-for="p in partners" :key="p.id" flat bordered class="partner-card">
        <q-card-section>
          <div class="partner-name">
            <q-avatar color="blue-1" text-color="blue-8">{{ initials(p.name) }}</q-avatar>
            <div>
              <b>{{ p.name }}</b>
              <small>{{ p.phone }}</small>
            </div>
            <q-space />
            <q-badge :color="p.active ? 'positive' : 'grey'">{{ p.active ? 'Active' : 'Inactive' }}</q-badge>
          </div>
        </q-card-section>
      </q-card>
    </div>

    <div class="q-mt-lg">
      <OrderTable :orders="orders" :money="money" :status-label="statusLabel" :initials="initials" @open="openOrder" />
    </div>
  </div>
</template>
