<script setup lang="ts">
import { ref, watch } from 'vue';
import { useQuasar } from 'quasar';
import { useSession } from '../stores/session';
import { api, apiBlob } from '../services/api';
import { formatMoney, formatOrderStatus } from '../utils';

const props = defineProps<{
  modelValue: boolean;
  order: any | null;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  'order-updated': [];
}>();

const $q = useQuasar();
const session = useSession();

const pharmacies = ref<any[]>([]);
const partners = ref<any[]>([]);
const selectedPharmacy = ref('');
const selectedPartner = ref('');
const estimateDescription = ref('Prescription items');
const estimatePrice = ref<number | null>(null);
const busy = ref(false);

watch(
  () => props.order,
  async (newOrder) => {
    if (!newOrder) return;
    if (session.user?.role === 'ADMIN' && newOrder.status === 'NEW') {
      try {
        pharmacies.value = await api('/admin/pharmacies');
      } catch {}
    }
    if (session.user?.role === 'ADMIN' && newOrder.status === 'READY') {
      try {
        partners.value = await api('/admin/delivery-partners');
      } catch {}
    }
  },
  { immediate: true }
);

function statusLabel(s: string) {
  return formatOrderStatus(s);
}

function money(v: string | number) {
  return formatMoney(v);
}

async function perform(path: string, body: any, successMessage: string) {
  if (!props.order) return;
  busy.value = true;
  try {
    await api(`/orders/${props.order.id}/${path}`, {
      method: 'POST',
      body: JSON.stringify(body)
    });
    $q.notify({ type: 'positive', message: successMessage });
    emit('update:modelValue', false);
    emit('order-updated');
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Action failed' });
  } finally {
    busy.value = false;
  }
}

async function makeTrackingLink() {
  if (!props.order) return;
  try {
    const r = await api(`/orders/${props.order.id}/tracking-link`, { method: 'POST' });
    await navigator.clipboard?.writeText(r.url);
    $q.notify({ type: 'positive', message: 'Tracking link copied to clipboard' });
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Could not create tracking link' });
  }
}

async function downloadPrescription(file: { id: string; originalName: string }) {
  if (!props.order) return;
  try {
    const blob = await apiBlob(`/orders/${props.order.id}/prescriptions/${file.id}`);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.originalName;
    link.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Could not download prescription'
    });
  }
}
</script>

<template>
  <q-dialog :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
    <q-card v-if="order" class="detail-dialog">
      <q-card-section class="row items-start">
        <div>
          <div class="eyebrow">ORDER DETAILS</div>
          <h2>{{ order.publicId }}</h2>
          <q-badge :class="'status status-' + order.status.toLowerCase()">
            {{ statusLabel(order.status) }}
          </q-badge>
        </div>
        <q-space />
        <q-btn flat round icon="close" v-close-popup />
      </q-card-section>
      <q-separator />
      <q-card-section>
        <div class="detail-grid">
          <div>
            <small>CUSTOMER</small>
            <b>{{ order.customer?.name || 'Customer' }}</b>
            <span>{{ order.customer?.phone }}</span>
          </div>
          <div>
            <small>DELIVERY AREA</small>
            <b>{{ order.address?.area || 'Address needed' }}</b>
            <span>{{ order.address?.line1 || 'Not on record' }}</span>
          </div>
          <div>
            <small>PHARMACY</small>
            <b>{{ order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned' }}</b>
          </div>
          <div>
            <small>ESTIMATE</small>
            <b>{{ order.estimates?.[0] ? money(order.estimates[0].total) : 'Not submitted' }}</b>
          </div>
        </div>

        <div v-if="order.items?.length" class="q-mt-md">
          <small class="eyebrow">PRESCRIBED ITEMS</small>
          <div v-for="item in order.items" :key="item.id" class="text-caption text-weight-medium q-mt-xs">
            • {{ item.description }} (Qty: {{ item.quantity }})
          </div>
        </div>

        <div v-if="order.files?.length" class="q-mt-md">
          <small class="eyebrow">PRESCRIPTION FILES</small>
          <div v-for="file in order.files" :key="file.id" class="row items-center q-mt-xs">
            <span class="text-caption">{{ file.originalName }}</span>
            <q-space />
            <q-btn flat dense no-caps icon="download" label="Download" @click="downloadPrescription(file)" />
          </div>
        </div>

        <div class="q-mt-lg">
          <b>Order history</b>
          <q-timeline color="primary" layout="dense" class="q-mt-md">
            <q-timeline-entry
              v-for="h in order.statusHistory"
              :key="h.createdAt"
              :title="statusLabel(h.toStatus)"
              :subtitle="new Date(h.createdAt).toLocaleString('en-IN')"
              :body="h.note || ''"
            />
          </q-timeline>
        </div>

        <!-- Role-based actions -->
        <div v-if="session.user?.role === 'ADMIN' && order.status === 'NEW'" class="q-mt-md">
          <q-select
            v-model="selectedPharmacy"
            :options="pharmacies"
            option-label="name"
            option-value="id"
            emit-value
            map-options
            outlined
            dense
            label="Choose pharmacy"
          />
          <q-btn
            class="q-mt-sm"
            color="primary"
            no-caps
            :loading="busy"
            label="Assign pharmacy"
            :disable="!selectedPharmacy"
            @click="perform('assign-pharmacy', { pharmacyId: selectedPharmacy }, 'Pharmacy assigned')"
          />
        </div>

        <div v-if="session.user?.role === 'PHARMACY' && order.status === 'ASSIGNED'" class="q-mt-md">
          <q-btn
            color="primary"
            no-caps
            :loading="busy"
            label="Start prescription review"
            @click="perform('status', { status: 'REVIEWING' }, 'Review started')"
          />
        </div>

        <div v-if="session.user?.role === 'PHARMACY' && order.status === 'REVIEWING'" class="q-mt-md">
          <q-input v-model="estimateDescription" label="Medicine / item" outlined dense />
          <q-input
            v-model.number="estimatePrice"
            type="number"
            min="0"
            step="0.01"
            label="Unit price (INR)"
            outlined
            dense
            class="q-mt-sm"
          />
          <q-btn
            color="primary"
            no-caps
            :loading="busy"
            label="Submit estimate"
            class="q-mt-sm"
            :disable="!estimatePrice || estimatePrice < 0"
            @click="perform('estimate', { items: [{ description: estimateDescription, quantity: 1, unitPrice: estimatePrice }] }, 'Estimate submitted')"
          />
        </div>

        <div v-if="session.user?.role === 'PHARMACY' && order.status === 'APPROVED'" class="q-mt-md">
          <q-btn
            color="primary"
            no-caps
            :loading="busy"
            label="Start preparing"
            @click="perform('status', { status: 'PREPARING' }, 'Preparation started')"
          />
        </div>

        <div v-if="session.user?.role === 'PHARMACY' && order.status === 'PREPARING'" class="q-mt-md">
          <q-btn
            color="primary"
            no-caps
            :loading="busy"
            label="Ready for pickup"
            @click="perform('status', { status: 'READY' }, 'Order ready')"
          />
        </div>

        <div v-if="session.user?.role === 'ADMIN' && order.status === 'READY'" class="q-mt-md">
          <q-select
            v-model="selectedPartner"
            :options="partners.filter((p) => p.active)"
            option-label="name"
            option-value="id"
            emit-value
            map-options
            outlined
            dense
            label="Choose delivery partner"
          />
          <q-btn
            class="q-mt-sm"
            color="primary"
            no-caps
            :loading="busy"
            label="Assign delivery partner"
            :disable="!selectedPartner"
            @click="perform('assign-delivery', { partnerId: selectedPartner }, 'Assigned')"
          />
        </div>

        <div v-if="session.user?.role === 'DELIVERY' && order.status === 'READY'" class="q-mt-md">
          <q-btn
            color="primary"
            no-caps
            :loading="busy"
            label="Confirm pickup / start delivery"
            @click="perform('status', { status: 'IN_DELIVERY' }, 'Delivery started')"
          />
        </div>

        <div v-if="session.user?.role === 'DELIVERY' && order.status === 'IN_DELIVERY'" class="q-mt-md">
          <q-btn
            color="primary"
            no-caps
            :loading="busy"
            label="Confirm delivery"
            @click="perform('status', { status: 'DELIVERED' }, 'Delivery complete')"
          />
        </div>

        <div v-if="session.user?.role === 'ADMIN'" class="q-mt-md">
          <q-btn outline color="primary" no-caps label="Create tracking link" @click="makeTrackingLink" />
        </div>

        <div v-if="(session.user?.role === 'CUSTOMER' || session.user?.role === 'ADMIN') && order.status === 'ESTIMATED'" class="q-mt-md row q-gutter-sm">
          <q-btn
            color="primary"
            no-caps
            :loading="busy"
            :label="session.user?.role === 'ADMIN' ? 'Record customer approval' : 'Approve estimate'"
            @click="perform('decision', { estimateId: order.estimates[0]?.id, decision: 'APPROVED' }, 'Approved')"
          />
          <q-btn
            outline
            color="negative"
            no-caps
            :loading="busy"
            label="Cancel order"
            @click="perform('decision', { estimateId: order.estimates[0]?.id, decision: 'CANCELLED' }, 'Cancelled')"
          />
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
