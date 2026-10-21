<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useQuasar } from 'quasar';
import { api } from '../services/api';
import { useSession } from '../stores/session';
import { buildOrderItems, hasOrderRequest, isValidMedicineQuantity, validatePrescriptionFile } from '../prescriptionValidation';

type Medicine = { id: string; name: string; strength: string; dosageForm: string };
type Pharmacy = { id: string; name: string; area: string };
type OrderItem = Medicine & { quantity: number };

const props = defineProps<{ modelValue: boolean }>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  'order-created': [];
}>();

const $q = useQuasar();
const session = useSession();
const customerMode = session.user?.role === 'CUSTOMER';
const name = ref('');
const phone = ref('');
const area = ref('');
const line1 = ref('');
const city = ref('');
const postalCode = ref('');
const pharmacyId = ref('');
const pharmacyOptions = ref<Pharmacy[]>([]);
const medicineOptions = ref<Medicine[]>([]);
const selectedMedicineId = ref('');
const selectedQuantity = ref(1);
const selectedMedicine = computed(() => medicineOptions.value.find((option) => option.id === selectedMedicineId.value));
const selectedQuantityValid = computed(() => isValidMedicineQuantity(selectedQuantity.value));
const hasValidSelectedMedicine = computed(() => !!selectedMedicine.value && selectedQuantityValid.value);
const items = ref<OrderItem[]>([]);
const prescription = ref<File | null>(null);
const prescriptionError = ref('');
const prescriptionValidating = ref(false);
const busy = ref(false);
let prescriptionValidationRun = 0;
const validPrescription = computed(() => !!prescription.value && !prescriptionError.value && !prescriptionValidating.value);
const hasRequest = computed(() => hasOrderRequest(items.value.length, hasValidSelectedMedicine.value, validPrescription.value));

function clearForm() {
  name.value = '';
  phone.value = '';
  area.value = '';
  line1.value = '';
  city.value = '';
  postalCode.value = '';
  pharmacyId.value = '';
  selectedMedicineId.value = '';
  selectedQuantity.value = 1;
  items.value = [];
  prescription.value = null;
  prescriptionError.value = '';
  prescriptionValidating.value = false;
}

watch(prescription, async (file) => {
  const validationRun = ++prescriptionValidationRun;
  prescriptionError.value = '';
  if (!file) {
    prescriptionValidating.value = false;
    return;
  }

  prescriptionValidating.value = true;
  try {
    const error = await validatePrescriptionFile(file);
    if (validationRun === prescriptionValidationRun) prescriptionError.value = error || '';
  } catch {
    if (validationRun === prescriptionValidationRun) {
      prescriptionError.value = 'Could not validate the selected prescription file.';
    }
  } finally {
    if (validationRun === prescriptionValidationRun) prescriptionValidating.value = false;
  }
});

async function loadCustomerOrderOptions() {
  try {
    const [profile, pharmacies, medicines] = await Promise.all([
      api('/customer/profile'),
      api<Pharmacy[]>('/pharmacies'),
      api<Medicine[]>('/medicines')
    ]);
    name.value = profile.customer.name || '';
    phone.value = profile.customer.phone || '';
    line1.value = profile.address?.line1 || '';
    area.value = profile.address?.area || '';
    city.value = profile.address?.city || '';
    postalCode.value = profile.address?.postalCode || '';
    pharmacyOptions.value = pharmacies;
    medicineOptions.value = medicines;
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Could not load order options'
    });
  }
}

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return;
    clearForm();
    if (customerMode) {
      await loadCustomerOrderOptions();
    }
  }
);

async function filterMedicines(
  value: string,
  update: (callback: () => void) => void,
  abort: () => void
) {
  try {
    const query = value.trim();
    const medicines = await api<Medicine[]>(`/medicines${query ? `?q=${encodeURIComponent(query)}` : ''}`);
    update(() => {
      medicineOptions.value = medicines;
    });
  } catch (error) {
    abort();
    $q.notify({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Could not search medicines'
    });
  }
}

function addMedicine() {
  const medicine = medicineOptions.value.find((option) => option.id === selectedMedicineId.value);
  if (!medicine || !Number.isInteger(selectedQuantity.value) || selectedQuantity.value < 1) return;

  const existing = items.value.find((item) => item.id === medicine.id);
  if (existing) {
    existing.quantity += selectedQuantity.value;
  } else {
    items.value.push({ ...medicine, quantity: selectedQuantity.value });
  }
  selectedMedicineId.value = '';
  selectedQuantity.value = 1;
}

async function createOrder() {
  if (busy.value) return;
  if (customerMode && !hasRequest.value) {
    $q.notify({ type: 'negative', message: 'Add a medicine or upload a valid prescription before submitting.' });
    return;
  }
  if (customerMode && prescription.value) {
    prescriptionValidating.value = true;
    try {
      prescriptionError.value = await validatePrescriptionFile(prescription.value) || '';
    } catch {
      prescriptionError.value = 'Could not validate the selected prescription file.';
    } finally {
      prescriptionValidating.value = false;
    }
    if (prescriptionError.value) {
      $q.notify({ type: 'negative', message: prescriptionError.value });
      return;
    }
  }
  busy.value = true;
  try {
    if (customerMode) {
      const form = new FormData();
      form.append('phone', phone.value);
      form.append('line1', line1.value);
      form.append('area', area.value);
      form.append('city', city.value);
      form.append('postalCode', postalCode.value);
      form.append('pharmacyId', pharmacyId.value);
      form.append('items', JSON.stringify(buildOrderItems(items.value, selectedMedicine.value?.id, selectedQuantity.value)));
      if (prescription.value) form.append('prescription', prescription.value);

      await api('/customer/orders', { method: 'POST', body: form });
    } else {
      await api('/orders', {
        method: 'POST',
        body: JSON.stringify({
          name: name.value,
          phone: phone.value,
          area: area.value,
          idempotencyKey: crypto.randomUUID()
        })
      });
    }
    emit('update:modelValue', false);
    clearForm();
    $q.notify({ type: 'positive', message: 'Order created' });
    emit('order-created');
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Could not create order'
    });
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <q-dialog :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
    <q-card class="detail-dialog create-order-dialog">
      <q-card-section class="create-order-header">
        <q-avatar color="green-1" text-color="primary" icon="add_shopping_cart" size="42px" />
        <div>
          <div class="eyebrow">{{ customerMode ? 'NEW REQUEST' : 'MANUAL INTAKE' }}</div>
          <h2>Create an order</h2>
          <p class="subtle">
            {{ customerMode ? 'Choose medicines or upload a prescription, then select a pharmacy.' : 'Use synthetic data in this demo.' }}
          </p>
        </div>
        <q-space />
        <q-btn flat round dense icon="close" aria-label="Close" @click="emit('update:modelValue', false)" />
      </q-card-section>

      <q-card-section v-if="customerMode" class="create-order-body">
        <section class="order-form-section">
          <div class="section-title">
            <q-icon name="location_on" />
            <div>
              <b>Delivery details</b>
              <small>Contact and address changes are saved to your profile with this order.</small>
            </div>
          </div>

          <div class="delivery-fields">
            <q-input v-model="phone" label="Phone number" type="tel" outlined dense />
            <q-input v-model="line1" label="Street address" outlined dense />
            <q-input v-model="area" label="Area" outlined dense />
            <q-input v-model="city" label="City" outlined dense />
            <q-input v-model="postalCode" label="Postal code" outlined dense />
          </div>

          <q-select
            v-model="pharmacyId"
            :options="pharmacyOptions"
            option-label="name"
            option-value="id"
            emit-value
            map-options
            outlined
            dense
            label="Choose a nearby pharmacy"
            popup-content-class="order-select-popup"
          >
            <template #prepend><q-icon name="local_pharmacy" /></template>
            <template #option="scope">
              <q-item v-bind="scope.itemProps">
                <q-item-section avatar><q-icon name="local_pharmacy" color="primary" /></q-item-section>
                <q-item-section>
                  <q-item-label>{{ scope.opt.name }}</q-item-label>
                  <q-item-label caption>{{ scope.opt.area }}</q-item-label>
                </q-item-section>
              </q-item>
            </template>
            <template #selected-item="scope">
              {{ scope.opt.name }} · {{ scope.opt.area }}
            </template>
          </q-select>
        </section>

        <section class="order-form-section medicine-section">
          <div class="section-title">
            <q-icon name="medication" />
            <div>
              <b>Medicines</b>
              <small>Search the catalog and add each medicine with its quantity.</small>
            </div>
          </div>
          <div class="medicine-entry">
            <q-select
              v-model="selectedMedicineId"
              :options="medicineOptions"
              option-label="name"
              option-value="id"
              emit-value
              map-options
              use-input
              clearable
              outlined
              dense
              label="Search and select a medicine"
              @filter="filterMedicines"
              popup-content-class="order-select-popup"
            >
              <template #option="scope">
                <q-item v-bind="scope.itemProps">
                  <q-item-section>
                    <q-item-label>{{ scope.opt.name }} {{ scope.opt.strength }}</q-item-label>
                    <q-item-label caption>{{ scope.opt.dosageForm }}</q-item-label>
                  </q-item-section>
                </q-item>
              </template>
              <template #selected-item="scope">
                {{ scope.opt.name }} {{ scope.opt.strength }}
              </template>
            </q-select>
            <q-input v-model.number="selectedQuantity" class="quantity-input" type="number" min="1" max="1000" label="Quantity" outlined dense />
            <q-btn color="primary" unelevated icon="add" aria-label="Add medicine to list" :disable="!hasValidSelectedMedicine" @click="addMedicine" />
          </div>
          <div v-if="selectedMedicineId" class="selection-hint" :class="{ 'selection-hint-error': !selectedQuantityValid }">
            <q-icon :name="selectedQuantityValid ? 'check_circle' : 'error_outline'" />
            <template v-if="selectedQuantityValid">
              {{ selectedMedicine?.name }} will be included when you submit. Use + to add it to the list first.
            </template>
            <template v-else>Enter a whole-number quantity from 1 to 1,000.</template>
          </div>
          <q-list v-if="items.length" bordered separator class="selected-medicines">
            <q-item v-for="item in items" :key="item.id">
              <q-item-section avatar><q-icon name="medication" color="primary" /></q-item-section>
              <q-item-section>
                <q-item-label>{{ item.name }} {{ item.strength }}</q-item-label>
                <q-item-label caption>{{ item.dosageForm }}</q-item-label>
              </q-item-section>
              <q-item-section side><q-badge color="green-1" text-color="primary">Qty {{ item.quantity }}</q-badge></q-item-section>
              <q-item-section side>
                <q-btn flat round dense icon="close" :aria-label="`Remove ${item.name}`" @click="items = items.filter((entry) => entry.id !== item.id)" />
              </q-item-section>
            </q-item>
          </q-list>
        </section>

        <section class="order-form-section prescription-section">
          <div class="section-title">
            <q-icon name="description" />
            <div>
              <b>Prescription <span>(optional)</span></b>
              <small>PDF, JPG, or PNG · up to 5 MB</small>
            </div>
          </div>
          <q-file
            v-model="prescription"
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            outlined
            dense
            clearable
            label="Choose a prescription file"
          >
            <template #prepend><q-icon name="attach_file" /></template>
          </q-file>
          <div v-if="prescriptionValidating" class="prescription-validation" role="status">
            <q-spinner size="16px" color="primary" />
            Checking prescription file…
          </div>
          <div v-else-if="prescriptionError" class="prescription-validation prescription-validation-error" role="alert">
            <q-icon name="error_outline" />
            {{ prescriptionError }}
          </div>
          <div v-else-if="prescription" class="prescription-validation prescription-validation-success" role="status">
            <q-icon name="check_circle" />
            Prescription file is valid.
          </div>
          <div class="submission-hint">
            <q-icon name="info" />
            Submit a valid prescription or add at least one medicine. You may also provide both.
          </div>
        </section>
      </q-card-section>

      <q-card-section v-else class="create-order-body">
        <q-input v-model="name" label="Customer name" outlined dense />
        <q-input v-model="phone" label="WhatsApp number" outlined dense class="q-mt-sm" />
        <q-input v-model="area" label="Delivery area" outlined dense class="q-mt-sm" />
      </q-card-section>

      <q-card-actions align="right" class="create-order-actions">
        <q-btn flat no-caps label="Close" v-close-popup />
        <q-btn
          color="primary"
          unelevated
          no-caps
          icon="add_shopping_cart"
          label="Submit order"
          :loading="busy"
          :disable="customerMode
            ? !phone || !line1 || !area || !city || !pharmacyId || !hasRequest || (!!selectedMedicineId && !selectedQuantityValid) || prescriptionValidating || !!prescriptionError
            : !name || !phone || !area"
          @click="createOrder"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<style scoped>
.create-order-dialog {
  width: min(760px, 94vw);
  max-width: 760px;
  max-height: min(900px, 92vh);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid #e7eeea;
  border-radius: 18px;
  box-shadow: 0 24px 80px #173b2e26;
}

.create-order-header {
  display: flex;
  align-items: center;
  gap: 15px;
  padding: 24px 30px 20px;
  border-bottom: 1px solid #edf1ee;
}

.create-order-header h2 {
  margin: 5px 0;
  color: #18352b;
  font-size: 22px;
}

.create-order-body {
  width: 100%;
  padding: 23px 30px;
  overflow-y: auto;
}

.order-form-section + .order-form-section {
  margin-top: 25px;
  padding-top: 22px;
  border-top: 1px solid #edf1ee;
}

.section-title {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  margin-bottom: 15px;
  color: #26735c;
}

.section-title > .q-icon {
  margin-top: 2px;
  font-size: 20px;
}

.section-title b,
.section-title small {
  display: block;
}

.section-title b {
  color: #263b32;
  font-size: 14px;
}

.section-title b span {
  color: #8a9690;
  font-size: 12px;
  font-weight: 400;
}

.section-title small {
  margin-top: 3px;
  color: #87938d;
  font-size: 11px;
}

.delivery-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 14px;
}

.delivery-fields > :nth-child(2) {
  grid-column: span 2;
}

.medicine-entry {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 112px 46px;
  align-items: start;
  gap: 10px;
}

.selected-medicines {
  margin-top: 12px;
  overflow: hidden;
  border-color: #e7eeea;
  border-radius: 10px;
}

.prescription-section > .q-file {
  padding: 12px;
  border: 1px dashed #cddbd3;
  border-radius: 10px;
  background: #fbfdfb;
}

.submission-hint {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 10px;
  color: #728078;
  font-size: 11px;
}

.selection-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 7px 2px 0;
  color: #26735c;
  font-size: 11px;
}

.selection-hint-error {
  color: #b54742;
}

.prescription-validation {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 8px;
  font-size: 11px;
}

.prescription-validation-error {
  color: #b54742;
}

.prescription-validation-success {
  color: #26735c;
}

.create-order-actions {
  flex: none;
  gap: 8px;
  padding: 16px 30px 20px;
  border-top: 1px solid #edf1ee;
  background: #fff;
}

:global(.order-select-popup) {
  max-height: 270px !important;
  border: 1px solid #e6ece8;
  border-radius: 10px;
  box-shadow: 0 12px 30px #183b2b20;
}

@media (max-width: 600px) {
  .create-order-dialog {
    width: 96vw;
    max-height: 94vh;
    border-radius: 14px;
  }

  .create-order-header {
    padding: 18px 18px 15px;
  }

  .create-order-header > .q-avatar {
    display: none;
  }

  .create-order-body {
    padding: 18px;
  }

  .create-order-actions {
    padding: 13px 18px 16px;
  }

  .delivery-fields {
    grid-template-columns: 1fr;
  }

  .delivery-fields > :nth-child(2) {
    grid-column: auto;
  }
}
</style>
