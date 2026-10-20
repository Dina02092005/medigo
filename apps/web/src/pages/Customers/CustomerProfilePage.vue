<script setup lang="ts">
import { computed, inject, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import { api } from '../../services/api';
import { formatMoney, formatOrderStatus } from '../../utils';
import { ORDER_STATUSES } from '@medigo/shared';

const route = useRoute();
const router = useRouter();
const $q = useQuasar();

const openOrder = inject<(o: any) => void>('openOrder')!;
const setCustomerBreadcrumbName = inject<(name: string) => void>('setCustomerBreadcrumbName')!;

const customerId = computed(() => String(route.params.id || ''));
const customer = ref<any | null>(null);
const auditLogs = ref<any[]>([]);
const loading = ref(false);
const error = ref('');

// History filters
const historyStatusFilter = ref('');
const historyDateFrom = ref('');
const historyDateTo = ref('');

// Edit customer dialog state
const editDialogOpen = ref(false);
const editBusy = ref(false);
const editForm = ref({
  name: '',
  phone: '',
  email: '',
  line1: '',
  area: '',
  city: '',
  postalCode: ''
});

function money(v: string | number) {
  return formatMoney(v);
}

function statusLabel(s: string) {
  return formatOrderStatus(s);
}

function initials(s: string | null | undefined) {
  return (s || 'Customer')
    .split(' ')
    .map((x) => x[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

async function loadProfile() {
  if (!customerId.value) {
    error.value = 'Invalid customer ID provided.';
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    const res = await api(`/admin/customers/${encodeURIComponent(customerId.value)}`);
    customer.value = res.customer;
    auditLogs.value = res.auditLogs || [];
    if (customer.value?.name && setCustomerBreadcrumbName) {
      setCustomerBreadcrumbName(customer.value.name);
    }
  } catch (e: any) {
    error.value = e instanceof Error ? e.message : 'Unable to load customer profile.';
  } finally {
    loading.value = false;
  }
}

// Order Statistics mapping
const orderStats = computed(() => {
  const orders: any[] = customer.value?.orders || [];
  const total = orders.length;

  // Actual project order statuses:
  // NEW, NEEDS_DETAILS, ASSIGNED, REVIEWING, ESTIMATED
  const pending = orders.filter((o) =>
    ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED'].includes(o.status)
  ).length;

  // APPROVED, PREPARING, READY
  const processing = orders.filter((o) =>
    ['APPROVED', 'PREPARING', 'READY'].includes(o.status)
  ).length;

  // IN_DELIVERY
  const outForDelivery = orders.filter((o) => o.status === 'IN_DELIVERY').length;

  // DELIVERED
  const delivered = orders.filter((o) => o.status === 'DELIVERED').length;

  // CANCELLED, UNAVAILABLE, FAILED_DELIVERY
  const cancelled = orders.filter((o) =>
    ['CANCELLED', 'UNAVAILABLE', 'FAILED_DELIVERY'].includes(o.status)
  ).length;

  return { total, pending, processing, outForDelivery, delivered, cancelled };
});

// Filtered Order History
const filteredOrders = computed(() => {
  let list: any[] = customer.value?.orders || [];

  if (historyStatusFilter.value) {
    list = list.filter((o) => o.status === historyStatusFilter.value);
  }

  if (historyDateFrom.value) {
    const fromTime = new Date(historyDateFrom.value + 'T00:00:00').getTime();
    list = list.filter((o) => new Date(o.createdAt).getTime() >= fromTime);
  }

  if (historyDateTo.value) {
    const toTime = new Date(historyDateTo.value + 'T23:59:59.999').getTime();
    list = list.filter((o) => new Date(o.createdAt).getTime() <= toTime);
  }

  return list;
});

// Real chronological activity events from database
const chronologicalActivities = computed(() => {
  if (!customer.value) return [];
  const events: Array<{ id: string; type: string; title: string; subtitle: string; date: Date; icon: string; color: string }> = [];

  // Customer registered event
  if (customer.value.createdAt) {
    events.push({
      id: 'reg-' + customer.value.id,
      type: 'registration',
      title: 'Customer account created',
      subtitle: `Registered with mobile ${customer.value.phone}`,
      date: new Date(customer.value.createdAt),
      icon: 'person_add',
      color: 'teal'
    });
  }

  // Audit log updates (e.g., info updates)
  for (const log of auditLogs.value) {
    if (log.action === 'CUSTOMER_UPDATE') {
      events.push({
        id: 'audit-' + log.id,
        type: 'update',
        title: 'Customer profile updated',
        subtitle: 'Profile contact or address details modified by admin',
        date: new Date(log.createdAt),
        icon: 'manage_accounts',
        color: 'primary'
      });
    }
  }

  // Order events & status history
  const orders: any[] = customer.value.orders || [];
  for (const o of orders) {
    // Order creation
    events.push({
      id: 'order-create-' + o.id,
      type: 'order_create',
      title: `Order ${o.publicId} created`,
      subtitle: `Initial status: ${statusLabel(o.status)} · Source: ${o.source || 'WHATSAPP'}`,
      date: new Date(o.createdAt),
      icon: 'receipt_long',
      color: 'blue'
    });

    // Status transitions
    if (Array.isArray(o.statusHistory)) {
      for (const h of o.statusHistory) {
        if (h.toStatus === 'DELIVERED') {
          events.push({
            id: 'sh-del-' + (h.id || h.createdAt),
            type: 'delivery_complete',
            title: `Order ${o.publicId} delivered`,
            subtitle: h.note || 'Doorstep delivery completed successfully',
            date: new Date(h.createdAt),
            icon: 'task_alt',
            color: 'positive'
          });
        } else if (h.toStatus === 'CANCELLED') {
          events.push({
            id: 'sh-can-' + (h.id || h.createdAt),
            type: 'cancelled',
            title: `Order ${o.publicId} cancelled`,
            subtitle: h.note || 'Order was cancelled',
            date: new Date(h.createdAt),
            icon: 'cancel',
            color: 'negative'
          });
        } else if (h.toStatus !== 'NEW') {
          events.push({
            id: 'sh-' + (h.id || h.createdAt),
            type: 'status_change',
            title: `Order ${o.publicId} status changed to ${statusLabel(h.toStatus)}`,
            subtitle: h.note || `Status transition: ${statusLabel(h.toStatus)}`,
            date: new Date(h.createdAt),
            icon: 'sync_alt',
            color: 'indigo'
          });
        }
      }
    }
  }

  // Sort strictly descending by date
  events.sort((a, b) => b.date.getTime() - a.date.getTime());
  return events;
});

function openEditDialog() {
  if (!customer.value) return;
  const addr = customer.value.addresses?.[0] || {};
  editForm.value = {
    name: customer.value.name || '',
    phone: customer.value.phone || '',
    email: customer.value.users?.[0]?.email || '',
    line1: addr.line1 || '',
    area: addr.area || '',
    city: addr.city || 'Chennai',
    postalCode: addr.postalCode || ''
  };
  editDialogOpen.value = true;
}

async function saveCustomerEdit() {
  if (!customer.value) return;
  editBusy.value = true;
  try {
    await api(`/admin/customers/${customer.value.id}`, {
      method: 'PATCH',
      body: JSON.stringify(editForm.value)
    });
    $q.notify({ type: 'positive', message: 'Customer details updated successfully' });
    editDialogOpen.value = false;
    await loadProfile();
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Failed to update customer' });
  } finally {
    editBusy.value = false;
  }
}

watch(customerId, () => {
  loadProfile();
});

onMounted(() => {
  loadProfile();
});
</script>

<template>
  <div class="customer-profile-page">
    <!-- Top Action Bar -->
    <div class="profile-top-bar row items-center justify-between q-mb-md">
      <q-btn
        flat
        no-caps
        icon="arrow_back"
        color="primary"
        label="Back to Customers"
        @click="router.push('/customers')"
      />
      <div v-if="customer" class="row items-center q-gutter-sm">
        <q-badge
          :color="customer.users?.[0]?.active !== false ? 'positive' : 'grey-6'"
          text-color="white"
          class="q-px-sm q-py-xs"
        >
          {{ customer.users?.[0]?.active !== false ? 'Active Account' : 'Inactive Account' }}
        </q-badge>
        <q-btn
          color="primary"
          outline
          dense
          no-caps
          icon="edit"
          label="Edit Customer"
          class="q-px-sm"
          @click="openEditDialog"
        />
      </div>
    </div>

    <!-- Error state with Return Action -->
    <div v-if="error" class="error-banner row items-center justify-between">
      <div class="row items-center q-gutter-sm">
        <q-icon name="error_outline" size="20px" />
        <span>{{ error }}</span>
      </div>
      <div class="row items-center q-gutter-xs">
        <q-btn flat dense no-caps label="Retry" @click="loadProfile" />
        <q-btn flat dense no-caps label="Return to list" @click="router.push('/customers')" />
      </div>
    </div>

    <q-inner-loading :showing="loading" label="Loading customer profile…" />

    <template v-if="customer">
      <!-- Section A: Customer Information Card -->
      <q-card flat bordered class="profile-header-card q-mb-lg">
        <q-card-section>
          <div class="row items-start justify-between flex-wrap q-col-gutter-md">
            <div class="row items-center q-gutter-md">
              <q-avatar size="64px" color="green-1" text-color="primary" class="profile-avatar shadow-1">
                {{ initials(customer.name) }}
              </q-avatar>
              <div>
                <div class="eyebrow">CUSTOMER PROFILE</div>
                <h1 class="customer-name-heading">{{ customer.name || 'Unnamed Customer' }}</h1>
                <div class="row items-center q-gutter-sm text-caption text-grey-7">
                  <span>ID: <code class="id-tag">{{ customer.id }}</code></span>
                  <span>•</span>
                  <span>Registered: <b>{{ new Date(customer.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) }}</b></span>
                </div>
              </div>
            </div>

            <div class="action-buttons-wrap">
              <q-btn
                color="primary"
                unelevated
                no-caps
                icon="edit"
                label="Edit Customer"
                @click="openEditDialog"
              />
            </div>
          </div>

          <q-separator class="q-my-md" />

          <!-- Contact & Delivery Info Grid -->
          <div class="customer-info-grid">
            <div class="info-block">
              <div class="info-label"><q-icon name="phone" size="14px" /> Mobile / WhatsApp</div>
              <div class="info-value">
                <span class="text-weight-bold">{{ customer.phone }}</span>
                <q-badge color="green-1" text-color="positive" class="q-ml-xs">WhatsApp</q-badge>
              </div>
            </div>

            <div class="info-block">
              <div class="info-label"><q-icon name="email" size="14px" /> Email Address</div>
              <div class="info-value">
                {{ customer.users?.[0]?.email || 'No email on record' }}
              </div>
            </div>

            <div class="info-block">
              <div class="info-label"><q-icon name="location_on" size="14px" /> Delivery Address</div>
              <div class="info-value">
                <template v-if="customer.addresses?.length">
                  {{ customer.addresses[0].line1 }}
                </template>
                <template v-else>
                  <span class="text-grey-5">No address on record</span>
                </template>
              </div>
            </div>

            <div class="info-block">
              <div class="info-label"><q-icon name="map" size="14px" /> Area / City / PIN</div>
              <div class="info-value">
                <template v-if="customer.addresses?.length">
                  {{ customer.addresses[0].area }}, {{ customer.addresses[0].city }}
                  <span v-if="customer.addresses[0].postalCode"> - {{ customer.addresses[0].postalCode }}</span>
                </template>
                <template v-else>
                  <span class="text-grey-5">—</span>
                </template>
              </div>
            </div>
          </div>
        </q-card-section>
      </q-card>

      <!-- Section B: Customer Order Statistics Cards -->
      <div class="section-title-wrap q-mb-sm">
        <h2>Customer Order Statistics</h2>
        <p>Order metrics and fulfillment performance for this customer.</p>
      </div>

      <section class="dash-kpis stats-six-grid q-mb-lg">
        <article class="dash-kpi">
          <div>Total Orders <q-icon name="inventory_2" /></div>
          <strong>{{ orderStats.total }}</strong>
          <small>Lifetime order count</small>
        </article>

        <article class="dash-kpi">
          <div>New / Pending <q-icon name="schedule" /></div>
          <strong>{{ orderStats.pending }}</strong>
          <small>Awaiting review / estimate</small>
        </article>

        <article class="dash-kpi">
          <div>In Processing <q-icon name="hourglass_top" /></div>
          <strong>{{ orderStats.processing }}</strong>
          <small>Approved or preparing</small>
        </article>

        <article class="dash-kpi">
          <div>Out for Delivery <q-icon name="moped" /></div>
          <strong>{{ orderStats.outForDelivery }}</strong>
          <small>Active deliveries</small>
        </article>

        <article class="dash-kpi">
          <div>Delivered <q-icon name="task_alt" /></div>
          <strong>{{ orderStats.delivered }}</strong>
          <small>Completed doorstep orders</small>
        </article>

        <article class="dash-kpi">
          <div>Cancelled / Issues <q-icon name="cancel" /></div>
          <strong>{{ orderStats.cancelled }}</strong>
          <small>Cancelled or unavailable</small>
        </article>
      </section>

      <!-- Section C & D: Order History & Activity Timeline Layout -->
      <div class="profile-main-grid">
        <!-- Section C: Customer Order History -->
        <div class="order-history-column">
          <q-card flat bordered class="orders-panel">
            <q-card-section>
              <div class="row items-center justify-between flex-wrap q-gutter-sm">
                <div>
                  <h2 class="q-ma-none text-h6 text-weight-bold">Order History</h2>
                  <div class="text-caption text-grey-7">{{ filteredOrders.length }} orders listed</div>
                </div>

                <!-- Order History Filters -->
                <div class="row items-center q-gutter-xs flex-wrap">
                  <q-select
                    v-model="historyStatusFilter"
                    dense
                    outlined
                    clearable
                    emit-value
                    map-options
                    :options="ORDER_STATUSES.map((s) => ({ label: statusLabel(s), value: s }))"
                    label="Status Filter"
                    style="min-width: 140px;"
                  />
                  <q-input
                    v-model="historyDateFrom"
                    type="date"
                    dense
                    outlined
                    label="From Date"
                    style="max-width: 130px;"
                  />
                  <q-input
                    v-model="historyDateTo"
                    type="date"
                    dense
                    outlined
                    label="To Date"
                    style="max-width: 130px;"
                  />
                </div>
              </div>
            </q-card-section>

            <q-separator />

            <div class="table-scroll">
              <table class="orders-table">
                <thead>
                  <tr>
                    <th>ORDER ID</th>
                    <th>ORDER DATE</th>
                    <th>PRESCRIPTION / MEDICINES</th>
                    <th>PHARMACY</th>
                    <th>DELIVERY PARTNER</th>
                    <th>AMOUNT</th>
                    <th>STATUS</th>
                    <th style="text-align: right;">ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="o in filteredOrders"
                    :key="o.id"
                    class="order-row"
                    @click="openOrder(o)"
                  >
                    <td>
                      <button class="link-button" @click.stop="openOrder(o)">
                        {{ o.publicId }}
                      </button>
                    </td>
                    <td>
                      {{ new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) }}
                    </td>
                    <td>
                      <div class="ellipsis" style="max-width: 180px;">
                        {{ o.items?.[0]?.description || 'Prescription order' }}
                      </div>
                    </td>
                    <td>
                      <span>{{ o.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned' }}</span>
                    </td>
                    <td>
                      <span>{{ o.deliveryAssignments?.[0]?.partner?.name || 'Unassigned' }}</span>
                    </td>
                    <td>
                      <b>{{ o.estimates?.[0] ? money(o.estimates[0].total) : '—' }}</b>
                    </td>
                    <td>
                      <q-badge :class="'status status-' + o.status.toLowerCase()">
                        {{ statusLabel(o.status) }}
                      </q-badge>
                    </td>
                    <td style="text-align: right;">
                      <q-btn
                        flat
                        dense
                        no-caps
                        color="primary"
                        label="View Order"
                        @click.stop="openOrder(o)"
                      />
                    </td>
                  </tr>
                  <tr v-if="!filteredOrders.length">
                    <td colspan="8" class="empty-state">
                      <q-icon name="receipt" size="32px" color="grey-5" class="q-mb-xs" /><br />
                      No orders match the selected filters.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </q-card>
        </div>

        <!-- Section D: Customer Activity Timeline -->
        <div class="activity-timeline-column">
          <q-card flat bordered class="orders-panel">
            <q-card-section>
              <h2 class="q-ma-none text-h6 text-weight-bold">Recent Customer Activity</h2>
              <div class="text-caption text-grey-7">Verified audit & order events</div>
            </q-card-section>

            <q-separator />

            <q-card-section>
              <q-timeline color="primary" layout="dense" class="customer-activity-timeline">
                <q-timeline-entry
                  v-for="act in chronologicalActivities.slice(0, 15)"
                  :key="act.id"
                  :title="act.title"
                  :subtitle="act.date.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })"
                  :icon="act.icon"
                  :color="act.color"
                >
                  <div class="text-caption text-grey-8">{{ act.subtitle }}</div>
                </q-timeline-entry>
              </q-timeline>

              <div v-if="!chronologicalActivities.length" class="empty-state">
                No recorded customer activity yet.
              </div>
            </q-card-section>
          </q-card>
        </div>
      </div>
    </template>

    <!-- Edit Customer Modal Dialog -->
    <q-dialog v-model="editDialogOpen">
      <q-card class="detail-dialog">
        <q-card-section class="row items-center justify-between">
          <div>
            <div class="eyebrow">ADMIN MANAGEMENT</div>
            <h2>Edit Customer Profile</h2>
          </div>
          <q-btn flat round icon="close" v-close-popup />
        </q-card-section>
        <q-separator />
        <q-card-section class="q-gutter-sm">
          <q-input v-model="editForm.name" label="Customer Name" outlined dense />
          <q-input v-model="editForm.phone" label="Mobile / WhatsApp Number" outlined dense />
          <q-input v-model="editForm.email" label="Email Address" type="email" outlined dense />
          <q-input v-model="editForm.line1" label="Address Line 1" outlined dense />
          <div class="row q-col-gutter-sm">
            <div class="col-6">
              <q-input v-model="editForm.area" label="Area" outlined dense />
            </div>
            <div class="col-6">
              <q-input v-model="editForm.city" label="City" outlined dense />
            </div>
          </div>
          <q-input v-model="editForm.postalCode" label="Postal PIN Code" outlined dense />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat no-caps label="Cancel" v-close-popup />
          <q-btn
            color="primary"
            no-caps
            label="Save Changes"
            :loading="editBusy"
            :disable="!editForm.name || !editForm.phone"
            @click="saveCustomerEdit"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<style scoped>
.customer-profile-page {
  animation: fadeIn 0.2s ease-in;
}
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
.profile-header-card {
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid #e4e9ed;
}
.customer-name-heading {
  font-family: 'Manrope', sans-serif;
  font-size: 24px;
  font-weight: 700;
  color: #172d38;
  margin: 3px 0 6px;
}
.id-tag {
  background: #edf3f0;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 11px;
  color: #216f58;
}
.customer-info-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.info-block {
  background: #f7faf8;
  border: 1px solid #e8efec;
  border-radius: 10px;
  padding: 12px 14px;
}
.info-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  letter-spacing: 0.6px;
  font-weight: 700;
  color: #7b8e85;
  text-transform: uppercase;
  margin-bottom: 5px;
}
.info-value {
  font-size: 12px;
  color: #1c322b;
  font-weight: 500;
  word-break: break-word;
}
.section-title-wrap h2 {
  font-size: 16px;
  font-weight: 700;
  color: #1b2f28;
  margin: 0 0 2px;
}
.section-title-wrap p {
  font-size: 11px;
  color: #819189;
  margin: 0;
}
.stats-six-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;
}
.profile-main-grid {
  display: grid;
  grid-template-columns: 1.6fr 1fr;
  gap: 16px;
}
.order-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.order-row:hover {
  background: #f5f8f6;
}
.customer-activity-timeline {
  font-size: 11px;
  padding-left: 8px;
}

@media (max-width: 1200px) {
  .stats-six-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .customer-info-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .profile-main-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 700px) {
  .stats-six-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .customer-info-grid {
    grid-template-columns: 1fr;
  }
  .profile-header-card {
    padding: 12px;
  }
  .customer-name-heading {
    font-size: 20px;
  }
}
</style>
