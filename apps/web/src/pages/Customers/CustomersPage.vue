<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../../services/api';

const router = useRouter();

const loading = ref(false);
const apiError = ref('');
const customers = ref<any[]>([]);
const search = ref('');
const sortBy = ref<'name' | 'id' | 'createdAt'>('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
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

function formatPhone(p: string | null | undefined) {
  if (!p) return '—';
  const clean = p.replace(/[ ()-]/g, '');
  if (clean.startsWith('+91') && clean.length === 13) {
    return `+91 ${clean.slice(3, 8)} ${clean.slice(8)}`;
  }
  return p;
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

  // Client-side text filter reinforcement for name, id, phone, email
  if (search.value.trim()) {
    const q = search.value.toLowerCase().trim();
    list = list.filter((c) => {
      const name = (c.name || '').toLowerCase();
      const phone = (c.phone || '').toLowerCase();
      const id = (c.id || '').toLowerCase();
      const email = (c.users?.[0]?.email || '').toLowerCase();
      return name.includes(q) || phone.includes(q) || id.includes(q) || email.includes(q);
    });
  }

  // Sorting
  list.sort((a, b) => {
    let comp = 0;
    if (sortBy.value === 'name') {
      comp = (a.name || '').localeCompare(b.name || '');
    } else if (sortBy.value === 'id') {
      comp = (a.id || '').localeCompare(b.id || '');
    } else if (sortBy.value === 'createdAt') {
      comp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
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
  <div class="customers-page-container">
    <!-- Clean Page Header -->
    <div class="page-header-row">
      <div class="title-meta-block">
        <div class="eyebrow">WORKSPACE</div>
        <div class="title-with-badge">
          <h1 class="main-heading">Customers</h1>
          <span class="customer-count-pill">
            {{ filteredCustomers.length }} {{ filteredCustomers.length === 1 ? 'customer' : 'customers' }}
          </span>
        </div>
        <p class="subtitle-text">Manage customer directory, contact details, and account access.</p>
      </div>
    </div>

    <!-- Error Banner -->
    <div v-if="apiError" class="error-banner">
      <q-icon name="error_outline" size="18px" />
      <span>{{ apiError }}</span>
      <q-btn flat dense no-caps label="Retry" @click="load" class="q-ml-auto" />
    </div>

    <q-inner-loading :showing="loading" label="Loading customer records…" />

    <!-- Unified Search & Sort Toolbar -->
    <div class="customers-toolbar-card">
      <div class="toolbar-search-side">
        <q-input
          v-model="search"
          dense
          outlined
          placeholder="Search by name, ID, phone, email…"
          debounce="250"
          class="custom-search-input"
          bg-color="white"
        >
          <template #prepend>
            <q-icon name="search" size="18px" color="grey-6" />
          </template>
          <template v-if="search" #append>
            <q-icon name="clear" size="16px" class="cursor-pointer" @click="search = ''" />
          </template>
        </q-input>
      </div>

      <div class="toolbar-controls-side">
        <!-- Sort Select -->
        <q-select
          v-model="sortBy"
          dense
          outlined
          emit-value
          map-options
          :options="[
            { label: 'Customer Name', value: 'name' },
            { label: 'Customer ID', value: 'id' },
            { label: 'Recently Added', value: 'createdAt' }
          ]"
          label="Sort By"
          class="toolbar-select sort-select"
          bg-color="white"
        />

        <!-- Sort Direction Toggle Button -->
        <button
          class="sort-toggle-button"
          :title="sortOrder === 'asc' ? 'Switch to Descending' : 'Switch to Ascending'"
          @click="sortOrder = sortOrder === 'asc' ? 'desc' : 'asc'"
        >
          <q-icon :name="sortOrder === 'asc' ? 'arrow_upward' : 'arrow_downward'" size="15px" />
          <span class="sort-direction-label">{{ sortOrder === 'asc' ? 'Asc' : 'Desc' }}</span>
        </button>
      </div>
    </div>

    <!-- Clean Customers Table: Name, ID, Phone No, Email & Action Only -->
    <div class="customers-table-card">
      <div class="table-scroll-container">
        <table class="aligned-customers-table">
          <thead>
            <tr>
              <th class="col-customer">NAME</th>
              <th class="col-id">ID</th>
              <th class="col-phone">PHONE NO</th>
              <th class="col-email">EMAIL</th>
              <th class="col-action">ACTION</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="c in paginatedCustomers"
              :key="c.id"
              class="customer-row-item"
              @click="openCustomerProfile(c.id)"
            >
              <!-- 1. Customer Avatar + Name -->
              <td class="col-customer">
                <div class="customer-avatar-cell">
                  <div class="customer-avatar-circle">
                    {{ initials(c.name) }}
                  </div>
                  <div class="customer-name-text">
                    {{ c.name || 'Customer' }}
                  </div>
                </div>
              </td>

              <!-- 2. Customer ID -->
              <td class="col-id">
                <code class="customer-id-pill" :title="c.id">{{ c.id }}</code>
              </td>

              <!-- 3. Phone / WhatsApp -->
              <td class="col-phone">
                <div class="phone-cell-content">
                  <span class="whatsapp-bubble-icon" title="WhatsApp connected">
                    <q-icon name="chat" size="13px" />
                  </span>
                  <span class="phone-number-text">{{ formatPhone(c.phone) }}</span>
                </div>
              </td>

              <!-- 4. Email -->
              <td class="col-email">
                <span class="email-text" :title="c.users?.[0]?.email || '—'">
                  {{ c.users?.[0]?.email || '—' }}
                </span>
              </td>

              <!-- 5. View Profile Action -->
              <td class="col-action">
                <button class="view-profile-action-btn" @click.stop="openCustomerProfile(c.id)">
                  <span>View Profile</span>
                  <span class="btn-arrow">→</span>
                </button>
              </td>
            </tr>

            <!-- Empty State -->
            <tr v-if="!paginatedCustomers.length && !loading">
              <td colspan="5" class="empty-state-cell">
                <q-icon name="person_search" size="36px" color="grey-5" class="q-mb-xs" /><br />
                <div class="empty-title">No customers match your criteria</div>
                <div class="empty-hint">Try adjusting your search terms</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Pagination -->
    <div v-if="totalPages > 1" class="pagination-footer-row">
      <div class="pagination-info text-caption text-grey-7">
        Showing {{ (pageNum - 1) * pageSize + 1 }} to {{ Math.min(pageNum * pageSize, filteredCustomers.length) }} of {{ filteredCustomers.length }} customers
      </div>
      <q-pagination
        v-model="pageNum"
        :max="totalPages"
        max-pages="6"
        direction-links
        color="primary"
        class="custom-pagination"
      />
    </div>
  </div>
</template>

<style scoped>
.customers-page-container {
  max-width: 1450px;
  margin: 0 auto;
}

/* Page Header */
.page-header-row {
  margin-bottom: 20px;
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
  color: #8b9c94;
}
.title-with-badge {
  display: flex;
  align-items: center;
  gap: 12px;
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
.customer-count-pill {
  background: #edf7f2;
  color: #217357;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 20px;
  border: 1px solid #d4ede1;
}
.subtitle-text {
  font-size: 12px;
  color: #798b83;
  margin: 2px 0 0;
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
  font-size: 12px;
  margin-bottom: 16px;
}

/* Toolbar Card */
.customers-toolbar-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.toolbar-search-side {
  flex: 1;
  min-width: 280px;
  max-width: 400px;
}
.custom-search-input :deep(.q-field__control) {
  height: 40px;
  border-radius: 8px;
  border-color: #dbe4df;
}
.custom-search-input :deep(.q-field__native) {
  font-size: 13px;
  color: #172d38;
}

.toolbar-controls-side {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.toolbar-select :deep(.q-field__control) {
  height: 40px;
  border-radius: 8px;
  border-color: #dbe4df;
}
.toolbar-select :deep(.q-field__native),
.toolbar-select :deep(.q-field__label) {
  font-size: 12px;
  font-weight: 500;
}
.sort-select {
  width: 175px;
}

/* Sort Toggle Button */
.sort-toggle-button {
  height: 40px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #ffffff;
  border: 1px solid #dbe4df;
  border-radius: 8px;
  padding: 0 14px;
  color: #4b6056;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.sort-toggle-button:hover {
  background: #f4f8f6;
  border-color: #27795b;
  color: #27795b;
}
.sort-direction-label {
  font-weight: 600;
}

/* Customers Table Card */
.customers-table-card {
  background: #ffffff;
  border: 1px solid #e7ecea;
  border-radius: 14px;
  box-shadow: 0 4px 18px rgba(22, 56, 42, 0.04);
  overflow: hidden;
}
.table-scroll-container {
  overflow-x: auto;
  width: 100%;
}
.aligned-customers-table {
  width: 100%;
  border-collapse: collapse;
  white-space: nowrap;
  table-layout: auto;
}

/* Headers */
.aligned-customers-table th {
  background: #f9fbf9;
  color: #7b8e85;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.7px;
  text-transform: uppercase;
  padding: 14px 20px;
  border-bottom: 1px solid #e7ecea;
  text-align: left;
  vertical-align: middle;
}
.aligned-customers-table th.col-customer {
  width: 28%;
}
.aligned-customers-table th.col-id {
  width: 20%;
}
.aligned-customers-table th.col-phone {
  width: 22%;
}
.aligned-customers-table th.col-email {
  width: 20%;
}
.aligned-customers-table th.col-action {
  text-align: right;
  padding-right: 24px;
  width: 10%;
  min-width: 120px;
}

/* Row & Cells */
.customer-row-item {
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.customer-row-item:hover {
  background-color: #f6faf7;
}
.aligned-customers-table td {
  padding: 15px 20px;
  border-bottom: 1px solid #f0f4f2;
  vertical-align: middle;
  font-size: 13px;
}
.aligned-customers-table tr:last-child td {
  border-bottom: none;
}
.aligned-customers-table td.col-action {
  text-align: right;
  padding-right: 24px;
}

/* Column 1: Customer Avatar + Name */
.customer-avatar-cell {
  display: flex;
  align-items: center;
  gap: 12px;
}
.customer-avatar-circle {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #2b7a64;
  color: #ffffff;
  display: grid;
  place-items: center;
  font-family: 'Manrope', sans-serif;
  font-size: 13px;
  font-weight: 750;
  flex-shrink: 0;
  box-shadow: 0 2px 6px rgba(43, 122, 100, 0.2);
}
.customer-name-text {
  font-family: 'Manrope', sans-serif;
  font-size: 14px;
  font-weight: 700;
  color: #162c24;
}

/* Column 2: ID */
.customer-id-pill {
  font-family: monospace;
  font-size: 12px;
  background: #f1f5f3;
  color: #315849;
  padding: 4px 9px;
  border-radius: 6px;
  border: 1px solid #e0eae5;
  display: inline-block;
}

/* Column 3: Phone */
.phone-cell-content {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.whatsapp-bubble-icon {
  background: #eaf6ef;
  color: #10a37f;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: grid;
  place-items: center;
}
.phone-number-text {
  color: #162c24;
  font-weight: 600;
  font-size: 13px;
  letter-spacing: 0.2px;
}

/* Column 4: Email */
.email-text {
  color: #4b6056;
  font-size: 13px;
  font-weight: 500;
}

/* Column 5: View Profile Action Button */
.view-profile-action-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  border: 1px solid transparent;
  color: #287a64;
  font-family: 'DM Sans', sans-serif;
  font-size: 12px;
  font-weight: 700;
  padding: 6px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.view-profile-action-btn:hover {
  background: #edf7f2;
  border-color: #c9e8da;
}
.btn-arrow {
  font-size: 14px;
  transition: transform 0.15s ease;
}
.view-profile-action-btn:hover .btn-arrow {
  transform: translateX(3px);
}

/* Empty State */
.empty-state-cell {
  text-align: center;
  padding: 44px 20px;
  color: #8a9b93;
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

/* Pagination Footer */
.pagination-footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 16px;
  padding: 0 4px;
}

@media (max-width: 900px) {
  .customers-toolbar-card {
    flex-direction: column;
    align-items: stretch;
  }
  .toolbar-search-side {
    max-width: 100%;
  }
  .toolbar-controls-side {
    width: 100%;
  }
  .sort-select {
    flex: 1;
  }
  .pagination-footer-row {
    flex-direction: column;
    gap: 10px;
    align-items: center;
  }
}
</style>
