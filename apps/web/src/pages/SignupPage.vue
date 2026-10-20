<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useSession } from '../stores/session';

type SignupRole = 'CUSTOMER' | 'PHARMACY' | 'DELIVERY';

const router = useRouter();
const session = useSession();
const role = ref<SignupRole>('CUSTOMER');
const name = ref('');
const email = ref('');
const phone = ref('');
const password = ref('');
const organizationName = ref('');
const area = ref('');
const licenseRef = ref('');
const busy = ref(false);
const error = ref('');
const pending = ref(false);

const roleOptions = [
  { label: 'Customer', value: 'CUSTOMER', icon: 'person' },
  { label: 'Pharmacy', value: 'PHARMACY', icon: 'local_pharmacy' },
  { label: 'Delivery partner', value: 'DELIVERY', icon: 'delivery_dining' }
];

const roleDescription = computed(() => {
  if (role.value === 'PHARMACY') return 'Pharmacy accounts are reviewed before access is activated.';
  if (role.value === 'DELIVERY') return 'Delivery partner accounts are reviewed before access is activated.';
  return 'Create an account to place and track your orders.';
});

async function signup() {
  busy.value = true;
  error.value = '';
  try {
    const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000/api'}/auth/signup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: email.value,
        password: password.value,
        role: role.value,
        name: name.value,
        ...(phone.value ? { phone: phone.value } : {}),
        ...(role.value === 'PHARMACY' ? {
          organizationName: organizationName.value,
          area: area.value,
          ...(licenseRef.value ? { licenseRef: licenseRef.value } : {})
        } : {})
      })
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(Array.isArray(result.message) ? result.message.join(', ') : result.message || 'Could not create account');
    }
    if (result.pendingApproval) {
      pending.value = true;
      return;
    }
    await session.login(email.value, password.value);
    await router.replace('/orders');
  } catch (signupError) {
    error.value = signupError instanceof Error ? signupError.message : 'Could not create account';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="login-card auth-card signup-card">
    <template v-if="pending">
      <div class="signup-success-icon"><q-icon name="schedule" /></div>
      <div class="eyebrow">APPLICATION RECEIVED</div>
      <h1>Thanks for applying</h1>
      <p class="subtle">Your {{ role === 'PHARMACY' ? 'pharmacy' : 'delivery partner' }} account is pending administrator review. You can sign in once it is approved.</p>
      <q-btn color="primary" unelevated class="full-width auth-submit q-mt-lg" label="Back to sign in" @click="router.push('/')" />
    </template>

    <template v-else>
      <div class="eyebrow">JOIN MEDIGO</div>
      <h1>Create your account</h1>
      <p class="subtle">Choose how you’d like to use MediGo.</p>

      <q-form class="auth-form signup-form" @submit.prevent="signup">
        <q-select
          v-model="role"
          :options="roleOptions"
          option-label="label"
          option-value="value"
          emit-value
          map-options
          outlined
          label="I am registering as"
        >
          <template #option="scope">
            <q-item v-bind="scope.itemProps">
              <q-item-section avatar><q-icon :name="scope.opt.icon" color="primary" /></q-item-section>
              <q-item-section>{{ scope.opt.label }}</q-item-section>
            </q-item>
          </template>
          <template #prepend><q-icon :name="roleOptions.find((option) => option.value === role)?.icon" color="primary" /></template>
        </q-select>

        <p class="signup-role-hint">{{ roleDescription }}</p>

        <q-input v-model="name" :label="role === 'PHARMACY' ? 'Contact person name' : 'Full name'" outlined autocomplete="name" />
        <q-input v-if="role === 'PHARMACY'" v-model="organizationName" label="Pharmacy name" outlined />
        <q-input v-if="role === 'PHARMACY'" v-model="area" label="Pharmacy area" outlined />
        <q-input v-if="role === 'PHARMACY'" v-model="licenseRef" label="Pharmacy license number (optional)" outlined />
        <q-input
          v-if="role !== 'DELIVERY'"
          v-model="phone"
          :label="role === 'PHARMACY' ? 'Contact phone (optional)' : 'Phone number'"
          type="tel"
          outlined
          autocomplete="tel"
        />
        <q-input v-model="email" label="Email address" type="email" outlined autocomplete="email" />
        <q-input v-model="password" label="Password (at least 8 characters)" type="password" outlined autocomplete="new-password" />
        <div v-if="error" class="error-msg" role="alert">{{ error }}</div>
        <q-btn type="submit" color="primary" unelevated class="full-width auth-submit" :loading="busy" label="Create account" />
      </q-form>

      <div class="auth-switch">
        Already have an account?
        <router-link to="/">Sign in</router-link>
      </div>
    </template>
  </section>
</template>

<style scoped>
.signup-card {
  max-height: calc(100vh - 80px);
  overflow-y: auto;
}

.signup-form {
  gap: 12px;
}

.signup-role-hint {
  margin: -5px 0 1px;
  color: #79867f;
  font-size: 12px;
  line-height: 1.5;
}

.signup-success-icon {
  display: grid;
  width: 54px;
  height: 54px;
  margin-bottom: 22px;
  place-items: center;
  border-radius: 18px;
  background: #edf6f0;
  color: #26735c;
  font-size: 27px;
}

@media (max-width: 680px) {
  .signup-card {
    max-height: none;
  }
}
</style>
