<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../../services/api';

const router = useRouter();

const loading = ref(false);
const apiError = ref('');
const customers = ref<any[]>([]);
const search = ref('');
const statusFilter = ref<'all' | 'active' | 'inactive' | 'has_orders'>('all');
const sortBy = ref<'name' | 'createdAt' | 'orders'>('createdAt');
const sortOrder = ref<'asc' | 'desc'>('desc');
const pageNum = ref(1);
const pageSize = 10;
let filterTimer: any = null;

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
    const res = await api('/admin/customers' + (search.value ? '?q=' + encodeURIComponent(search.value) : ''));
    customers.value = Array.isArray(res) ? res : res.data || [];
  } catch (e: any) {
    apiError.value = e instanceof Error ? e.message : 'Unable to load customers';
  } finally {
    loading.value = false;
  }
}

watch(search, () => {
  pageNum.value = 1;
  clearTimeout(filterTimer);
  filterTimer = setTimeout(load, 250);
});

const filteredCustomers = computed(() => {
  let list = [...customers.value];

  // Status Filter
  if (statusFilter.value === 'active') {
    list = list.filter((c) => c.users?.[0]?.active !== false);
  } else if (statusFilter.value === 'inactive') {
    list = list.filter((c) => c.users?.[0]?.active === false);
  } else if (statusFilter.value === 'has_orders') {
    list = list.filter((c) => (c._count?.orders ?? c.orders?.length ?? 0) > 0);
  }

  // Client-side text filter reinforcement for email, phone, ID, name
  if (search.value.trim()) {
    const q = search.value.toLowerCase().trim();
    list = list.filter((c) => {
      const name = (c.name || '').toLowerCase();
      const phone = (c.phone || '').toLowerCase();
      const id = (c.id || '').toLowerCase();
      const email = (c.users?.[0]?.email || '').toLowerCase();
      const location = (c.addresses?.[0]?.area || c.addresses?.[0]?.city || '').toLowerCase();
      return name.includes(q) || phone.includes(q) || id.includes(q) || email.includes(q) || location.includes(q);
    });
  }

  // Sorting
  list.sort((a, b) => {
    let comp = 0;
    if (sortBy.value === 'name') {
      comp = (a.name || '').localeCompare(b.name || '');
    } else if (sortBy.value === 'createdAt') {
      comp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    } else if (sortBy.value === 'orders') {
      const aCount = a._count?.orders ?? a.orders?.length ?? 0;
      const bCount = b._count?.orders ?? b.orders?.length ?? 0;
      comp = aCount - bCount;
    }
    return sortOrder.value === 'asc' ? comp : -comp;
  });

  return list;
});

const totalPages = computed(() => Math.max(1, Math.ceil(filteredCustomers.value.length / pageSize)));

const paginatedCustomers = computed(() => {
  const start = (pageNum.value - 1) * pageSize;
  return filteredCustomers.value.slice(start, start + pageSize);
});

function openCustomerProfile(customerId: string) {
  router.push(`/customers/${customerId}`);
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
        <h1>Customers</h1>
        <p>Verified customer profiles, delivery locations, and order histories.</p>
      </div>
      <div class="text-caption text-grey-7">
        Total customers: <b>{{ filteredCustomers.length }}</b>
      </div>
    </div>

    <div v-if="apiError" class="error-banner">
      <q-icon name="error_outline" /> {{ apiError }}
      <q-btn flat dense no-caps label="Retry" @click="load" />
    </div>

    <q-inner-loading :showing="loading" label="Loading customer records…" />

    <!-- Search, Status Filters, Sorting Toolbar -->
    <div class="toolbar customer-toolbar">
      <q-input
        v-model="search"
        dense
        outlined
        placeholder="Search by name, ID, phone, email, area…"
        debounce="250"
        class="customer-search-input"
      >
        <template #prepend>
          <q-icon name="search" />
        </template>
        <template v-if="search" #append>
          <q-icon name="clear" class="cursor-pointer" @click="search = ''" />
        </template>
      </q-input>

      <q-select
        v-model="statusFilter"
        dense
        outlined
        emit-value
        map-options
        :options="[
          { label: 'All Statuses', value: 'all' },
          { label: 'Active Accounts', value: 'active' },
          { label: 'Inactive Accounts', value: 'inactive' },
          { label: 'With Orders', value: 'has_orders' }
        ]"
        label="Filter Status"
        class="filter-select"
      />

      <q-select
        v-model="sortBy"
        dense
        outlined
        emit-value
        map-options
        :options="[
          { label: 'Sort by Registration', value: 'createdAt' },
          { label: 'Sort by Name', value: 'name' },
          { label: 'Sort by Total Orders', value: 'orders' }
        ]"
        label="Sort By"
        class="filter-select"
      />

      <q-btn
        flat
        round
        dense
        :icon="sortOrder === 'asc' ? 'arrow_upward' : 'arrow_downward'"
        :title="sortOrder === 'asc' ? 'Ascending' : 'Descending'"
        @click="sortOrder = sortOrder === 'asc' ? 'desc' : 'asc'"
      />
    </div>

    <!-- Customer Table Card -->
    <q-card flat bordered class="orders-panel">
      <div class="table-scroll">
        <table class="orders-table">
          <thead>
            <tr>
              <th>CUSTOMER</th>
              <th>CUSTOMER ID</th>
              <th>PHONE / WHATSAPP</th>
              <th>EMAIL</th>
              <th>DELIVERY LOCATION</th>
              <th>REGISTERED</th>
              <th>TOTAL ORDERS</th>
              <th>LAST ORDER</th>
              <th>STATUS</th>
              <th style="text-align: right;">ACTION</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="c in paginatedCustomers"
              :key="c.id"
              class="customer-row"
              @click="openCustomerProfile(c.id)"
            >
              <td>
                <div class="customer-cell">
                  <q-avatar size="32px" color="green-1" text-color="primary">
                    {{ initials(c.name) }}
                  </q-avatar>
                  <div>
                    <b>{{ c.name || 'Customer' }}</b>
                  </div>
                </div>
              </td>
              <td>
                <span class="text-caption text-weight-medium text-grey-8">{{ c.id }}</span>
              </td>
              <td>
                <div class="row items-center no-wrap q-gutter-xs">
                  <q-icon name="chat" size="14px" color="positive" title="WhatsApp connected" />
                  <span>{{ c.phone }}</span>
                </div>
              </td>
              <td>
                <span class="text-caption text-grey-7">{{ c.users?.[0]?.email || '—' }}</span>
              </td>
              <td>
                <div v-if="c.addresses?.length">
                  <b>{{ c.addresses[0].area }}</b>
                  <div class="text-caption text-grey-6">{{ c.addresses[0].city }}</div>
                </div>
                <span v-else class="text-grey-5">—</span>
              </td>
              <td>
                {{ new Date(c.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) }}
              </td>
              <td>
                <q-badge color="grey-2" text-color="dark" class="text-weight-bold">
                  {{ c._count?.orders ?? c.orders?.length ?? 0 }} orders
                </q-badge>
              </td>
              <td>
                <span v-if="c.orders?.length">
                  {{ new Date(c.orders[0].createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }}
                </span>
                <span v-else class="text-grey-5">None</span>
              </td>
              <td>
                <q-badge
                  :color="c.users?.[0]?.active !== false ? 'positive' : 'grey-6'"
                  text-color="white"
                  rounded
                >
                  {{ c.users?.[0]?.active !== false ? 'Active' : 'Inactive' }}
                </q-badge>
              </td>
              <td style="text-align: right;">
                <q-btn
                  flat
                  dense
                  no-caps
                  color="primary"
                  label="View Profile →"
                  @click.stop="openCustomerProfile(c.id)"
                />
              </td>
            </tr>
            <tr v-if="!paginatedCustomers.length && !loading">
              <td colspan="10" class="empty-state">
                <q-icon name="person_search" size="36px" color="grey-5" class="q-mb-sm" /><br />
                No customer records found matching your filters.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </q-card>

    <!-- Pagination -->
    <div v-if="totalPages > 1" class="row justify-end q-mt-md">
      <q-pagination
        v-model="pageNum"
        :max="totalPages"
        max-pages="6"
        direction-links
        color="primary"
      />
    </div>
  </div>
</template>

<style scoped>
.customer-toolbar {
  flex-wrap: wrap;
  align-items: center;
}
.customer-search-input {
  width: min(340px, 100%);
}
.filter-select {
  width: 170px;
}
.customer-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.customer-row:hover {
  background: #f4f8f6;
}
</style>
