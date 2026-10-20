<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useQuasar } from 'quasar';
import { api } from '../../services/api';

type Registration = {
  id: string;
  role: 'PHARMACY' | 'DELIVERY';
  name: string;
  phone: string | null;
  organizationName: string | null;
  area: string | null;
  licenseRef: string | null;
  createdAt: string;
  user: { email: string };
};

const $q = useQuasar();
const registrations = ref<Registration[]>([]);
const loading = ref(false);
const busyId = ref('');
const error = ref('');

async function load() {
  loading.value = true;
  error.value = '';
  try {
    registrations.value = await api<Registration[]>('/admin/registrations');
  } catch (loadError) {
    error.value = loadError instanceof Error ? loadError.message : 'Could not load applications';
  } finally {
    loading.value = false;
  }
}

async function review(application: Registration, decision: 'approve' | 'reject') {
  busyId.value = application.id;
  try {
    await api(`/admin/registrations/${application.id}/${decision}`, { method: 'POST' });
    $q.notify({
      type: 'positive',
      message: decision === 'approve' ? 'Registration approved' : 'Registration rejected'
    });
    await load();
  } catch (reviewError) {
    $q.notify({
      type: 'negative',
      message: reviewError instanceof Error ? reviewError.message : 'Could not review registration'
    });
  } finally {
    busyId.value = '';
  }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="page-heading">
      <div>
        <div class="eyebrow">ACCOUNT REVIEW</div>
        <h1>Registration applications</h1>
        <p>Review pharmacy and delivery partner access requests.</p>
      </div>
      <q-btn flat color="primary" icon="refresh" label="Refresh" :loading="loading" @click="load" />
    </div>

    <div v-if="error" class="error-banner">
      <q-icon name="error_outline" /> {{ error }}
      <q-btn flat dense no-caps label="Retry" @click="load" />
    </div>

    <q-card flat bordered class="orders-panel registration-panel">
      <q-card-section class="row items-center">
        <div>
          <b>Pending applications</b>
          <div class="muted q-mt-xs">{{ registrations.length }} awaiting review</div>
        </div>
      </q-card-section>
      <q-separator />
      <q-inner-loading :showing="loading" />
      <div v-if="!loading && !registrations.length" class="empty-state">No pending applications.</div>
      <q-list v-else separator>
        <q-item v-for="application in registrations" :key="application.id" class="registration-row">
          <q-item-section avatar>
            <q-avatar color="green-1" text-color="primary" :icon="application.role === 'PHARMACY' ? 'local_pharmacy' : 'delivery_dining'" />
          </q-item-section>
          <q-item-section>
            <q-item-label class="text-weight-bold">
              {{ application.role === 'PHARMACY' ? application.organizationName : application.name }}
            </q-item-label>
            <q-item-label caption>{{ application.user.email }} · {{ application.phone || 'No phone provided' }}</q-item-label>
            <q-item-label caption>
              {{ application.role === 'PHARMACY' ? `Contact: ${application.name} · ${application.area}${application.licenseRef ? ` · License ${application.licenseRef}` : ''}` : 'Delivery partner' }}
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <div class="row q-gutter-sm">
              <q-btn
                outline
                color="negative"
                no-caps
                label="Reject"
                :loading="busyId === application.id"
                @click="review(application, 'reject')"
              />
              <q-btn
                unelevated
                color="primary"
                no-caps
                label="Approve"
                :loading="busyId === application.id"
                @click="review(application, 'approve')"
              />
            </div>
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>
  </div>
</template>

<style scoped>
.registration-panel {
  position: relative;
  min-height: 150px;
}

.registration-row {
  min-height: 88px;
  padding: 15px 18px;
}

@media (max-width: 650px) {
  .registration-row {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .registration-row .q-item__section--side {
    width: 100%;
    align-items: flex-start;
    padding-left: 55px;
  }
}
</style>
