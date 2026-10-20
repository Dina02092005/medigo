<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api } from '../../services/api';

const loading = ref(false);
const apiError = ref('');
const pharmacies = ref<any[]>([]);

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
</script>

<template>
  <div>
    <div class="page-heading">
      <div>
        <div class="eyebrow">WORKSPACE</div>
        <h1>Pharmacies</h1>
        <p>Participating pharmacy partners and assigned orders.</p>
      </div>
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
  </div>
</template>
