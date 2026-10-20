<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useQuasar } from 'quasar';
import { api } from '../../services/api';

const $q = useQuasar();
const loading = ref(false);
const apiError = ref('');
const pharmacies = ref<any[]>([]);
const addOpen = ref(false);
const saving = ref(false);
const form = ref({ name: '', area: '', licenseRef: '' });

function initials(s: string | null) {
  return (s || 'Pharmacy')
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
    pharmacies.value = await api('/admin/pharmacies');
  } catch (e: any) {
    apiError.value = e instanceof Error ? e.message : 'Unable to load pharmacies';
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  load();
});

function openAdd() {
  form.value = { name: '', area: '', licenseRef: '' };
  addOpen.value = true;
}

async function addPharmacy() {
  saving.value = true;
  try {
    await api('/admin/pharmacies', { method: 'POST', body: JSON.stringify(form.value) });
    addOpen.value = false;
    $q.notify({ type: 'positive', message: 'Pharmacy added' });
    await load();
  } catch (e) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Could not add pharmacy' });
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div>
    <div class="page-heading">
      <div>
        <div class="eyebrow">WORKSPACE</div>
        <h1>Pharmacies</h1>
        <p>Participating pharmacy partners and assigned orders.</p>
      </div>
      <q-btn color="primary" unelevated no-caps icon="add" label="Add pharmacy" @click="openAdd" />
    </div>

    <div v-if="apiError" class="error-banner">
      <q-icon name="error_outline" /> {{ apiError }}
      <q-btn flat dense no-caps label="Retry" @click="load" />
    </div>

    <q-inner-loading :showing="loading" label="Loading pharmacies…" />

    <div class="cards-grid">
      <q-card v-for="p in pharmacies" :key="p.id" flat bordered class="partner-card">
        <q-card-section>
          <div class="partner-name">
            <q-avatar color="green-1" text-color="primary">{{ initials(p.name) }}</q-avatar>
            <div>
              <b>{{ p.name }}</b>
              <small>{{ p.area }}</small>
            </div>
          </div>
          <q-separator class="q-my-md" />
          <div class="muted">{{ p.active ? 'Active partner' : 'Inactive' }}</div>
        </q-card-section>
      </q-card>
    </div>

    <div v-if="!pharmacies.length && !loading" class="empty-state">No pharmacy partners found.</div>

    <q-dialog v-model="addOpen">
      <q-card class="pharmacy-dialog">
        <q-card-section>
          <div class="text-h6">Add pharmacy</div>
          <div class="text-caption text-grey-7">Add a participating pharmacy to MediGo.</div>
        </q-card-section>
        <q-card-section class="q-gutter-md">
          <q-input v-model="form.name" outlined label="Pharmacy name" maxlength="160" autofocus />
          <q-input v-model="form.area" outlined label="Area" maxlength="100" />
          <q-input v-model="form.licenseRef" outlined label="License reference (optional)" maxlength="100" />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat no-caps label="Cancel" v-close-popup />
          <q-btn color="primary" unelevated no-caps label="Add pharmacy" :loading="saving" :disable="form.name.trim().length < 2 || form.area.trim().length < 2" @click="addPharmacy" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<style scoped>
.pharmacy-dialog{width:min(480px,calc(100vw - 32px));border-radius:16px}
</style>
