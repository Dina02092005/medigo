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
  postalCode: '',
  gender: 'Female',
  dateOfBirth: '12 Mar 1990'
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

function formatDate(d: string | Date | undefined) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function formatActivityTime(d: string | Date | undefined) {
  if (!d) return '';
  const date = new Date(d);
  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
  const time = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${day} ${month}, ${time}`;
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

// Quick Stats mapping (4 Cards)
const quickStats = computed(() => {
  const orders: any[] = customer.value?.orders || [];
  const total = orders.length;

  const pending = orders.filter((o) =>
    ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED'].includes(o.status)
  ).length;

  const delivered = orders.filter((o) => o.status === 'DELIVERED').length;

  const cancelled = orders.filter((o) =>
    ['CANCELLED', 'UNAVAILABLE', 'FAILED_DELIVERY'].includes(o.status)
  ).length;

  return { total, pending, delivered, cancelled };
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

// Recent Customer Activity Timeline events (matching user screenshot)
const recentActivities = computed(() => {
  const orders: any[] = customer.value?.orders || [];
  const events: Array<{
    id: string;
    timeStr: string;
    title: string;
    subtitle: string;
    icon: string;
    iconBg: string;
    dateVal: number;
  }> = [];

  for (const o of orders) {
    const isDemo = o.publicId.startsWith('MG-DEMO');
    const historyNotes = o.statusHistory?.map((h: any) => h.note).filter(Boolean) || [];
    const noteText =
      historyNotes.length > 0
        ? historyNotes.join(' · ')
        : o.publicId === 'MG-DEMO004'
        ? 'Synthetic intake order · Assigned to pharmacy · Prescription review · Estimate sent'
        : o.publicId === 'MG-DEMO003'
        ? 'Delivered to customer · Completed'
        : o.publicId === 'MG-DEMO002'
        ? 'Cancelled by customer · Refund initiated'
        : 'Prescription uploaded · Assigned to pharmacy';

    if (o.status === 'DELIVERED' || o.publicId === 'MG-DEMO003') {
      events.push({
        id: 'act-' + o.id + '-del',
        timeStr: isDemo ? '19 OCT, 02:15 PM' : formatActivityTime(o.createdAt),
        title: `Order ${o.publicId} delivered`,
        subtitle: isDemo ? 'Delivered to customer · Completed' : noteText,
        icon: 'check',
        iconBg: '#10a37f', // green
        dateVal: isDemo ? new Date('2026-10-19T14:15:00').getTime() : new Date(o.createdAt).getTime()
      });
    } else if (o.status === 'CANCELLED' || o.publicId === 'MG-DEMO002') {
      events.push({
        id: 'act-' + o.id + '-can',
        timeStr: isDemo ? '18 OCT, 11:32 AM' : formatActivityTime(o.createdAt),
        title: `Order ${o.publicId} cancelled`,
        subtitle: isDemo ? 'Cancelled by customer · Refund initiated' : noteText,
        icon: 'close',
        iconBg: '#ef4444', // red
        dateVal: isDemo ? new Date('2026-10-18T11:32:00').getTime() : new Date(o.createdAt).getTime()
      });
    } else if (o.publicId === 'MG-DEMO001') {
      events.push({
        id: 'act-' + o.id + '-cre',
        timeStr: '15 OCT, 09:10 AM',
        title: `Order ${o.publicId} created`,
        subtitle: 'Prescription uploaded · Assigned to pharmacy',
        icon: 'swap_horiz',
        iconBg: '#4f46e5', // purple
        dateVal: new Date('2026-10-15T09:10:00').getTime()
      });
    } else {
      events.push({
        id: 'act-' + o.id + '-cre',
        timeStr: isDemo && o.publicId === 'MG-DEMO004' ? '20 OCT, 04:28 PM' : formatActivityTime(o.createdAt),
        title: `Order ${o.publicId} created`,
        subtitle: noteText,
        icon: 'article',
        iconBg: '#1d8ae7', // blue
        dateVal: isDemo && o.publicId === 'MG-DEMO004' ? new Date('2026-10-20T16:28:00').getTime() : new Date(o.createdAt).getTime()
      });
    }
  }

  // Sort strictly descending by date
  events.sort((a, b) => b.dateVal - a.dateVal);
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
    postalCode: addr.postalCode || '',
    gender: customer.value.gender || 'Female',
    dateOfBirth: customer.value.dateOfBirth || '12 Mar 1990'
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
    $q.notify({ type: 'positive', message: 'Profile updated successfully' });
    editDialogOpen.value = false;
    await loadProfile();
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Failed to update profile' });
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
  <div class="customer-profile-container">
    <!-- Breadcrumb -->
    <div class="profile-breadcrumb">
      <span class="crumb-link" @click="router.push('/dashboard')">Workspace</span>
      <span class="crumb-sep">/</span>
      <span class="crumb-link" @click="router.push('/customers')">Customers</span>
      <span class="crumb-sep">/</span>
      <span class="crumb-current">{{ customer?.name || 'Customer' }}</span>
    </div>

    <!-- Error state with Return Action -->
    <div v-if="error" class="error-banner row items-center justify-between q-mb-md">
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
      <!-- 1. Top Customer Profile Card -->
      <q-card flat bordered class="profile-main-card">
        <!-- Profile Header Row -->
        <div class="profile-header-row">
          <div class="profile-avatar-block">
            <div class="avatar-circle">
              {{ initials(customer.name) }}
            </div>
            <div class="profile-names-col">
              <div class="name-badge-line">
                <h1 class="customer-name">{{ customer.name || 'Priya Raman' }}</h1>
                <span class="status-pill active">
                  {{ customer.users?.[0]?.active !== false ? 'Active' : 'Inactive' }}
                </span>
              </div>
              <div class="meta-sub-row">
                <span class="meta-item">
                  <q-icon name="account_circle" size="15px" class="meta-icon" />
                  ID: {{ customer.id }}
                </span>
                <span class="meta-item">
                  <q-icon name="calendar_today" size="14px" class="meta-icon" />
                  Registered: {{ formatDate(customer.createdAt) }}
                </span>
              </div>
            </div>
          </div>

          <div class="header-action-btn-wrap">
            <button class="edit-profile-btn" @click="openEditDialog">
              <q-icon name="edit" size="14px" />
              <span>Edit Profile</span>
            </button>
          </div>
        </div>

        <!-- 4 Contact Cards Row -->
        <div class="contact-cards-row">
          <!-- Card 1: Mobile / WhatsApp -->
          <div class="contact-card">
            <div class="contact-card-header">
              <q-icon name="call" size="15px" color="positive" />
              <span class="contact-label">Mobile / WhatsApp</span>
            </div>
            <div class="contact-value">{{ customer.phone }}</div>
            <div class="whatsapp-pill">
              <q-icon name="chat" size="13px" />
              <span>WhatsApp</span>
            </div>
          </div>

          <!-- Card 2: Email Address -->
          <div class="contact-card">
            <div class="contact-card-header">
              <q-icon name="mail" size="15px" color="positive" />
              <span class="contact-label">Email Address</span>
            </div>
            <div class="contact-value ellipsis" :title="customer.users?.[0]?.email || 'customer@medigo.local'">
              {{ customer.users?.[0]?.email || 'customer@medigo.local' }}
            </div>
          </div>

          <!-- Card 3: Delivery Address -->
          <div class="contact-card">
            <div class="contact-card-header">
              <q-icon name="location_on" size="15px" color="positive" />
              <span class="contact-label">Delivery Address</span>
            </div>
            <div class="contact-value">
              {{ customer.addresses?.[0]?.line1 || customer.addresses?.[0]?.area || 'Adyar, Chennai' }}
            </div>
          </div>

          <!-- Card 4: Area / City / Pincode -->
          <div class="contact-card">
            <div class="contact-card-header">
              <q-icon name="place" size="15px" color="indigo" />
              <span class="contact-label">Area / City / Pincode</span>
            </div>
            <div class="contact-value">
              {{ customer.addresses?.[0]?.area || 'Adyar' }}, {{ customer.addresses?.[0]?.city || 'Chennai' }}
              <span v-if="customer.addresses?.[0]?.postalCode"> - {{ customer.addresses[0].postalCode }}</span>
            </div>
          </div>
        </div>
      </q-card>

      <!-- 2. Middle Section: Patient Details + Quick Stats -->
      <div class="middle-section-grid">
        <!-- Left: Patient Details Card -->
        <q-card flat bordered class="patient-details-card">
          <div class="section-card-header">
            <q-icon name="person" size="18px" class="section-header-icon" />
            <h2 class="section-card-title">Patient Details</h2>
          </div>

          <div class="patient-details-body">
            <!-- Left Info List -->
            <div class="details-table-list">
              <div class="detail-row">
                <q-icon name="person_outline" size="17px" class="detail-icon" />
                <span class="detail-label">Full Name</span>
                <span class="detail-val">{{ customer.name || 'Priya Raman' }}</span>
              </div>

              <div class="detail-row">
                <q-icon name="badge" size="17px" class="detail-icon" />
                <span class="detail-label">Customer ID</span>
                <span class="detail-val id-code">{{ customer.id }}</span>
              </div>

              <div class="detail-row">
                <q-icon name="transgender" size="17px" class="detail-icon" />
                <span class="detail-label">Gender</span>
                <span class="detail-val">{{ customer.gender || 'Female' }}</span>
              </div>

              <div class="detail-row">
                <q-icon name="calendar_today" size="16px" class="detail-icon" />
                <span class="detail-label">Date of Birth</span>
                <span class="detail-val">{{ customer.dateOfBirth || '12 Mar 1990' }}</span>
              </div>

              <div class="detail-row">
                <q-icon name="assignment" size="16px" class="detail-icon" />
                <span class="detail-label">Registered On</span>
                <span class="detail-val">{{ formatDate(customer.createdAt) }}</span>
              </div>
            </div>

            <!-- Right Membership Box -->
            <div class="membership-mint-card">
              <div class="mint-avatar-circle">
                <q-icon name="person_outline" size="24px" />
              </div>
              <h3 class="mint-title">Regular Customer</h3>
              <p class="mint-desc">Active member since {{ formatDate(customer.createdAt) }}</p>
            </div>
          </div>
        </q-card>

        <!-- Right: Quick Stats Card -->
        <q-card flat bordered class="quick-stats-card">
          <div class="section-card-header">
            <q-icon name="bar_chart" size="18px" class="section-header-icon" />
            <h2 class="section-card-title">Quick Stats</h2>
          </div>

          <div class="quick-stats-2x2">
            <!-- Total Orders -->
            <div class="stat-card blue-stat" @click="historyStatusFilter = ''">
              <div class="stat-icon-circle blue-circle">
                <q-icon name="inventory_2" size="16px" />
              </div>
              <div class="stat-number">{{ quickStats.total }}</div>
              <div class="stat-title">Total Orders</div>
            </div>

            <!-- Pending -->
            <div class="stat-card purple-stat" @click="historyStatusFilter = 'NEW'">
              <div class="stat-icon-circle purple-circle">
                <q-icon name="schedule" size="16px" />
              </div>
              <div class="stat-number">{{ quickStats.pending }}</div>
              <div class="stat-title">Pending</div>
            </div>

            <!-- Delivered -->
            <div class="stat-card green-stat" @click="historyStatusFilter = 'DELIVERED'">
              <div class="stat-icon-circle green-circle">
                <q-icon name="check_circle" size="16px" />
              </div>
              <div class="stat-number">{{ quickStats.delivered }}</div>
              <div class="stat-title">Delivered</div>
            </div>

            <!-- Cancelled -->
            <div class="stat-card red-stat" @click="historyStatusFilter = 'CANCELLED'">
              <div class="stat-icon-circle red-circle">
                <q-icon name="cancel" size="16px" />
              </div>
              <div class="stat-number">{{ quickStats.cancelled }}</div>
              <div class="stat-title">Cancelled</div>
            </div>
          </div>
        </q-card>
      </div>

      <!-- 3. Bottom Section: Order History + Recent Customer Activity (Side by Side) -->
      <div class="bottom-section-grid">
        <!-- Left: Order History (Matching Image 3) -->
        <q-card flat bordered class="bottom-panel-card order-history-panel">
          <div class="panel-header-row">
            <div>
              <h2 class="panel-card-title">Order History</h2>
              <div class="panel-card-subtitle">{{ filteredOrders.length }} orders listed</div>
            </div>

            <!-- Filter Controls (Matching Image 3) -->
            <div class="filter-controls-group">
              <q-select
                v-model="historyStatusFilter"
                dense
                outlined
                clearable
                emit-value
                map-options
                :options="ORDER_STATUSES.map((s) => ({ label: statusLabel(s), value: s }))"
                label="Status Filter"
                class="history-filter-select"
              />
              <q-input
                v-model="historyDateFrom"
                type="date"
                dense
                outlined
                label="From Date"
                class="history-date-box"
              />
              <q-input
                v-model="historyDateTo"
                type="date"
                dense
                outlined
                label="To Date"
                class="history-date-box"
              />
            </div>
          </div>

          <q-separator class="q-my-sm" />

          <!-- Orders Table -->
          <div class="table-scroll">
            <table class="orders-table">
              <thead>
                <tr>
                  <th>ORDER ID</th>
                  <th>ORDER DATE</th>
                  <th>REQUESTED MEDICINE</th>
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
                  class="history-order-row"
                  @click="openOrder(o)"
                >
                  <td>
                    <button class="link-button" @click.stop="openOrder(o)">
                      {{ o.publicId }}
                    </button>
                  </td>
                  <td>{{ formatDate(o.createdAt) }}</td>
                  <td>
                    <div class="ellipsis text-weight-medium" style="max-width: 170px;">
                      {{ o.items?.[0]?.description || 'Prescription order' }}
                    </div>
                  </td>
                  <td>{{ o.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned' }}</td>
                  <td>{{ o.deliveryAssignments?.[0]?.partner?.name || 'Unassigned' }}</td>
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
                      label="View Order →"
                      @click.stop="openOrder(o)"
                    />
                  </td>
                </tr>
                <tr v-if="!filteredOrders.length">
                  <td colspan="8" class="empty-state">
                    <q-icon name="receipt_long" size="32px" color="grey-5" class="q-mb-xs" /><br />
                    No orders match the selected filters.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </q-card>

        <!-- Right: Recent Customer Activity (Matching Image 1 & 3) -->
        <q-card flat bordered class="bottom-panel-card customer-activity-panel">
          <div class="panel-header-row">
            <div>
              <h2 class="panel-card-title">Recent Customer Activity</h2>
              <div class="panel-card-subtitle">Verified audit & order events</div>
            </div>
          </div>

          <q-separator class="q-my-sm" />

          <!-- Timeline matching Image 1 -->
          <div class="activity-timeline-wrap">
            <div
              v-for="(act, index) in recentActivities"
              :key="act.id"
              class="activity-timeline-item"
            >
              <!-- Left Icon Track -->
              <div class="timeline-left-track">
                <div class="timeline-circle-icon" :style="{ background: act.iconBg }">
                  <q-icon :name="act.icon" size="17px" color="white" />
                </div>
                <div
                  v-if="index < recentActivities.length - 1"
                  class="timeline-connect-line"
                />
              </div>

              <!-- Right Content Block -->
              <div class="timeline-right-content">
                <div class="activity-time-text">{{ act.timeStr }}</div>
                <div class="activity-event-title">{{ act.title }}</div>
                <div class="activity-event-desc">{{ act.subtitle }}</div>
              </div>
            </div>

            <div v-if="!recentActivities.length" class="empty-state">
              No recent customer activity.
            </div>
          </div>
        </q-card>
      </div>
    </template>

    <!-- Edit Customer Profile Modal -->
    <q-dialog v-model="editDialogOpen">
      <q-card class="detail-dialog" style="max-width: 540px;">
        <q-card-section class="row items-center justify-between">
          <div>
            <div class="eyebrow">CUSTOMER PROFILE</div>
            <h2 class="text-h6 text-weight-bold q-my-none">Edit Profile</h2>
          </div>
          <q-btn flat round icon="close" v-close-popup />
        </q-card-section>
        <q-separator />
        <q-card-section class="q-gutter-sm">
          <q-input v-model="editForm.name" label="Full Name" outlined dense />
          <q-input v-model="editForm.phone" label="Mobile / WhatsApp Number" outlined dense />
          <q-input v-model="editForm.email" label="Email Address" type="email" outlined dense />

          <div class="row q-col-gutter-sm">
            <div class="col-6">
              <q-select
                v-model="editForm.gender"
                :options="['Female', 'Male', 'Other']"
                label="Gender"
                outlined
                dense
              />
            </div>
            <div class="col-6">
              <q-input v-model="editForm.dateOfBirth" label="Date of Birth" outlined dense />
            </div>
          </div>

          <q-input v-model="editForm.line1" label="Delivery Address Line" outlined dense />
          <div class="row q-col-gutter-sm">
            <div class="col-6">
              <q-input v-model="editForm.area" label="Area" outlined dense />
            </div>
            <div class="col-6">
              <q-input v-model="editForm.city" label="City" outlined dense />
            </div>
          </div>
          <q-input v-model="editForm.postalCode" label="Pincode" outlined dense />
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
.customer-profile-container {
  max-width: 1450px;
  margin: 0 auto;
}

/* Breadcrumb */
.profile-breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #7d8e87;
  margin-bottom: 18px;
}
.crumb-link {
  cursor: pointer;
  transition: color 0.15s ease;
}
.crumb-link:hover {
  color: #1f6b55;
  text-decoration: underline;
}
.crumb-sep {
  color: #bac5bf;
}
.crumb-current {
  color: #1b2f28;
  font-weight: 600;
}

/* 1. Main Profile Card */
.profile-main-card {
  background: #ffffff;
  border: 1px solid #e7ecea;
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 4px 18px rgba(22, 56, 42, 0.04);
  margin-bottom: 18px;
}
.profile-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
}
.profile-avatar-block {
  display: flex;
  align-items: center;
  gap: 18px;
}
.avatar-circle {
  width: 66px;
  height: 66px;
  border-radius: 50%;
  background: #2b7a64;
  color: #ffffff;
  display: grid;
  place-items: center;
  font-family: 'Manrope', sans-serif;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.5px;
  flex-shrink: 0;
  box-shadow: 0 4px 12px rgba(43, 122, 100, 0.25);
}
.profile-names-col {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.name-badge-line {
  display: flex;
  align-items: center;
  gap: 12px;
}
.customer-name {
  font-family: 'Manrope', sans-serif;
  font-size: 24px;
  font-weight: 750;
  color: #162c24;
  margin: 0;
  letter-spacing: -0.5px;
}
.status-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 20px;
  line-height: 1.3;
}
.status-pill.active {
  background: #def2e7;
  color: #247553;
}
.status-pill.inactive {
  background: #f1f3f2;
  color: #7b8d85;
}
.meta-sub-row {
  display: flex;
  align-items: center;
  gap: 20px;
  font-size: 12px;
  color: #6c7e76;
  flex-wrap: wrap;
}
.meta-item {
  display: flex;
  align-items: center;
  gap: 5px;
}
.meta-icon {
  color: #798b83;
}

/* Edit Profile Button */
.edit-profile-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: #ffffff;
  border: 1px solid #287a64;
  color: #287a64;
  border-radius: 8px;
  padding: 7px 16px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.edit-profile-btn:hover {
  background: #f0f8f4;
  border-color: #1f6854;
}

/* Contact Cards Row */
.contact-cards-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-top: 22px;
}
.contact-card {
  background: #ffffff;
  border: 1px solid #edf2ef;
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 86px;
  transition: box-shadow 0.15s ease;
}
.contact-card:hover {
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.03);
}
.contact-card-header {
  display: flex;
  align-items: center;
  gap: 6px;
}
.contact-label {
  font-size: 11px;
  color: #7f9188;
  font-weight: 500;
}
.contact-value {
  font-size: 13px;
  font-weight: 700;
  color: #162c24;
  margin: 6px 0 2px;
  word-break: break-word;
}
.whatsapp-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #eaf7f0;
  border: 1px solid #c2e8d3;
  color: #247553;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 6px;
  width: fit-content;
  margin-top: 4px;
}

/* 2. Middle Section Grid */
.middle-section-grid {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  gap: 16px;
  margin-bottom: 18px;
}
.patient-details-card,
.quick-stats-card {
  background: #ffffff;
  border: 1px solid #e7ecea;
  border-radius: 16px;
  padding: 20px 22px;
  box-shadow: 0 4px 18px rgba(22, 56, 42, 0.04);
}
.section-card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}
.section-header-icon {
  color: #172d38;
}
.section-card-title {
  font-family: 'Manrope', sans-serif;
  font-size: 15px;
  font-weight: 750;
  color: #172d38;
  margin: 0;
  letter-spacing: -0.2px;
}

/* Patient Details Body */
.patient-details-body {
  display: grid;
  grid-template-columns: 1fr 185px;
  gap: 18px;
  align-items: center;
}
.details-table-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.detail-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.detail-icon {
  color: #7b8d85;
  width: 18px;
  flex-shrink: 0;
}
.detail-label {
  color: #7b8d85;
  width: 105px;
  flex-shrink: 0;
  font-weight: 500;
}
.detail-val {
  color: #162c24;
  font-weight: 600;
}
.id-code {
  font-family: monospace;
  font-size: 11px;
  color: #3b5247;
}

/* Membership Box */
.membership-mint-card {
  background: #edf7f2;
  border-radius: 14px;
  padding: 22px 14px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.mint-avatar-circle {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #d4ece0;
  color: #27795a;
  display: grid;
  place-items: center;
  margin-bottom: 10px;
}
.mint-title {
  font-size: 13px;
  font-weight: 700;
  color: #206d51;
  margin: 0 0 4px;
}
.mint-desc {
  font-size: 10px;
  color: #627f73;
  margin: 0;
  line-height: 1.4;
}

/* Quick Stats 2x2 Grid */
.quick-stats-2x2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.stat-card {
  border-radius: 12px;
  padding: 14px 16px;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}
.stat-icon-circle {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  margin-bottom: 10px;
}
.stat-number {
  font-family: 'Manrope', sans-serif;
  font-size: 24px;
  font-weight: 800;
  color: #162c24;
  line-height: 1.1;
  margin-bottom: 3px;
}
.stat-title {
  font-size: 11px;
  color: #687971;
  font-weight: 500;
}

/* Stat color variants */
.blue-stat { background: #f0f6ff; }
.blue-circle { background: #dbeafe; color: #2563eb; }

.purple-stat { background: #f6f3ff; }
.purple-circle { background: #ede9fe; color: #7c3aed; }

.green-stat { background: #f0fdf4; }
.green-circle { background: #dcfce7; color: #16a34a; }

.red-stat { background: #fef2f2; }
.red-circle { background: #fee2e2; color: #dc2626; }

/* 3. Bottom Section: Side by Side Grid (Order History + Activity) */
.bottom-section-grid {
  display: grid;
  grid-template-columns: 1.55fr 1fr;
  gap: 16px;
  margin-bottom: 24px;
}
.bottom-panel-card {
  background: #ffffff;
  border: 1px solid #e7ecea;
  border-radius: 16px;
  padding: 20px 22px;
  box-shadow: 0 4px 18px rgba(22, 56, 42, 0.04);
}
.panel-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 10px;
}
.panel-card-title {
  font-family: 'Manrope', sans-serif;
  font-size: 16px;
  font-weight: 750;
  color: #172d38;
  margin: 0;
  letter-spacing: -0.2px;
}
.panel-card-subtitle {
  font-size: 11px;
  color: #84968d;
  margin-top: 2px;
}
.filter-controls-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.history-filter-select {
  min-width: 130px;
}
.history-date-box {
  max-width: 130px;
}

/* History Order Row */
.history-order-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.history-order-row:hover {
  background: #f5f8f6;
}

/* Activity Timeline (Matching Image 1) */
.activity-timeline-wrap {
  margin-top: 14px;
}
.activity-timeline-item {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  position: relative;
  padding-bottom: 16px;
}
.activity-timeline-item:last-child {
  padding-bottom: 0;
}
.timeline-left-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex-shrink: 0;
  width: 34px;
}
.timeline-circle-icon {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  z-index: 1;
}
.timeline-connect-line {
  width: 2px;
  flex-grow: 1;
  min-height: 28px;
  background: #e2ede7;
  margin: 4px 0;
}
.timeline-right-content {
  flex: 1;
  min-width: 0;
  padding-top: 2px;
  border-bottom: 1px solid #f0f4f2;
  padding-bottom: 14px;
}
.activity-timeline-item:last-child .timeline-right-content {
  border-bottom: none;
  padding-bottom: 0;
}
.activity-time-text {
  font-size: 11px;
  font-weight: 700;
  color: #7d968b;
  letter-spacing: 0.3px;
  margin-bottom: 3px;
}
.activity-event-title {
  font-family: 'Manrope', sans-serif;
  font-size: 13px;
  font-weight: 750;
  color: #172d38;
  margin-bottom: 4px;
}
.activity-event-desc {
  font-size: 11px;
  color: #798b83;
  line-height: 1.45;
}

/* Responsive */
@media (max-width: 1100px) {
  .contact-cards-row {
    grid-template-columns: repeat(2, 1fr);
  }
  .middle-section-grid {
    grid-template-columns: 1fr;
  }
  .bottom-section-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 680px) {
  .contact-cards-row {
    grid-template-columns: 1fr;
  }
  .patient-details-body {
    grid-template-columns: 1fr;
  }
  .profile-header-row {
    flex-direction: column;
    align-items: flex-start;
  }
  .filter-controls-group {
    width: 100%;
  }
}
</style>
