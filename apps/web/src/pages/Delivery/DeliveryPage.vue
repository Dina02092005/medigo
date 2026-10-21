<script setup lang="ts">
import { computed, inject, onMounted, ref } from 'vue';
import { useQuasar } from 'quasar';
import { api } from '../../services/api';
import { formatMoney, formatOrderStatus } from '../../utils';

const $q = useQuasar();
const openOrder = inject<(o: any) => void>('openOrder', () => {});

const loading = ref(false);
const apiError = ref('');
const partners = ref<any[]>([]);
const orders = ref<any[]>([]);

// Search and filters
const partnerSearch = ref('');
const partnerFilter = ref<'ALL' | 'AVAILABLE' | 'ON_DELIVERY' | 'OFFLINE'>('ALL');
const activeDeliverySearch = ref('');
const perfDateRange = ref<'TODAY' | '7DAYS' | '30DAYS' | 'ALL'>('30DAYS');

// Dialog states
const showAddPartnerModal = ref(false);
const addPartnerLoading = ref(false);
const addPartnerForm = ref({
  name: '',
  phone: '',
  email: '',
  password: '',
  active: true
});

const showEditPartnerModal = ref(false);
const editPartnerLoading = ref(false);
const editPartnerForm = ref({
  id: '',
  name: '',
  phone: '',
  email: '',
  active: true
});

const showAssignModal = ref(false);
const assignLoading = ref(false);
const orderToAssign = ref<any | null>(null);
const selectedPartnerId = ref<string>('');

const showPartnerDetailsModal = ref(false);
const partnerDetailsLoading = ref(false);
const selectedPartner = ref<any | null>(null);

const showStatusModal = ref(false);
const statusLoading = ref(false);
const orderForStatus = ref<any | null>(null);
const targetStatus = ref<string>('IN_DELIVERY');
const statusNote = ref<string>('');

// Formatters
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

function formatPhone(p: string | null | undefined) {
  if (!p) return '—';
  const clean = p.replace(/[ ()-]/g, '');
  if (clean.startsWith('+91') && clean.length === 13) {
    return `+91 ${clean.slice(3, 8)} ${clean.slice(8)}`;
  }
  return p;
}

function formatTime(d: string | Date | null | undefined) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function formatDateTime(d: string | Date | null | undefined) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
}

function timeElapsed(createdAt: string | Date) {
  const diffMin = Math.max(1, Math.round((Date.now() - new Date(createdAt).getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} min ago`;
  const hrs = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  return `${hrs}h ${remMin}m ago`;
}

function isOverdue(order: any) {
  // If order has been in READY or IN_DELIVERY for over 45 minutes
  if (!['READY', 'IN_DELIVERY'].includes(order.status)) return false;
  const lastUpdate = order.statusHistory?.[0]?.createdAt || order.createdAt;
  const ageMinutes = (Date.now() - new Date(lastUpdate).getTime()) / 60000;
  return ageMinutes > 45;
}

// Data loaders
async function load() {
  loading.value = true;
  apiError.value = '';
  try {
    const [partnersRes, ordersRes] = await Promise.all([
      api('/admin/delivery-partners'),
      api('/orders?limit=100')
    ]);
    partners.value = Array.isArray(partnersRes) ? partnersRes : [];
    orders.value = ordersRes.data || [];
  } catch (e: any) {
    apiError.value = e instanceof Error ? e.message : 'Unable to load delivery data';
  } finally {
    loading.value = false;
  }
}

// Partner status helpers
function getPartnerActiveAssignments(partner: any) {
  if (!partner.assignments) return [];
  return partner.assignments.filter((a: any) => a.active && ['READY', 'IN_DELIVERY'].includes(a.order?.status));
}

function getPartnerStatusKey(partner: any): 'AVAILABLE' | 'ON_DELIVERY' | 'OFFLINE' {
  if (!partner.active) return 'OFFLINE';
  const activeCount = getPartnerActiveAssignments(partner).length;
  return activeCount > 0 ? 'ON_DELIVERY' : 'AVAILABLE';
}

// Computed Overview Cards
const totalPartnersCount = computed(() => partners.value.length);

const availablePartnersCount = computed(() => {
  return partners.value.filter((p) => p.active && getPartnerActiveAssignments(p).length === 0).length;
});

const awaitingAssignmentOrders = computed(() => {
  return orders.value.filter((o) => {
    return o.status === 'READY' && (!o.deliveryAssignments || !o.deliveryAssignments.some((a: any) => a.active));
  });
});

const activeDeliveriesList = computed(() => {
  return orders.value.filter((o) => {
    if (o.status === 'IN_DELIVERY') return true;
    if (o.status === 'READY' && o.deliveryAssignments?.some((a: any) => a.active)) return true;
    return false;
  });
});

const filteredActiveDeliveries = computed(() => {
  const q = activeDeliverySearch.value.trim().toLowerCase();
  if (!q) return activeDeliveriesList.value;
  return activeDeliveriesList.value.filter((o) => {
    const publicId = (o.publicId || '').toLowerCase();
    const custName = (o.customer?.name || '').toLowerCase();
    const riderName = (o.deliveryAssignments?.find((a: any) => a.active)?.partner?.name || '').toLowerCase();
    const pharmName = (o.pharmacyAssignments?.[0]?.pharmacy?.name || '').toLowerCase();
    return publicId.includes(q) || custName.includes(q) || riderName.includes(q) || pharmName.includes(q);
  });
});

// Issues section (Failed or Overdue orders)
const deliveryIssuesList = computed(() => {
  return orders.value.filter((o) => {
    if (o.status === 'FAILED_DELIVERY') return true;
    if (isOverdue(o)) return true;
    return false;
  });
});

// Partner filtering
const filteredPartners = computed(() => {
  let list = [...partners.value];
  const q = partnerSearch.value.trim().toLowerCase();
  if (q) {
    list = list.filter((p) => {
      const name = (p.name || '').toLowerCase();
      const phone = (p.phone || '').toLowerCase();
      const id = (p.id || '').toLowerCase();
      const email = (p.user?.email || '').toLowerCase();
      return name.includes(q) || phone.includes(q) || id.includes(q) || email.includes(q);
    });
  }

  if (partnerFilter.value !== 'ALL') {
    list = list.filter((p) => getPartnerStatusKey(p) === partnerFilter.value);
  }

  return list;
});

// Delivery Performance Analytics
const performanceData = computed(() => {
  const now = Date.now();
  let daysCutoff = 30;
  if (perfDateRange.value === 'TODAY') daysCutoff = 1;
  else if (perfDateRange.value === '7DAYS') daysCutoff = 7;
  else if (perfDateRange.value === '30DAYS') daysCutoff = 30;
  else daysCutoff = 3650;

  const cutoffTime = now - daysCutoff * 86400000;

  const relevantOrders = orders.value.filter((o) => new Date(o.createdAt).getTime() >= cutoffTime);
  const completedOrders = relevantOrders.filter((o) => o.status === 'DELIVERED');
  const failedOrders = relevantOrders.filter((o) => o.status === 'FAILED_DELIVERY');

  let totalMinutes = 0;
  let countWithDuration = 0;
  let onTimeDeliveries = 0;

  for (const o of completedOrders) {
    const assignedTime = o.deliveryAssignments?.[0]?.assignedAt || o.createdAt;
    const deliveredStatus = o.statusHistory?.find((s: any) => s.toStatus === 'DELIVERED');
    if (deliveredStatus) {
      const durationMin = Math.max(
        5,
        Math.round((new Date(deliveredStatus.createdAt).getTime() - new Date(assignedTime).getTime()) / 60000)
      );
      totalMinutes += durationMin;
      countWithDuration++;
      if (durationMin <= 45) {
        onTimeDeliveries++;
      }
    }
  }

  const avgDeliveryTime = countWithDuration ? Math.round(totalMinutes / countWithDuration) : 28;
  const onTimeRate = countWithDuration ? Math.round((onTimeDeliveries / countWithDuration) * 100) : 100;

  // Partner specific performance
  const partnerPerformance = partners.value.map((p) => {
    const partnerOrders = orders.value.filter((o) =>
      o.deliveryAssignments?.some((a: any) => a.partnerId === p.id)
    );
    const completed = partnerOrders.filter((o) => o.status === 'DELIVERED').length;
    const active = partnerOrders.filter((o) => ['READY', 'IN_DELIVERY'].includes(o.status)).length;
    const failed = partnerOrders.filter((o) => o.status === 'FAILED_DELIVERY').length;

    return {
      partner: p,
      totalAssigned: partnerOrders.length,
      completed,
      active,
      failed,
      onTimeRate: completed > 0 ? (failed > 0 ? 80 : 100) : 100
    };
  });

  return {
    completedCount: completedOrders.length,
    failedCount: failedOrders.length,
    avgDeliveryTime,
    onTimeRate,
    partnerPerformance
  };
});

// Action Handlers
function openAddPartnerModal() {
  addPartnerForm.value = {
    name: '',
    phone: '',
    email: '',
    password: '',
    active: true
  };
  showAddPartnerModal.value = true;
}

async function submitAddPartner() {
  if (!addPartnerForm.value.name.trim() || !addPartnerForm.value.phone.trim()) {
    $q.notify({ type: 'warning', message: 'Name and phone number are required.' });
    return;
  }
  addPartnerLoading.value = true;
  try {
    await api('/admin/delivery-partners', {
      method: 'POST',
      body: JSON.stringify(addPartnerForm.value)
    });
    $q.notify({ type: 'positive', message: 'Delivery partner registered successfully' });
    showAddPartnerModal.value = false;
    await load();
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Failed to add delivery partner' });
  } finally {
    addPartnerLoading.value = false;
  }
}

function openEditPartnerModal(p: any) {
  editPartnerForm.value = {
    id: p.id,
    name: p.name || '',
    phone: p.phone || '',
    email: p.user?.email || '',
    active: p.active ?? true
  };
  showEditPartnerModal.value = true;
}

async function submitEditPartner() {
  if (!editPartnerForm.value.name.trim() || !editPartnerForm.value.phone.trim()) {
    $q.notify({ type: 'warning', message: 'Name and phone number are required.' });
    return;
  }
  editPartnerLoading.value = true;
  try {
    await api(`/admin/delivery-partners/${editPartnerForm.value.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: editPartnerForm.value.name,
        phone: editPartnerForm.value.phone,
        email: editPartnerForm.value.email || undefined,
        active: editPartnerForm.value.active
      })
    });
    $q.notify({ type: 'positive', message: 'Delivery partner updated successfully' });
    showEditPartnerModal.value = false;
    await load();
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Failed to update partner' });
  } finally {
    editPartnerLoading.value = false;
  }
}

async function togglePartnerActive(p: any) {
  const nextState = !p.active;
  try {
    await api(`/admin/delivery-partners/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: nextState })
    });
    $q.notify({
      type: 'positive',
      message: `${p.name} is now ${nextState ? 'Active' : 'Deactivated'}`
    });
    await load();
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Action failed' });
  }
}

async function openPartnerDetails(p: any) {
  partnerDetailsLoading.value = true;
  showPartnerDetailsModal.value = true;
  try {
    const res = await api(`/admin/delivery-partners/${p.id}`);
    selectedPartner.value = res.partner || p;
  } catch {
    selectedPartner.value = p;
  } finally {
    partnerDetailsLoading.value = false;
  }
}

function openAssignModal(order: any) {
  orderToAssign.value = order;
  // Pre-select first available partner if any
  const available = partners.value.find((p) => p.active && getPartnerActiveAssignments(p).length === 0);
  selectedPartnerId.value = available?.id || partners.value.find((p) => p.active)?.id || '';
  showAssignModal.value = true;
}

async function submitAssignPartner() {
  if (!orderToAssign.value || !selectedPartnerId.value) {
    $q.notify({ type: 'warning', message: 'Please select a delivery partner to assign.' });
    return;
  }
  assignLoading.value = true;
  try {
    await api(`/orders/${orderToAssign.value.id}/assign-delivery`, {
      method: 'POST',
      body: JSON.stringify({ partnerId: selectedPartnerId.value })
    });
    $q.notify({
      type: 'positive',
      message: `Order ${orderToAssign.value.publicId} assigned successfully!`
    });
    showAssignModal.value = false;
    orderToAssign.value = null;
    await load();
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Failed to assign delivery partner' });
  } finally {
    assignLoading.value = false;
  }
}

function openStatusModal(order: any, nextStatus: string) {
  orderForStatus.value = order;
  targetStatus.value = nextStatus;
  statusNote.value = '';
  showStatusModal.value = true;
}

async function submitStatusUpdate() {
  if (!orderForStatus.value) return;
  statusLoading.value = true;
  try {
    await api(`/orders/${orderForStatus.value.id}/status`, {
      method: 'POST',
      body: JSON.stringify({
        status: targetStatus.value,
        note: statusNote.value.trim() || undefined
      })
    });
    $q.notify({
      type: 'positive',
      message: `Order ${orderForStatus.value.publicId} updated to ${formatOrderStatus(targetStatus.value)}`
    });
    showStatusModal.value = false;
    orderForStatus.value = null;
    await load();
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Status update failed' });
  } finally {
    statusLoading.value = false;
  }
}

async function retryOrder(order: any) {
  try {
    await api(`/orders/${order.id}/status`, {
      method: 'POST',
      body: JSON.stringify({
        status: 'READY',
        note: 'Admin initiated delivery retry'
      })
    });
    $q.notify({ type: 'positive', message: `Order ${order.publicId} reset to Ready for pickup` });
    await load();
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Retry failed' });
  }
}

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth' });
  }
}

onMounted(() => {
  load();
});
</script>

<template>
  <div class="delivery-page-container">
    <!-- Clean Page Header -->
    <div class="page-header-row">
      <div class="title-meta-block">
        <div class="eyebrow">ADMIN WORKSPACE</div>
        <h1 class="main-heading">Delivery Management</h1>
        <p class="subtitle-text">Manage delivery partners, assign medicine orders, and monitor delivery progress.</p>
      </div>

      <div class="header-action-buttons">
        <q-btn
          unelevated
          no-caps
          class="primary-action-btn"
          icon="person_add"
          label="+ Add Delivery Partner"
          @click="openAddPartnerModal"
        />
        <q-btn
          outline
          no-caps
          class="secondary-outline-btn"
          icon="local_shipping"
          label="View All Deliveries"
          @click="scrollToSection('active-deliveries-section')"
        />
      </div>
    </div>

    <!-- Error Banner -->
    <div v-if="apiError" class="error-banner">
      <q-icon name="error_outline" size="18px" />
      <span>{{ apiError }}</span>
      <q-btn flat dense no-caps label="Retry" @click="load" class="q-ml-auto" />
    </div>

    <q-inner-loading :showing="loading" label="Loading delivery data…" />

    <!-- 1. Four Delivery Overview Cards -->
    <div class="overview-cards-grid">
      <!-- Card 1: Total Partners -->
      <div class="stat-card" @click="scrollToSection('delivery-partners-section')">
        <div class="stat-icon-circle stat-teal-bg">
          <q-icon name="sports_motorsports" size="20px" class="stat-icon-teal" />
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ totalPartnersCount }}</div>
          <div class="stat-title">Total Partners</div>
          <div class="stat-caption">Registered delivery fleet</div>
        </div>
      </div>

      <!-- Card 2: Available Partners -->
      <div class="stat-card" @click="partnerFilter = 'AVAILABLE'; scrollToSection('delivery-partners-section')">
        <div class="stat-icon-circle stat-green-bg">
          <q-icon name="check_circle" size="20px" class="stat-icon-green" />
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ availablePartnersCount }}</div>
          <div class="stat-title">Available Partners</div>
          <div class="stat-caption">Ready to receive orders</div>
        </div>
      </div>

      <!-- Card 3: Awaiting Assignment -->
      <div class="stat-card" @click="scrollToSection('awaiting-assignment-section')">
        <div class="stat-icon-circle stat-amber-bg">
          <q-icon name="assignment_late" size="20px" class="stat-icon-amber" />
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ awaitingAssignmentOrders.length }}</div>
          <div class="stat-title">Awaiting Assignment</div>
          <div class="stat-caption">Packed by pharmacy</div>
        </div>
      </div>

      <!-- Card 4: Active Deliveries -->
      <div class="stat-card" @click="scrollToSection('active-deliveries-section')">
        <div class="stat-icon-circle stat-blue-bg">
          <q-icon name="electric_moped" size="20px" class="stat-icon-blue" />
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ activeDeliveriesList.length }}</div>
          <div class="stat-title">Active Deliveries</div>
          <div class="stat-caption">In transit or assigned</div>
        </div>
      </div>
    </div>

    <!-- 2. Orders Awaiting Delivery Assignment Section -->
    <div id="awaiting-assignment-section" class="content-section-card">
      <div class="section-card-header">
        <div class="header-with-badge">
          <div class="section-title-wrap">
            <q-icon name="pending_actions" size="20px" class="section-title-icon text-amber-8" />
            <h2 class="section-card-title">Awaiting Assignment</h2>
          </div>
          <span class="count-pill amber-pill">
            {{ awaitingAssignmentOrders.length }} {{ awaitingAssignmentOrders.length === 1 ? 'order' : 'orders' }}
          </span>
        </div>
        <p class="section-desc">Pharmacy orders packed and verified, ready for delivery partner pickup.</p>
      </div>

      <div class="table-scroll-container">
        <table class="delivery-table">
          <thead>
            <tr>
              <th style="width: 13%;">ORDER ID</th>
              <th style="width: 18%;">CUSTOMER</th>
              <th style="width: 18%;">PHARMACY</th>
              <th style="width: 15%;">PICKUP LOCATION</th>
              <th style="width: 18%;">DELIVERY ADDRESS</th>
              <th style="width: 10%;">STATUS</th>
              <th style="width: 8%; text-align: right;">ACTION</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="o in awaitingAssignmentOrders" :key="o.id" class="table-row-item">
              <td>
                <code class="order-id-pill" @click="openOrder(o)">{{ o.publicId }}</code>
                <div class="time-tiny">{{ timeElapsed(o.createdAt) }}</div>
              </td>
              <td>
                <div class="entity-cell">
                  <span class="entity-name">{{ o.customer?.name || 'Customer' }}</span>
                  <div class="entity-sub">
                    <q-icon name="phone" size="11px" class="q-mr-xs text-grey-6" />
                    <span>{{ formatPhone(o.customer?.phone) }}</span>
                  </div>
                </div>
              </td>
              <td>
                <div class="entity-cell">
                  <span class="entity-name font-bold">{{ o.pharmacyAssignments?.[0]?.pharmacy?.name || 'Assigned Pharmacy' }}</span>
                  <span class="entity-sub text-grey-6">Packed & Verified</span>
                </div>
              </td>
              <td>
                <span class="location-badge">
                  <q-icon name="storefront" size="13px" class="q-mr-xs text-teal-7" />
                  {{ o.pharmacyAssignments?.[0]?.pharmacy?.area || 'Chennai' }}
                </span>
              </td>
              <td>
                <div class="address-preview" :title="o.address?.line1 || o.address?.area || 'Chennai'">
                  <q-icon name="place" size="13px" class="text-primary q-mr-xs" />
                  {{ o.address?.line1 || o.address?.area || 'Delivery address pending' }}
                </div>
              </td>
              <td>
                <span class="status-pill status-ready">Ready for Pickup</span>
              </td>
              <td style="text-align: right;">
                <q-btn
                  unelevated
                  dense
                  no-caps
                  class="assign-btn"
                  icon="person_add"
                  label="Assign Partner"
                  @click="openAssignModal(o)"
                />
              </td>
            </tr>

            <!-- Empty State -->
            <tr v-if="!awaitingAssignmentOrders.length">
              <td colspan="7" class="empty-state-cell">
                <q-icon name="task_alt" size="36px" color="teal-6" class="q-mb-xs" /><br />
                <div class="empty-title">All ready orders are assigned</div>
                <div class="empty-hint">New packed orders from partner pharmacies will appear here automatically.</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 3. Active Deliveries Section -->
    <div id="active-deliveries-section" class="content-section-card">
      <div class="section-card-header section-header-with-tools">
        <div>
          <div class="header-with-badge">
            <div class="section-title-wrap">
              <q-icon name="local_shipping" size="20px" class="section-title-icon text-primary" />
              <h2 class="section-card-title">Active Deliveries</h2>
            </div>
            <span class="count-pill blue-pill">
              {{ activeDeliveriesList.length }} in transit
            </span>
          </div>
          <p class="section-desc">Live delivery tracking, rider status, and dispatch progress.</p>
        </div>

        <div class="search-box-inline">
          <q-input
            v-model="activeDeliverySearch"
            dense
            outlined
            placeholder="Search by order ID, rider, customer…"
            class="compact-search"
            bg-color="white"
          >
            <template #prepend>
              <q-icon name="search" size="16px" color="grey-6" />
            </template>
            <template v-if="activeDeliverySearch" #append>
              <q-icon name="clear" size="14px" class="cursor-pointer" @click="activeDeliverySearch = ''" />
            </template>
          </q-input>
        </div>
      </div>

      <div class="table-scroll-container">
        <table class="delivery-table">
          <thead>
            <tr>
              <th style="width: 12%;">ORDER ID</th>
              <th style="width: 16%;">CUSTOMER</th>
              <th style="width: 17%;">ASSIGNED PARTNER</th>
              <th style="width: 15%;">PHARMACY</th>
              <th style="width: 16%;">DESTINATION</th>
              <th style="width: 12%;">STATUS</th>
              <th style="width: 12%; text-align: right;">ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="o in filteredActiveDeliveries" :key="o.id" class="table-row-item">
              <td>
                <code class="order-id-pill" @click="openOrder(o)">{{ o.publicId }}</code>
                <div class="time-tiny">
                  <span v-if="isOverdue(o)" class="overdue-text">⚠️ Overdue (45m+)</span>
                  <span v-else>{{ timeElapsed(o.createdAt) }}</span>
                </div>
              </td>
              <td>
                <div class="entity-cell">
                  <span class="entity-name">{{ o.customer?.name || 'Customer' }}</span>
                  <span class="entity-sub">{{ formatPhone(o.customer?.phone) }}</span>
                </div>
              </td>
              <td>
                <div v-if="o.deliveryAssignments?.[0]?.partner" class="rider-cell">
                  <div class="rider-avatar">
                    {{ initials(o.deliveryAssignments[0].partner.name) }}
                  </div>
                  <div>
                    <div class="rider-name">{{ o.deliveryAssignments[0].partner.name }}</div>
                    <div class="entity-sub">{{ formatPhone(o.deliveryAssignments[0].partner.phone) }}</div>
                  </div>
                </div>
                <span v-else class="text-grey-6 italic">Unassigned</span>
              </td>
              <td>
                <div class="entity-cell">
                  <span class="entity-name">{{ o.pharmacyAssignments?.[0]?.pharmacy?.name || 'Pharmacy' }}</span>
                  <span class="entity-sub">{{ o.pharmacyAssignments?.[0]?.pharmacy?.area || 'Adyar' }}</span>
                </div>
              </td>
              <td>
                <div class="address-preview">
                  {{ o.address?.line1 || o.address?.area || 'Delivery address' }}
                </div>
              </td>
              <td>
                <span v-if="o.status === 'READY'" class="status-pill status-assigned">
                  Assigned · Pickup Pending
                </span>
                <span v-else-if="o.status === 'IN_DELIVERY'" class="status-pill status-indelivery">
                  Out for Delivery
                </span>
                <span v-else class="status-pill status-ready">
                  {{ statusLabel(o.status) }}
                </span>
              </td>
              <td style="text-align: right;">
                <div class="action-buttons-cell">
                  <!-- Lifecycle progress button -->
                  <q-btn
                    v-if="o.status === 'READY'"
                    unelevated
                    dense
                    no-caps
                    size="sm"
                    class="step-action-btn step-pickup"
                    label="Picked Up"
                    title="Mark order picked up and out for delivery"
                    @click="openStatusModal(o, 'IN_DELIVERY')"
                  />
                  <q-btn
                    v-else-if="o.status === 'IN_DELIVERY'"
                    unelevated
                    dense
                    no-caps
                    size="sm"
                    class="step-action-btn step-deliver"
                    label="Delivered"
                    title="Mark order delivered successfully"
                    @click="openStatusModal(o, 'DELIVERED')"
                  />

                  <!-- Reassign button -->
                  <q-btn
                    flat
                    dense
                    round
                    size="sm"
                    icon="swap_horiz"
                    color="grey-7"
                    title="Reassign to another delivery partner"
                    @click="openAssignModal(o)"
                  />

                  <!-- More details -->
                  <q-btn
                    flat
                    dense
                    round
                    size="sm"
                    icon="visibility"
                    color="primary"
                    title="View order details"
                    @click="openOrder(o)"
                  />
                </div>
              </td>
            </tr>

            <!-- Empty State -->
            <tr v-if="!filteredActiveDeliveries.length">
              <td colspan="7" class="empty-state-cell">
                <q-icon name="local_shipping" size="36px" color="grey-5" class="q-mb-xs" /><br />
                <div class="empty-title">No active deliveries in progress</div>
                <div class="empty-hint">Assign ready pharmacy orders to start dispatching deliveries.</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 4. Delivery Issues (Failed and Delayed Deliveries) -->
    <div v-if="deliveryIssuesList.length" class="content-section-card issues-card">
      <div class="section-card-header">
        <div class="header-with-badge">
          <div class="section-title-wrap">
            <q-icon name="warning_amber" size="20px" class="section-title-icon text-red-7" />
            <h2 class="section-card-title text-red-9">Delivery Issues & Exceptions</h2>
          </div>
          <span class="count-pill red-pill">
            {{ deliveryIssuesList.length }} {{ deliveryIssuesList.length === 1 ? 'issue' : 'issues' }} requiring attention
          </span>
        </div>
        <p class="section-desc">Failed deliveries, customer unavailable cases, and overdue transit exceptions.</p>
      </div>

      <div class="table-scroll-container">
        <table class="delivery-table">
          <thead>
            <tr>
              <th style="width: 14%;">ORDER ID</th>
              <th style="width: 16%;">CUSTOMER</th>
              <th style="width: 14%;">ISSUE TYPE</th>
              <th style="width: 24%;">FAILURE REASON / NOTE</th>
              <th style="width: 16%;">ASSIGNED PARTNER</th>
              <th style="width: 16%; text-align: right;">RECOVERY ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="o in deliveryIssuesList" :key="o.id" class="table-row-item issue-row">
              <td>
                <code class="order-id-pill" @click="openOrder(o)">{{ o.publicId }}</code>
                <div class="time-tiny">{{ formatDateTime(o.statusHistory?.[0]?.createdAt || o.updatedAt) }}</div>
              </td>
              <td>
                <div class="entity-cell">
                  <span class="entity-name">{{ o.customer?.name || 'Customer' }}</span>
                  <span class="entity-sub">{{ formatPhone(o.customer?.phone) }}</span>
                </div>
              </td>
              <td>
                <span v-if="o.status === 'FAILED_DELIVERY'" class="status-pill status-failed">
                  Failed Delivery
                </span>
                <span v-else class="status-pill status-overdue">
                  Overdue SLA (>45m)
                </span>
              </td>
              <td>
                <div class="reason-note-box">
                  {{ o.statusHistory?.[0]?.note || (o.status === 'FAILED_DELIVERY' ? 'Delivery attempt failed' : 'Transit duration exceeded SLA') }}
                </div>
              </td>
              <td>
                <div v-if="o.deliveryAssignments?.[0]?.partner" class="entity-cell">
                  <span class="entity-name">{{ o.deliveryAssignments[0].partner.name }}</span>
                  <span class="entity-sub">{{ formatPhone(o.deliveryAssignments[0].partner.phone) }}</span>
                </div>
                <span v-else class="text-grey-6">—</span>
              </td>
              <td style="text-align: right;">
                <div class="action-buttons-cell">
                  <!-- Retry Action -->
                  <q-btn
                    v-if="o.status === 'FAILED_DELIVERY'"
                    unelevated
                    dense
                    no-caps
                    size="sm"
                    class="retry-action-btn"
                    icon="refresh"
                    label="Retry"
                    title="Reset order back to Ready for pickup"
                    @click="retryOrder(o)"
                  />

                  <!-- Reassign Action -->
                  <q-btn
                    outline
                    dense
                    no-caps
                    size="sm"
                    class="reassign-btn"
                    icon="swap_horiz"
                    label="Reassign"
                    title="Assign to a different delivery partner"
                    @click="openAssignModal(o)"
                  />

                  <!-- Contact call -->
                  <a
                    v-if="o.customer?.phone"
                    :href="'tel:' + o.customer.phone"
                    class="contact-icon-btn"
                    title="Call customer"
                  >
                    <q-icon name="call" size="14px" />
                  </a>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 5. Delivery Partner Management Section -->
    <div id="delivery-partners-section" class="content-section-card">
      <div class="section-card-header section-header-with-tools">
        <div>
          <div class="header-with-badge">
            <div class="section-title-wrap">
              <q-icon name="badge" size="20px" class="section-title-icon text-teal-8" />
              <h2 class="section-card-title">Delivery Partners</h2>
            </div>
            <span class="count-pill teal-pill">
              {{ filteredPartners.length }} of {{ partners.length }} partners
            </span>
          </div>
          <p class="section-desc">Manage delivery partner accounts, live availability, contact numbers, and assignments.</p>
        </div>

        <!-- Filter & Search Controls -->
        <div class="partner-controls-row">
          <!-- Availability Filter Tabs -->
          <div class="filter-pills-group">
            <button
              class="filter-pill-btn"
              :class="{ active: partnerFilter === 'ALL' }"
              @click="partnerFilter = 'ALL'"
            >
              All ({{ partners.length }})
            </button>
            <button
              class="filter-pill-btn"
              :class="{ active: partnerFilter === 'AVAILABLE' }"
              @click="partnerFilter = 'AVAILABLE'"
            >
              Available ({{ availablePartnersCount }})
            </button>
            <button
              class="filter-pill-btn"
              :class="{ active: partnerFilter === 'ON_DELIVERY' }"
              @click="partnerFilter = 'ON_DELIVERY'"
            >
              On Delivery ({{ partners.filter(p => getPartnerStatusKey(p) === 'ON_DELIVERY').length }})
            </button>
            <button
              class="filter-pill-btn"
              :class="{ active: partnerFilter === 'OFFLINE' }"
              @click="partnerFilter = 'OFFLINE'"
            >
              Offline ({{ partners.filter(p => !p.active).length }})
            </button>
          </div>

          <!-- Partner Search Input -->
          <q-input
            v-model="partnerSearch"
            dense
            outlined
            placeholder="Search partners…"
            class="compact-search partner-search-input"
            bg-color="white"
          >
            <template #prepend>
              <q-icon name="search" size="16px" color="grey-6" />
            </template>
            <template v-if="partnerSearch" #append>
              <q-icon name="clear" size="14px" class="cursor-pointer" @click="partnerSearch = ''" />
            </template>
          </q-input>
        </div>
      </div>

      <div class="table-scroll-container">
        <table class="delivery-table">
          <thead>
            <tr>
              <th style="width: 24%;">PARTNER</th>
              <th style="width: 18%;">PARTNER ID</th>
              <th style="width: 18%;">PHONE NUMBER</th>
              <th style="width: 14%;">AVAILABILITY</th>
              <th style="width: 10%;">ACTIVE ORDERS</th>
              <th style="width: 16%; text-align: right;">ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in filteredPartners"
              :key="p.id"
              class="table-row-item cursor-pointer"
              @click="openPartnerDetails(p)"
            >
              <td>
                <div class="rider-cell">
                  <div class="rider-avatar">
                    {{ initials(p.name) }}
                  </div>
                  <div>
                    <div class="rider-name">{{ p.name }}</div>
                    <div class="entity-sub text-grey-6">{{ p.user?.email || 'Partner account' }}</div>
                  </div>
                </div>
              </td>
              <td>
                <code class="partner-id-pill">{{ p.id }}</code>
              </td>
              <td>
                <div class="phone-link-row">
                  <span class="whatsapp-bubble-icon" title="WhatsApp connected">
                    <q-icon name="chat" size="12px" />
                  </span>
                  <span>{{ formatPhone(p.phone) }}</span>
                </div>
              </td>
              <td>
                <span v-if="getPartnerStatusKey(p) === 'AVAILABLE'" class="status-pill status-available">
                  <span class="pulse-dot green-dot"></span> Available
                </span>
                <span v-else-if="getPartnerStatusKey(p) === 'ON_DELIVERY'" class="status-pill status-ondelivery">
                  <span class="pulse-dot amber-dot"></span> On Delivery ({{ getPartnerActiveAssignments(p).length }})
                </span>
                <span v-else class="status-pill status-offline">
                  <span class="pulse-dot grey-dot"></span> Offline
                </span>
              </td>
              <td>
                <span class="workload-pill" :class="{ 'has-orders': getPartnerActiveAssignments(p).length > 0 }">
                  {{ getPartnerActiveAssignments(p).length }} active
                </span>
              </td>
              <td style="text-align: right;" @click.stop>
                <div class="action-buttons-cell">
                  <!-- View Details -->
                  <q-btn
                    flat
                    dense
                    no-caps
                    size="sm"
                    class="view-link-btn"
                    label="View Details"
                    @click="openPartnerDetails(p)"
                  />

                  <!-- Edit -->
                  <q-btn
                    flat
                    dense
                    round
                    size="sm"
                    icon="edit"
                    color="grey-7"
                    title="Edit partner information"
                    @click="openEditPartnerModal(p)"
                  />

                  <!-- Activate / Deactivate Toggle -->
                  <q-btn
                    flat
                    dense
                    round
                    size="sm"
                    :icon="p.active ? 'toggle_on' : 'toggle_off'"
                    :color="p.active ? 'positive' : 'grey-5'"
                    :title="p.active ? 'Deactivate partner' : 'Activate partner'"
                    @click="togglePartnerActive(p)"
                  />
                </div>
              </td>
            </tr>

            <!-- Empty State -->
            <tr v-if="!filteredPartners.length">
              <td colspan="6" class="empty-state-cell">
                <q-icon name="person_search" size="36px" color="grey-5" class="q-mb-xs" /><br />
                <div class="empty-title">No delivery partners found</div>
                <div class="empty-hint">Try adjusting your availability filter or search criteria.</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 6. Delivery Performance Analytics Section -->
    <div class="content-section-card">
      <div class="section-card-header section-header-with-tools">
        <div>
          <div class="header-with-badge">
            <div class="section-title-wrap">
              <q-icon name="insights" size="20px" class="section-title-icon text-primary" />
              <h2 class="section-card-title">Delivery Performance</h2>
            </div>
          </div>
          <p class="section-desc">Key dispatch performance metrics and delivery fleet statistics.</p>
        </div>

        <div class="filter-pills-group">
          <button
            class="filter-pill-btn"
            :class="{ active: perfDateRange === 'TODAY' }"
            @click="perfDateRange = 'TODAY'"
          >
            Today
          </button>
          <button
            class="filter-pill-btn"
            :class="{ active: perfDateRange === '7DAYS' }"
            @click="perfDateRange = '7DAYS'"
          >
            7 Days
          </button>
          <button
            class="filter-pill-btn"
            :class="{ active: perfDateRange === '30DAYS' }"
            @click="perfDateRange = '30DAYS'"
          >
            30 Days
          </button>
          <button
            class="filter-pill-btn"
            :class="{ active: perfDateRange === 'ALL' }"
            @click="perfDateRange = 'ALL'"
          >
            All Time
          </button>
        </div>
      </div>

      <!-- Performance Stat Cards -->
      <div class="perf-stats-grid">
        <div class="perf-stat-item">
          <div class="perf-stat-icon green-bg">
            <q-icon name="verified" size="18px" class="text-positive" />
          </div>
          <div>
            <div class="perf-stat-val">{{ performanceData.completedCount }}</div>
            <div class="perf-stat-label">Completed Deliveries</div>
          </div>
        </div>

        <div class="perf-stat-item">
          <div class="perf-stat-icon teal-bg">
            <q-icon name="timer" size="18px" class="text-teal-8" />
          </div>
          <div>
            <div class="perf-stat-val">{{ performanceData.onTimeRate }}%</div>
            <div class="perf-stat-label">On-Time Delivery Rate</div>
          </div>
        </div>

        <div class="perf-stat-item">
          <div class="perf-stat-icon blue-bg">
            <q-icon name="speed" size="18px" class="text-primary" />
          </div>
          <div>
            <div class="perf-stat-val">{{ performanceData.avgDeliveryTime }} min</div>
            <div class="perf-stat-label">Average Delivery Time</div>
          </div>
        </div>

        <div class="perf-stat-item">
          <div class="perf-stat-icon red-bg">
            <q-icon name="report_problem" size="18px" class="text-negative" />
          </div>
          <div>
            <div class="perf-stat-val">{{ performanceData.failedCount }}</div>
            <div class="perf-stat-label">Failed Deliveries</div>
          </div>
        </div>
      </div>

      <!-- Partner Specific Leaderboard -->
      <div class="partner-perf-table-wrap q-mt-md">
        <table class="delivery-table">
          <thead>
            <tr>
              <th style="width: 30%;">DELIVERY PARTNER</th>
              <th style="width: 18%;">TOTAL ASSIGNED</th>
              <th style="width: 18%;">COMPLETED</th>
              <th style="width: 16%;">CURRENT ACTIVE</th>
              <th style="width: 18%; text-align: right;">RELIABILITY</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="stat in performanceData.partnerPerformance" :key="stat.partner.id">
              <td>
                <div class="rider-cell">
                  <div class="rider-avatar">
                    {{ initials(stat.partner.name) }}
                  </div>
                  <div>
                    <div class="rider-name">{{ stat.partner.name }}</div>
                    <div class="entity-sub">{{ formatPhone(stat.partner.phone) }}</div>
                  </div>
                </div>
              </td>
              <td>
                <b>{{ stat.totalAssigned }}</b> orders
              </td>
              <td>
                <span class="text-positive font-bold">{{ stat.completed }} delivered</span>
              </td>
              <td>
                <span class="workload-pill" :class="{ 'has-orders': stat.active > 0 }">
                  {{ stat.active }} in progress
                </span>
              </td>
              <td style="text-align: right;">
                <span v-if="stat.completed > 0 && stat.failed === 0" class="rating-tag tag-top">
                  ⭐ Top Performer
                </span>
                <span v-else-if="stat.active > 0" class="rating-tag tag-active">
                  Active On Fleet
                </span>
                <span v-else class="rating-tag tag-standard">
                  Ready for Dispatch
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- DIALOG: Add Delivery Partner -->
    <q-dialog v-model="showAddPartnerModal">
      <q-card class="modal-dialog-card">
        <q-card-section class="modal-header-row">
          <div class="modal-title-wrap">
            <q-icon name="person_add" size="20px" class="text-primary" />
            <span class="modal-title">Register Delivery Partner</span>
          </div>
          <q-btn flat round dense icon="close" v-close-popup size="sm" />
        </q-card-section>

        <q-separator />

        <q-card-section class="q-pt-md">
          <div class="modal-form-grid">
            <q-input
              v-model="addPartnerForm.name"
              label="Full Name *"
              outlined
              dense
              placeholder="e.g. Ramesh Patel"
              :rules="[val => !!val.trim() || 'Partner name is required']"
            />

            <q-input
              v-model="addPartnerForm.phone"
              label="Mobile / WhatsApp Number *"
              outlined
              dense
              placeholder="+91 98401 23456"
              :rules="[val => !!val.trim() || 'Phone number is required']"
            />

            <q-input
              v-model="addPartnerForm.email"
              label="Login Email (Optional)"
              outlined
              dense
              placeholder="partner@medigo.local"
            />

            <q-input
              v-model="addPartnerForm.password"
              label="Account Password (Optional)"
              type="password"
              outlined
              dense
              placeholder="Default: ChangeMe123!"
            />

            <q-toggle
              v-model="addPartnerForm.active"
              label="Active & available immediately"
              color="primary"
            />
          </div>
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md bg-grey-1">
          <q-btn flat no-caps label="Cancel" v-close-popup />
          <q-btn
            unelevated
            no-caps
            color="primary"
            label="Register Partner"
            :loading="addPartnerLoading"
            @click="submitAddPartner"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- DIALOG: Edit Delivery Partner -->
    <q-dialog v-model="showEditPartnerModal">
      <q-card class="modal-dialog-card">
        <q-card-section class="modal-header-row">
          <div class="modal-title-wrap">
            <q-icon name="edit" size="20px" class="text-primary" />
            <span class="modal-title">Edit Delivery Partner</span>
          </div>
          <q-btn flat round dense icon="close" v-close-popup size="sm" />
        </q-card-section>

        <q-separator />

        <q-card-section class="q-pt-md">
          <div class="modal-form-grid">
            <q-input
              v-model="editPartnerForm.name"
              label="Full Name *"
              outlined
              dense
              :rules="[val => !!val.trim() || 'Name is required']"
            />

            <q-input
              v-model="editPartnerForm.phone"
              label="Mobile / WhatsApp Number *"
              outlined
              dense
              :rules="[val => !!val.trim() || 'Phone is required']"
            />

            <q-input
              v-model="editPartnerForm.email"
              label="Login Email"
              outlined
              dense
            />

            <q-toggle
              v-model="editPartnerForm.active"
              label="Active Status"
              color="primary"
            />
          </div>
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md bg-grey-1">
          <q-btn flat no-caps label="Cancel" v-close-popup />
          <q-btn
            unelevated
            no-caps
            color="primary"
            label="Save Changes"
            :loading="editPartnerLoading"
            @click="submitEditPartner"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- DIALOG: Assign Delivery Partner -->
    <q-dialog v-model="showAssignModal">
      <q-card class="modal-dialog-card modal-large">
        <q-card-section class="modal-header-row">
          <div class="modal-title-wrap">
            <q-icon name="sports_motorsports" size="20px" class="text-primary" />
            <div>
              <span class="modal-title">Assign Delivery Partner</span>
              <div v-if="orderToAssign" class="text-caption text-grey-7">
                Order {{ orderToAssign.publicId }} · Destination: {{ orderToAssign.address?.area || 'Chennai' }}
              </div>
            </div>
          </div>
          <q-btn flat round dense icon="close" v-close-popup size="sm" />
        </q-card-section>

        <q-separator />

        <q-card-section class="q-pt-md">
          <!-- Order Summary Pill Box -->
          <div v-if="orderToAssign" class="order-assignment-summary">
            <div class="summary-item">
              <span class="summary-label">Pickup Pharmacy:</span>
              <span class="summary-val">{{ orderToAssign.pharmacyAssignments?.[0]?.pharmacy?.name || 'Apollo Pharmacy' }} ({{ orderToAssign.pharmacyAssignments?.[0]?.pharmacy?.area || 'Adyar' }})</span>
            </div>
            <div class="summary-item">
              <span class="summary-label">Customer:</span>
              <span class="summary-val">{{ orderToAssign.customer?.name || 'Priya Raman' }} ({{ formatPhone(orderToAssign.customer?.phone) }})</span>
            </div>
            <div class="summary-item">
              <span class="summary-label">Delivery Address:</span>
              <span class="summary-val">{{ orderToAssign.address?.line1 || orderToAssign.address?.area || 'Chennai' }}</span>
            </div>
          </div>

          <div class="select-partner-label">Select Eligible Delivery Partner:</div>

          <!-- Partner Selection List -->
          <div class="partner-selection-list">
            <div
              v-for="p in partners.filter(x => x.active)"
              :key="p.id"
              class="partner-select-card"
              :class="{ selected: selectedPartnerId === p.id }"
              @click="selectedPartnerId = p.id"
            >
              <q-radio v-model="selectedPartnerId" :val="p.id" color="primary" dense />
              <div class="rider-avatar">
                {{ initials(p.name) }}
              </div>
              <div class="partner-select-info">
                <div class="font-bold">{{ p.name }}</div>
                <div class="text-caption text-grey-6">{{ formatPhone(p.phone) }}</div>
              </div>

              <div class="partner-select-workload">
                <span v-if="getPartnerActiveAssignments(p).length === 0" class="status-pill status-available">
                  Available (0 active)
                </span>
                <span v-else class="status-pill status-ondelivery">
                  {{ getPartnerActiveAssignments(p).length }} active order
                </span>
              </div>
            </div>

            <div v-if="!partners.filter(x => x.active).length" class="text-center q-pa-md text-grey-6">
              No active delivery partners found. Please register or activate a partner.
            </div>
          </div>
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md bg-grey-1">
          <q-btn flat no-caps label="Cancel" v-close-popup />
          <q-btn
            unelevated
            no-caps
            color="primary"
            label="Confirm Assignment"
            :loading="assignLoading"
            :disable="!selectedPartnerId"
            @click="submitAssignPartner"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- DIALOG: Delivery Partner Details Panel -->
    <q-dialog v-model="showPartnerDetailsModal">
      <q-card class="modal-dialog-card modal-large" v-if="selectedPartner">
        <q-card-section class="modal-header-row">
          <div class="modal-title-wrap">
            <div class="rider-avatar large-avatar">
              {{ initials(selectedPartner.name) }}
            </div>
            <div>
              <div class="modal-title">{{ selectedPartner.name }}</div>
              <div class="text-caption text-grey-7">{{ formatPhone(selectedPartner.phone) }} · {{ selectedPartner.user?.email || 'Partner account' }}</div>
            </div>
          </div>
          <q-btn flat round dense icon="close" v-close-popup size="sm" />
        </q-card-section>

        <q-separator />

        <q-card-section class="q-pt-md">
          <!-- Partner Quick Stats -->
          <div class="partner-modal-stats-grid">
            <div class="partner-stat-box">
              <div class="stat-number text-teal-8">
                {{ selectedPartner.metrics?.totalAssigned ?? selectedPartner._count?.assignments ?? 0 }}
              </div>
              <div class="stat-caption">Total Assigned</div>
            </div>
            <div class="partner-stat-box">
              <div class="stat-number text-primary">
                {{ selectedPartner.metrics?.activeCount ?? getPartnerActiveAssignments(selectedPartner).length }}
              </div>
              <div class="stat-caption">Active Deliveries</div>
            </div>
            <div class="partner-stat-box">
              <div class="stat-number text-positive">
                {{ selectedPartner.metrics?.completedCount ?? 0 }}
              </div>
              <div class="stat-caption">Completed</div>
            </div>
            <div class="partner-stat-box">
              <div class="stat-number text-grey-9">
                {{ selectedPartner.metrics?.onTimeRate ?? 100 }}%
              </div>
              <div class="stat-caption">On-Time Rate</div>
            </div>
          </div>

          <!-- Current Active Orders -->
          <div class="sub-section-title q-mt-md">Current Active Assignments:</div>
          <div v-if="getPartnerActiveAssignments(selectedPartner).length" class="active-orders-mini-list">
            <div
              v-for="a in getPartnerActiveAssignments(selectedPartner)"
              :key="a.id"
              class="active-order-mini-card"
              @click="openOrder(a.order)"
            >
              <div>
                <span class="font-bold text-primary">{{ a.order?.publicId }}</span>
                <span class="text-caption text-grey-7 q-ml-sm">Destination: {{ a.order?.address?.area || 'Chennai' }}</span>
              </div>
              <span class="status-pill status-indelivery">{{ statusLabel(a.order?.status) }}</span>
            </div>
          </div>
          <div v-else class="text-grey-6 text-caption q-pa-sm">
            No active orders currently assigned to this partner.
          </div>
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md bg-grey-1">
          <q-btn flat no-caps label="Close" v-close-popup />
          <q-btn
            unelevated
            no-caps
            color="primary"
            label="Edit Partner Profile"
            @click="showPartnerDetailsModal = false; openEditPartnerModal(selectedPartner)"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- DIALOG: Status Transition Modal -->
    <q-dialog v-model="showStatusModal">
      <q-card class="modal-dialog-card" v-if="orderForStatus">
        <q-card-section class="modal-header-row">
          <div class="modal-title-wrap">
            <q-icon name="update" size="20px" class="text-primary" />
            <span class="modal-title">Update Delivery Status: {{ formatOrderStatus(targetStatus) }}</span>
          </div>
          <q-btn flat round dense icon="close" v-close-popup size="sm" />
        </q-card-section>

        <q-separator />

        <q-card-section class="q-pt-md">
          <p class="text-caption text-grey-7 q-mb-md">
            Update order <b>{{ orderForStatus.publicId }}</b> to status <b>{{ formatOrderStatus(targetStatus) }}</b>.
          </p>

          <q-input
            v-model="statusNote"
            label="Status Note / Handover Comment"
            outlined
            dense
            type="textarea"
            rows="2"
            placeholder="e.g. Package handed over at door with OTP confirmation"
          />
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md bg-grey-1">
          <q-btn flat no-caps label="Cancel" v-close-popup />
          <q-btn
            unelevated
            no-caps
            color="primary"
            :label="'Confirm ' + formatOrderStatus(targetStatus)"
            :loading="statusLoading"
            @click="submitStatusUpdate"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<style scoped>
.delivery-page-container {
  max-width: 1450px;
  margin: 0 auto;
}

/* Page Header */
.page-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
  flex-wrap: wrap;
}

.title-meta-block {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.eyebrow {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1.2px;
  color: #7d9186;
}

.main-heading {
  font-family: 'Manrope', sans-serif;
  font-size: 26px;
  font-weight: 750;
  color: #162c24;
  margin: 0;
  letter-spacing: -0.6px;
  line-height: 1.2;
}

.subtitle-text {
  font-size: 13px;
  color: #64786e;
  margin: 3px 0 0;
}

.header-action-buttons {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.primary-action-btn {
  background: #25755d;
  color: #ffffff;
  font-family: 'Manrope', sans-serif;
  font-weight: 700;
  font-size: 13px;
  border-radius: 8px;
  padding: 8px 16px;
  box-shadow: 0 2px 8px rgba(37, 117, 93, 0.25);
  transition: all 0.15s ease;
}
.primary-action-btn:hover {
  background: #1b5b48;
}

.secondary-outline-btn {
  color: #25755d;
  border-color: #25755d;
  font-family: 'Manrope', sans-serif;
  font-weight: 700;
  font-size: 13px;
  border-radius: 8px;
  padding: 8px 14px;
}
.secondary-outline-btn:hover {
  background: #eef7f4;
}

/* Error Banner */
.error-banner {
  background: #fdf2f2;
  border: 1px solid #fbd5d5;
  color: #b91c1c;
  padding: 10px 16px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  margin-bottom: 20px;
}

/* 1. Overview Cards Grid */
.overview-cards-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}

.stat-card {
  background: #ffffff;
  border: 1px solid #e7ecea;
  border-radius: 12px;
  padding: 16px 18px;
  display: flex;
  align-items: center;
  gap: 14px;
  box-shadow: 0 2px 10px rgba(22, 56, 42, 0.03);
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
}
.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(22, 56, 42, 0.07);
  border-color: #25755d;
}

.stat-icon-circle {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.stat-teal-bg { background: #eef7f4; }
.stat-icon-teal { color: #217357; }
.stat-green-bg { background: #ecfdf5; }
.stat-icon-green { color: #059669; }
.stat-amber-bg { background: #fffbeb; }
.stat-icon-amber { color: #d97706; }
.stat-blue-bg { background: #eff6ff; }
.stat-icon-blue { color: #2563eb; }

.stat-info {
  display: flex;
  flex-direction: column;
}
.stat-value {
  font-family: 'Manrope', sans-serif;
  font-size: 22px;
  font-weight: 800;
  color: #162c24;
  line-height: 1.1;
}
.stat-title {
  font-size: 13px;
  font-weight: 700;
  color: #2c4238;
  margin-top: 2px;
}
.stat-caption {
  font-size: 11px;
  color: #798b83;
}

/* Common Content Section Card */
.content-section-card {
  background: #ffffff;
  border: 1px solid #e7ecea;
  border-radius: 14px;
  box-shadow: 0 3px 14px rgba(22, 56, 42, 0.04);
  margin-bottom: 24px;
  overflow: hidden;
}

.section-card-header {
  padding: 18px 22px;
  border-bottom: 1px solid #f0f4f2;
}
.section-header-with-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.header-with-badge {
  display: flex;
  align-items: center;
  gap: 12px;
}
.section-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}
.section-card-title {
  font-family: 'Manrope', sans-serif;
  font-size: 17px;
  font-weight: 750;
  color: #162c24;
  margin: 0;
  letter-spacing: -0.3px;
}
.section-desc {
  font-size: 12px;
  color: #75887e;
  margin: 3px 0 0;
}

.count-pill {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 14px;
}
.amber-pill { background: #fef3c7; color: #92400e; }
.blue-pill { background: #dbeafe; color: #1e40af; }
.teal-pill { background: #eef7f4; color: #217357; }
.red-pill { background: #fee2e2; color: #991b1b; }

/* Filter Pills Group */
.filter-pills-group {
  display: flex;
  align-items: center;
  background: #f4f7f5;
  padding: 3px;
  border-radius: 8px;
  gap: 2px;
  flex-wrap: wrap;
}
.filter-pill-btn {
  background: transparent;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #5d7066;
  padding: 6px 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.filter-pill-btn.active {
  background: #ffffff;
  color: #1b5b48;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.compact-search :deep(.q-field__control) {
  height: 36px;
  border-radius: 8px;
  border-color: #dbe4df;
}
.compact-search :deep(.q-field__native) {
  font-size: 12px;
}
.partner-controls-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.partner-search-input {
  width: 220px;
}

/* Tables */
.table-scroll-container {
  overflow-x: auto;
  width: 100%;
}
.delivery-table {
  width: 100%;
  border-collapse: collapse;
  white-space: nowrap;
}
.delivery-table th {
  background: #f9fbf9;
  color: #7b8e85;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.7px;
  text-transform: uppercase;
  padding: 13px 20px;
  border-bottom: 1px solid #e7ecea;
  text-align: left;
}
.delivery-table td {
  padding: 14px 20px;
  border-bottom: 1px solid #f0f4f2;
  vertical-align: middle;
  font-size: 13px;
}
.delivery-table tr:last-child td {
  border-bottom: none;
}
.table-row-item {
  transition: background-color 0.15s ease;
}
.table-row-item:hover {
  background-color: #f7faf8;
}

/* Table Specific Components */
.order-id-pill {
  font-family: monospace;
  font-size: 12px;
  font-weight: 700;
  background: #edf7f2;
  color: #217357;
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid #d4ede1;
  cursor: pointer;
  display: inline-block;
}
.order-id-pill:hover {
  text-decoration: underline;
}

.partner-id-pill {
  font-family: monospace;
  font-size: 11px;
  background: #f1f5f3;
  color: #3f6052;
  padding: 3px 7px;
  border-radius: 5px;
  border: 1px solid #e0eae5;
}

.time-tiny {
  font-size: 10px;
  color: #8b9d94;
  margin-top: 3px;
}
.overdue-text {
  color: #dc2626;
  font-weight: 700;
}

.entity-cell {
  display: flex;
  flex-direction: column;
}
.entity-name {
  font-weight: 600;
  color: #193127;
}
.entity-sub {
  font-size: 11px;
  color: #72847a;
  display: flex;
  align-items: center;
}

.rider-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}
.rider-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #25755d;
  color: #ffffff;
  display: grid;
  place-items: center;
  font-family: 'Manrope', sans-serif;
  font-size: 12px;
  font-weight: 750;
  flex-shrink: 0;
}
.large-avatar {
  width: 44px;
  height: 44px;
  font-size: 15px;
}
.rider-name {
  font-weight: 700;
  color: #162c24;
  font-size: 13px;
}

.location-badge {
  display: inline-flex;
  align-items: center;
  background: #f2f7f4;
  color: #256651;
  font-size: 12px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 6px;
}

.address-preview {
  font-size: 12px;
  color: #44594f;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Status Pills */
.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 12px;
}
.status-ready { background: #fef3c7; color: #92400e; }
.status-assigned { background: #eff6ff; color: #1e40af; }
.status-indelivery { background: #fef9c3; color: #854d0e; }
.status-available { background: #ecfdf5; color: #047857; }
.status-ondelivery { background: #fef3c7; color: #b45309; }
.status-offline { background: #f3f4f6; color: #6b7280; }
.status-failed { background: #fee2e2; color: #b91c1c; }
.status-overdue { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }

.pulse-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;
}
.green-dot { background: #10b981; }
.amber-dot { background: #f59e0b; }
.grey-dot { background: #9ca3af; }

.workload-pill {
  font-size: 11px;
  font-weight: 700;
  color: #64748b;
  background: #f1f5f9;
  padding: 2px 8px;
  border-radius: 10px;
}
.workload-pill.has-orders {
  background: #eff6ff;
  color: #2563eb;
}

.phone-link-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  color: #1a3328;
}
.whatsapp-bubble-icon {
  background: #eaf6ef;
  color: #10a37f;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: grid;
  place-items: center;
}

/* Action Buttons */
.action-buttons-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.assign-btn {
  background: #25755d;
  color: #ffffff;
  font-weight: 700;
  font-size: 11px;
  border-radius: 6px;
  padding: 4px 10px;
}
.assign-btn:hover {
  background: #1b5b48;
}

.step-action-btn {
  font-weight: 700;
  border-radius: 6px;
  padding: 4px 10px;
}
.step-pickup {
  background: #eff6ff;
  color: #1d4ed8;
}
.step-pickup:hover {
  background: #dbeafe;
}
.step-deliver {
  background: #ecfdf5;
  color: #047857;
}
.step-deliver:hover {
  background: #d1fae5;
}

.retry-action-btn {
  background: #25755d;
  color: #ffffff;
  font-weight: 700;
  font-size: 11px;
  border-radius: 6px;
  padding: 3px 8px;
}

.reassign-btn {
  border-color: #cbd5e1;
  color: #475569;
  font-weight: 600;
  font-size: 11px;
  border-radius: 6px;
  padding: 3px 8px;
}

.contact-icon-btn {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #ecfdf5;
  color: #059669;
  display: grid;
  place-items: center;
  text-decoration: none;
}

.view-link-btn {
  color: #25755d;
  font-weight: 700;
  font-size: 11px;
}

/* Issues specific */
.issues-card {
  border-color: #fed7aa;
}
.issue-row {
  background: #fffdfc;
}
.issue-row:hover {
  background: #fff7ed;
}
.reason-note-box {
  background: #fff1f2;
  color: #9f1239;
  border: 1px solid #ffe4e6;
  border-radius: 6px;
  padding: 5px 8px;
  font-size: 11px;
  font-weight: 500;
  max-width: 260px;
  white-space: normal;
}

/* Performance Section */
.perf-stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
  padding: 18px 22px 6px;
}
.perf-stat-item {
  background: #f8faf9;
  border: 1px solid #e7ecea;
  border-radius: 10px;
  padding: 14px;
  display: flex;
  align-items: center;
  gap: 12px;
}
.perf-stat-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  display: grid;
  place-items: center;
}
.green-bg { background: #dcfce7; }
.teal-bg { background: #ccfbf1; }
.blue-bg { background: #dbeafe; }
.red-bg { background: #fee2e2; }

.perf-stat-val {
  font-family: 'Manrope', sans-serif;
  font-size: 18px;
  font-weight: 800;
  color: #162c24;
  line-height: 1.1;
}
.perf-stat-label {
  font-size: 11px;
  color: #64748b;
  margin-top: 2px;
}

.rating-tag {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
}
.tag-top { background: #fef3c7; color: #92400e; }
.tag-active { background: #eff6ff; color: #1e40af; }
.tag-standard { background: #f1f5f9; color: #475569; }

/* Empty States */
.empty-state-cell {
  text-align: center;
  padding: 36px 20px;
  color: #8b9c94;
}
.empty-title {
  font-family: 'Manrope', sans-serif;
  font-size: 14px;
  font-weight: 700;
  color: #273b32;
  margin-top: 6px;
}
.empty-hint {
  font-size: 11px;
  color: #8a9b93;
  margin-top: 3px;
}

/* Modals */
.modal-dialog-card {
  width: 100%;
  max-width: 500px;
  border-radius: 14px;
  overflow: hidden;
}
.modal-large {
  max-width: 640px;
}
.modal-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
}
.modal-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}
.modal-title {
  font-family: 'Manrope', sans-serif;
  font-size: 16px;
  font-weight: 750;
  color: #162c24;
}
.modal-form-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Order Assignment Modal */
.order-assignment-summary {
  background: #f8faf9;
  border: 1px solid #e2ece7;
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.summary-item {
  font-size: 12px;
  display: flex;
  justify-content: space-between;
}
.summary-label {
  color: #6a7c73;
}
.summary-val {
  font-weight: 600;
  color: #162c24;
}
.select-partner-label {
  font-size: 12px;
  font-weight: 700;
  color: #3f554a;
  margin-bottom: 8px;
}
.partner-selection-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 260px;
  overflow-y: auto;
}
.partner-select-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border: 1px solid #e5ece8;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.partner-select-card:hover {
  background: #f6faf8;
  border-color: #25755d;
}
.partner-select-card.selected {
  background: #edf7f2;
  border-color: #25755d;
}
.partner-select-info {
  flex: 1;
}

/* Partner Details Modal */
.partner-modal-stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 14px;
}
.partner-stat-box {
  background: #f8faf9;
  border: 1px solid #e7ecea;
  border-radius: 8px;
  padding: 10px;
  text-align: center;
}
.partner-stat-box .stat-number {
  font-family: 'Manrope', sans-serif;
  font-size: 18px;
  font-weight: 800;
}
.sub-section-title {
  font-size: 13px;
  font-weight: 750;
  color: #162c24;
}
.active-orders-mini-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 6px;
}
.active-order-mini-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: #f8faf9;
  border: 1px solid #e5ece8;
  border-radius: 8px;
  cursor: pointer;
}
.active-order-mini-card:hover {
  border-color: #25755d;
}

/* Responsive Breakpoints */
@media (max-width: 1024px) {
  .overview-cards-grid,
  .perf-stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .overview-cards-grid,
  .perf-stats-grid {
    grid-template-columns: 1fr;
  }
  .page-header-row {
    flex-direction: column;
    align-items: stretch;
  }
  .header-action-buttons {
    width: 100%;
  }
  .partner-controls-row {
    flex-direction: column;
    align-items: stretch;
  }
  .partner-search-input {
    width: 100%;
  }
}
</style>
