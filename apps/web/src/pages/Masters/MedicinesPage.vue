<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useQuasar } from 'quasar';
import { api } from '../../services/api';

type Medicine = { id: string; name: string; strength: string; dosageForm: string; active: boolean };
const $q = useQuasar();
const rows = ref<Medicine[]>([]);
const loading = ref(false);
const error = ref('');
const query = ref('');
const dialog = ref(false);
const saving = ref(false);
const editingId = ref<string | null>(null);
const form = ref({ name: '', strength: '', dosageForm: '' });
const columns = [
  { name: 'name', label: 'Medicine', field: 'name', align: 'left' as const, sortable: true },
  { name: 'strength', label: 'Strength', field: 'strength', align: 'left' as const, sortable: true },
  { name: 'dosageForm', label: 'Dosage form', field: 'dosageForm', align: 'left' as const, sortable: true },
  { name: 'active', label: 'Status', field: 'active', align: 'left' as const, sortable: true },
  { name: 'actions', label: '', field: 'id', align: 'right' as const }
];

async function load() {
  loading.value = true;
  error.value = '';
  try { rows.value = await api(`/admin/medicines${query.value ? `?q=${encodeURIComponent(query.value)}` : ''}`); }
  catch (e) { error.value = e instanceof Error ? e.message : 'Unable to load medicine catalog'; }
  finally { loading.value = false; }
}

function openCreate() {
  editingId.value = null;
  form.value = { name: '', strength: '', dosageForm: '' };
  dialog.value = true;
}

function openEdit(row: Medicine) {
  editingId.value = row.id;
  form.value = { name: row.name, strength: row.strength, dosageForm: row.dosageForm };
  dialog.value = true;
}

async function save() {
  saving.value = true;
  try {
    await api(editingId.value ? `/admin/medicines/${editingId.value}` : '/admin/medicines', {
      method: editingId.value ? 'PATCH' : 'POST', body: JSON.stringify(form.value)
    });
    dialog.value = false;
    $q.notify({ type: 'positive', message: editingId.value ? 'Medicine updated' : 'Medicine added' });
    await load();
  } catch (e) { $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Could not save medicine' }); }
  finally { saving.value = false; }
}

async function toggleActive(row: Medicine) {
  try {
    await api(`/admin/medicines/${row.id}`, { method: 'PATCH', body: JSON.stringify({ active: !row.active }) });
    $q.notify({ type: 'positive', message: row.active ? 'Medicine deactivated' : 'Medicine activated' });
    await load();
  } catch (e) { $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Could not update medicine' }); }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="page-heading">
      <div><div class="eyebrow">MASTERS / MEDICINE CATALOG</div><h1>Medicines</h1><p>Maintain the catalog customers can search when creating an order.</p></div>
      <q-btn color="primary" unelevated no-caps icon="add" label="Add medicine" @click="openCreate" />
    </div>
    <div class="master-toolbar">
      <q-input v-model="query" outlined dense clearable placeholder="Search name, strength, or form" debounce="250" @update:model-value="load">
        <template #prepend><q-icon name="search" /></template>
      </q-input>
      <q-btn flat no-caps icon="arrow_back" label="All masters" to="/masters" />
    </div>
    <div v-if="error" class="error-banner"><q-icon name="error_outline" /> {{ error }} <q-btn flat dense no-caps label="Retry" @click="load" /></div>
    <q-table flat bordered :rows="rows" :columns="columns" row-key="id" :loading="loading" :pagination="{ rowsPerPage: 10 }" no-data-label="No medicines in the catalog">
      <template #body-cell-active="props"><q-td :props="props"><q-badge rounded :color="props.row.active ? 'positive' : 'grey'">{{ props.row.active ? 'Active' : 'Inactive' }}</q-badge></q-td></template>
      <template #body-cell-actions="props"><q-td :props="props" class="text-right"><q-btn flat round dense icon="edit" aria-label="Edit medicine" @click="openEdit(props.row)"/><q-btn flat round dense :color="props.row.active ? 'negative' : 'positive'" :icon="props.row.active ? 'visibility_off' : 'visibility'" :aria-label="props.row.active ? 'Deactivate medicine' : 'Activate medicine'" @click="toggleActive(props.row)"/></q-td></template>
    </q-table>

    <q-dialog v-model="dialog">
      <q-card class="medicine-dialog">
        <q-card-section><div class="text-h6">{{ editingId ? 'Edit medicine' : 'Add medicine' }}</div><div class="text-caption text-grey-7">Enter the display name, strength, and dosage form.</div></q-card-section>
        <q-card-section class="q-gutter-md">
          <q-input v-model="form.name" outlined label="Medicine name" maxlength="160" autofocus />
          <q-input v-model="form.strength" outlined label="Strength" maxlength="60" placeholder="e.g. 500 mg" />
          <q-input v-model="form.dosageForm" outlined label="Dosage form" maxlength="80" placeholder="e.g. Tablet" />
        </q-card-section>
        <q-card-actions align="right"><q-btn flat no-caps label="Cancel" v-close-popup/><q-btn color="primary" unelevated no-caps :label="editingId ? 'Save changes' : 'Add medicine'" :loading="saving" :disable="form.name.trim().length < 2 || !form.strength.trim() || form.dosageForm.trim().length < 2" @click="save"/></q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<style scoped>
.master-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px}.master-toolbar .q-input{width:min(440px,100%)}.medicine-dialog{width:min(480px,calc(100vw - 32px));border-radius:16px}
@media(max-width:600px){.master-toolbar{align-items:stretch;flex-direction:column}.master-toolbar .q-input{width:100%}}
</style>
