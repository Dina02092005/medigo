<script setup lang="ts">
import { ref } from 'vue';
import { useQuasar } from 'quasar';
import { api } from '../services/api';

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  'order-created': [];
}>();

const $q = useQuasar();
const name = ref('');
const phone = ref('');
const area = ref('');
const busy = ref(false);

async function createOrder() {
  if (!name.value || !phone.value || !area.value) return;
  busy.value = true;
  try {
    await api('/orders', {
      method: 'POST',
      body: JSON.stringify({
        name: name.value,
        phone: phone.value,
        area: area.value,
        idempotencyKey: crypto.randomUUID()
      })
    });
    emit('update:modelValue', false);
    name.value = '';
    phone.value = '';
    area.value = '';
    $q.notify({ type: 'positive', message: 'Order created' });
    emit('order-created');
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : 'Could not create order' });
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <q-dialog :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
    <q-card class="detail-dialog">
      <q-card-section>
        <div class="eyebrow">MANUAL INTAKE</div>
        <h2>Create an order</h2>
        <p class="subtle">Use synthetic data in this demo.</p>
      </q-card-section>
      <q-card-section>
        <q-input v-model="name" label="Customer name" outlined dense />
        <q-input v-model="phone" label="WhatsApp number" outlined dense class="q-mt-sm" />
        <q-input v-model="area" label="Delivery area" outlined dense class="q-mt-sm" />
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat no-caps label="Close" v-close-popup />
        <q-btn
          color="primary"
          no-caps
          label="Create order"
          :loading="busy"
          :disable="!name || !phone || !area"
          @click="createOrder"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
