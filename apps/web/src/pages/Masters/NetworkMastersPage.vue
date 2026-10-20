<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useQuasar } from 'quasar';
import { api } from '../../services/api';

type RecordType = { id: string; name: string; area?: string; licenseRef?: string | null; phone?: string; active: boolean; user?: { email: string } | null };
const route = useRoute();
const $q = useQuasar();
const isPharmacy = computed(() => route.params.type === 'pharmacies');
const title = computed(() => isPharmacy.value ? 'Pharmacies' : 'Delivery Partners');
const endpoint = computed(() => isPharmacy.value ? '/admin/pharmacies' : '/admin/delivery-partners');
const records = ref<RecordType[]>([]);
const search = ref('');
const loading = ref(false);
const error = ref('');
const dialog = ref(false);
const saving = ref(false);
const editingId = ref<string | null>(null);
const form = ref({ name: '', area: '', licenseRef: '', phone: '', email: '', password: '' });
const columns = computed(() => isPharmacy.value ? [
  { name: 'name', label: 'Pharmacy', field: 'name', align: 'left' as const, sortable: true },
  { name: 'area', label: 'Area', field: 'area', align: 'left' as const, sortable: true },
  { name: 'licenseRef', label: 'License reference', field: 'licenseRef', align: 'left' as const },
  { name: 'active', label: 'Status', field: 'active', align: 'left' as const },
  { name: 'actions', label: '', field: 'id', align: 'right' as const }
] : [
  { name: 'name', label: 'Partner', field: 'name', align: 'left' as const, sortable: true },
  { name: 'phone', label: 'Phone', field: 'phone', align: 'left' as const },
  { name: 'email', label: 'Login email', field: (row: RecordType) => row.user?.email || 'Not linked', align: 'left' as const },
  { name: 'active', label: 'Status', field: 'active', align: 'left' as const },
  { name: 'actions', label: '', field: 'id', align: 'right' as const }
]);

async function load() {
  loading.value = true;
  error.value = '';
  try { records.value = await api(`${endpoint.value}${search.value ? `?q=${encodeURIComponent(search.value)}` : ''}`); }
  catch (e) { error.value = e instanceof Error ? e.message : `Unable to load ${title.value.toLowerCase()}`; }
  finally { loading.value = false; }
}

function openCreate() {
  editingId.value = null;
  form.value = { name: '', area: '', licenseRef: '', phone: '', email: '', password: '' };
  dialog.value = true;
}

function openEdit(record: RecordType) {
  editingId.value = record.id;
  form.value = { name: record.name, area: record.area || '', licenseRef: record.licenseRef || '', phone: record.phone || '', email: record.user?.email || '', password: '' };
  dialog.value = true;
}

async function save() {
  saving.value = true;
  const payload = isPharmacy.value
    ? { name: form.value.name, area: form.value.area, licenseRef: form.value.licenseRef }
    : { name: form.value.name, phone: form.value.phone, email: form.value.email || undefined, password: form.value.password || undefined };
  try {
    await api(editingId.value ? `${endpoint.value}/${editingId.value}` : endpoint.value, { method: editingId.value ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
    dialog.value = false;
    $q.notify({ type: 'positive', message: `${title.value.slice(0, -1)} ${editingId.value ? 'updated' : 'added'}` });
    await load();
  } catch (e) { $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Could not save record' }); }
  finally { saving.value = false; }
}

async function toggleActive(record: RecordType) {
  try {
    await api(`${endpoint.value}/${record.id}`, { method: 'PATCH', body: JSON.stringify({ active: !record.active }) });
    $q.notify({ type: 'positive', message: record.active ? 'Record deactivated' : 'Record activated' });
    await load();
  } catch (e) { $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Could not update status' }); }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="page-heading"><div><div class="eyebrow">MASTERS / CARE NETWORK</div><h1>{{ title }}</h1><p>Maintain the {{ title.toLowerCase() }} used by MediGo operations.</p></div><q-btn color="primary" unelevated no-caps icon="add" :label="`Add ${isPharmacy ? 'pharmacy' : 'partner'}`" @click="openCreate"/></div>
    <div class="master-toolbar"><q-input v-model="search" outlined dense clearable placeholder="Search records" debounce="250" @update:model-value="load"><template #prepend><q-icon name="search"/></template></q-input><q-btn flat no-caps icon="arrow_back" label="All masters" to="/masters"/></div>
    <div v-if="error" class="error-banner"><q-icon name="error_outline"/> {{ error }} <q-btn flat dense no-caps label="Retry" @click="load"/></div>
    <q-table flat bordered :rows="records" :columns="columns" row-key="id" :loading="loading" :pagination="{ rowsPerPage: 10 }" :no-data-label="`No ${title.toLowerCase()} found`">
      <template #body-cell-active="props"><q-td :props="props"><q-badge rounded :color="props.row.active ? 'positive' : 'grey'">{{ props.row.active ? 'Active' : 'Inactive' }}</q-badge></q-td></template>
      <template #body-cell-actions="props"><q-td :props="props" class="text-right"><q-btn flat round dense icon="edit" aria-label="Edit record" @click="openEdit(props.row)"/><q-btn flat round dense :color="props.row.active ? 'negative' : 'positive'" :icon="props.row.active ? 'visibility_off' : 'visibility'" :aria-label="props.row.active ? 'Deactivate' : 'Activate'" @click="toggleActive(props.row)"/></q-td></template>
    </q-table>
    <q-dialog v-model="dialog"><q-card class="network-master-dialog">
      <q-card-section><div class="text-h6">{{ editingId ? 'Edit' : 'Add' }} {{ isPharmacy ? 'pharmacy' : 'delivery partner' }}</div><div class="text-caption text-grey-7">This master record is managed separately from day-to-day operations.</div></q-card-section>
      <q-card-section class="q-gutter-md"><q-input v-model="form.name" outlined :label="isPharmacy ? 'Pharmacy name' : 'Partner name'" maxlength="160" autofocus/>
        <template v-if="isPharmacy"><q-input v-model="form.area" outlined label="Area" maxlength="100"/><q-input v-model="form.licenseRef" outlined label="License reference (optional)" maxlength="100"/></template>
        <template v-else><q-input v-model="form.phone" outlined label="Phone"/><q-input v-if="!editingId" v-model="form.email" outlined label="Login email (optional)" type="email"/><q-input v-if="!editingId && form.email" v-model="form.password" outlined label="Initial password (optional)" type="password"/><q-input v-if="editingId && records.find(r => r.id === editingId)?.user" v-model="form.email" outlined label="Login email" type="email"/></template>
      </q-card-section>
      <q-card-actions align="right"><q-btn flat no-caps label="Cancel" v-close-popup/><q-btn color="primary" unelevated no-caps label="Save" :loading="saving" :disable="!form.name.trim() || (isPharmacy ? !form.area.trim() : !form.phone.trim())" @click="save"/></q-card-actions>
    </q-card></q-dialog>
  </div>
</template>

<style scoped>.network-master-dialog{width:min(500px,calc(100vw - 32px));border-radius:16px}</style>
