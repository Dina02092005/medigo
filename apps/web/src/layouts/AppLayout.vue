<script setup lang="ts">
import { computed, onMounted, ref, provide } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSession } from '../stores/session';
import medigoLogo from '../assets/medigo-logo.png';
import { useQuasar } from 'quasar';
import { api } from '../services/api';
import { homePathFor } from '../routeAccess';
import OrderDetailsDialog from '../components/OrderDetailsDialog.vue';
import CreateOrderDialog from '../components/CreateOrderDialog.vue';

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const session = useSession();

const mobileNav = ref(false);
const pendingCount = ref(0);
const selectedOrder = ref<any | null>(null);
const orderDetailsOpen = ref(false);
const newOrderOpen = ref(false);
const ordersRefreshKey = ref(0);

const nav = [
  { title: 'Dashboard', page: 'dashboard', path: '/dashboard', icon: 'space_dashboard', roles: ['ADMIN'] },
  { title: 'Orders', page: 'orders', path: '/orders', icon: 'receipt_long', roles: ['ADMIN', 'PHARMACY', 'DELIVERY', 'CUSTOMER'] },
  { title: 'Pharmacies', page: 'pharmacies', path: '/pharmacies', icon: 'local_pharmacy', roles: ['ADMIN'] },
  { title: 'Delivery', page: 'delivery', path: '/delivery', icon: 'moped', roles: ['ADMIN', 'DELIVERY'] },
  { title: 'Customers', page: 'customers', path: '/customers', icon: 'groups', roles: ['ADMIN'] },
  { title: 'Masters', page: 'masters', path: '/masters', icon: 'dataset', roles: ['ADMIN'] },
  { title: 'Applications', page: 'registrations', path: '/registrations', icon: 'how_to_reg', roles: ['ADMIN'] }
];

const visibleNav = computed(() => nav.filter((x) => !!session.user?.role && x.roles.includes(session.user.role)));
const homePath = computed(() => homePathFor(session.user?.role));

const activeNavPage = computed(() => {
  const path = route.path;
  if (path.startsWith('/orders')) return 'orders';
  if (path.startsWith('/pharmacies')) return 'pharmacies';
  if (path.startsWith('/delivery')) return 'delivery';
  if (path.startsWith('/customers')) return 'customers';
  if (path.startsWith('/registrations')) return 'registrations';
  if (path.startsWith('/masters')) return 'masters';
  return 'dashboard';
});

const isCustomerProfile = computed(() => route.name === 'customer-profile' || route.path.startsWith('/customers/'));
const customerBreadcrumbName = ref('');

function setCustomerBreadcrumbName(name: string) {
  customerBreadcrumbName.value = name;
}

const heading = computed(() => {
  if (isCustomerProfile.value) return customerBreadcrumbName.value || 'Customer Profile';
  if (route.path === '/masters/medicines') return 'Medicine Catalog';
  if (route.path === '/masters/pharmacies') return 'Pharmacy Master';
  if (route.path === '/masters/delivery-partners') return 'Delivery Partner Master';
  const headings: Record<string, string> = {
    dashboard: 'Dashboard',
    orders: 'Orders',
    pharmacies: 'Pharmacies',
    delivery: 'Delivery',
    customers: 'Customers',
    registrations: 'Registration Applications',
    masters: 'Masters'
  };
  return headings[activeNavPage.value] || 'MediGo';
});

function initials(s: string | null | undefined) {
  return (s || 'Customer')
    .split(' ')
    .map((x) => x[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

async function loadBadgeCount() {
  try {
    if (session.user?.role === 'ADMIN') {
      const metrics = await api('/admin/metrics');
      if (typeof metrics.awaiting === 'number') {
        pendingCount.value = metrics.awaiting;
      }
    } else {
      const res = await api('/orders?limit=1');
      pendingCount.value = res.total || 0;
    }
  } catch {}
}

function openOrder(order: any) {
  selectedOrder.value = order;
  orderDetailsOpen.value = true;
}

function openNewOrder() {
  newOrderOpen.value = true;
}

function onOrderCreated() {
  ordersRefreshKey.value += 1;
  void loadBadgeCount();
}

// Provide to child pages
provide('openOrder', openOrder);
provide('openNewOrder', openNewOrder);
provide('setCustomerBreadcrumbName', setCustomerBreadcrumbName);
provide('ordersRefreshKey', ordersRefreshKey);

onMounted(() => {
  loadBadgeCount();
});
</script>

<template>
  <div class="app-shell" :class="{ 'dashboard-shell': activeNavPage === 'dashboard' }">
    <aside class="sidebar" :class="{ open: mobileNav }">
      <a class="brand" href="#" @click.prevent="router.push(homePath)">
        <img class="brand-mark" :src="medigoLogo" alt="" aria-hidden="true" />
        <span>Medi<span>Go</span><small>CARE, DELIVERED</small></span>
      </a>
      <div class="workspace-label">WORKSPACE</div>
      <q-list class="nav-list">
        <q-item
          v-for="item in visibleNav"
          :key="item.page"
          clickable
          :active="activeNavPage === item.page"
          active-class="nav-active"
          @click="router.push(item.path); mobileNav = false;"
        >
          <q-item-section avatar>
            <q-icon :name="item.icon" />
          </q-item-section>
          <q-item-section>{{ item.title }}</q-item-section>
          <q-item-section v-if="item.page === 'orders'" side>
            <q-badge color="white" text-color="primary">{{ pendingCount }}</q-badge>
          </q-item-section>
        </q-item>
      </q-list>

      <div class="side-bottom">
        <div class="support-card">
          <q-icon name="support_agent" size="18px" color="primary" />
          <b>Need a hand?</b>
          <p>Our operations team is here to help.</p>
          <q-btn flat dense no-caps color="primary" label="Contact support ↗" @click="$q.notify('Support is not connected in this demo')" />
        </div>
        <q-separator class="q-my-md" />
        <div class="profile-row">
          <q-avatar color="orange-1" text-color="brown-8" size="34px">
            {{ initials(session.user?.email || 'AS') }}
          </q-avatar>
          <div>
            <b>{{ session.user?.email }}</b>
            <small>{{ session.user?.role }}</small>
          </div>
          <q-space />
          <q-btn flat round dense icon="logout" aria-label="Sign out" @click="session.logout()" />
        </div>
      </div>
    </aside>

    <main class="main-content">
      <header class="topbar">
        <q-btn flat round dense icon="menu" class="mobile-menu" @click="mobileNav = !mobileNav" />
        <div class="crumb">
          <span style="cursor: pointer;" @click="router.push(homePath)">Workspace</span>
          <span>/</span>
          <template v-if="isCustomerProfile">
            <span style="cursor: pointer;" @click="router.push('/customers')">Customers</span>
            <span>/</span>
            <b>{{ customerBreadcrumbName || 'Profile' }}</b>
          </template>
          <template v-else>
            <b>{{ heading }}</b>
          </template>
        </div>
        <q-space />
        <div class="date-label">
          {{ new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }}
        </div>
        <q-btn flat round dense icon="notifications_none" aria-label="Notifications" @click="$q.notify('No new notifications')" />
        <q-avatar color="orange-1" text-color="brown-8" size="30px">
          {{ initials(session.user?.email || 'AS') }}
        </q-avatar>
      </header>

      <div class="page-body">
        <router-view />
      </div>
    </main>

    <!-- Global Order Details Dialog -->
    <OrderDetailsDialog
      v-model="orderDetailsOpen"
      :order="selectedOrder"
      @order-updated="loadBadgeCount"
    />

    <!-- Global Create Order Dialog -->
    <CreateOrderDialog
      v-model="newOrderOpen"
      @order-created="onOrderCreated"
    />
  </div>
</template>
