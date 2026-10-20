<script setup lang="ts">
import { ref } from 'vue';
import medigoLogo from './assets/medigo-logo.png';
import { useSession } from './stores/session';
import { useRouter, useRoute } from 'vue-router';

const session = useSession();
const router = useRouter();
const route = useRoute();
const email = ref('');
const password = ref('');
const busy = ref(false);
const error = ref('');

async function login() {
  busy.value = true;
  error.value = '';
  try {
    await session.login(email.value, password.value);
    if (!route.path.startsWith('/tracking/')) {
      await router.replace(session.user?.role === 'ADMIN' ? '/dashboard' : '/orders');
    }
  } catch (loginError) {
    error.value = loginError instanceof Error ? loginError.message : 'Unable to sign in';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div v-if="!session.token && route.path.startsWith('/tracking/')" class="login-page">
    <router-view />
  </div>
  <div v-else-if="!session.token && route.path === '/signup'" class="auth-page signup-auth-page">
    <div class="auth-brand-panel">
      <a class="brand auth-brand" href="/" @click.prevent="router.push('/')">
        <img class="brand-mark" :src="medigoLogo" alt="" aria-hidden="true" />
        <span>Medi<span>Go</span><small>CARE, DELIVERED</small></span>
      </a>
      <div class="auth-brand-copy">
        <div class="eyebrow">CARE, CONNECTED</div>
        <h1>Better care,<br />delivered together.</h1>
        <p>Join customers, pharmacies and delivery partners bringing trusted care closer to home.</p>
      </div>
      <img class="auth-illustration" src="/medigo-care.svg" alt="Illustration of a pharmacy care delivery" />
      <div class="auth-brand-footer">Thoughtful care. Right to your door.</div>
    </div>
    <main class="auth-form-panel signup-auth-form-panel">
      <router-view />
    </main>
  </div>
  <div v-else-if="!session.token" class="auth-page login-auth-page">
    <div class="auth-brand-panel">
      <a class="brand auth-brand" href="/" @click.prevent="router.push('/')">
        <img class="brand-mark" :src="medigoLogo" alt="" aria-hidden="true" />
        <span>Medi<span>Go</span><small>CARE, DELIVERED</small></span>
      </a>
      <div class="auth-brand-copy">
        <div class="eyebrow">CARE, CONNECTED</div>
        <h1>Healthcare made<br />simpler for everyone.</h1>
        <p>From trusted pharmacies to your doorstep, MediGo brings every step of care together.</p>
      </div>
      <img class="auth-illustration" src="/medigo-care.svg" alt="Illustration of a pharmacy care delivery" />
      <div class="auth-brand-footer">Thoughtful care. Right to your door.</div>
    </div>
    <main class="auth-form-panel">
      <section class="login-card auth-card">
        <div class="eyebrow">MEDIGO PORTAL</div>
        <h1>Welcome back</h1>
        <p class="subtle">Sign in to continue to your account.</p>
        <q-form class="auth-form" @submit.prevent="login">
          <q-input v-model="email" label="Email address" type="email" outlined autocomplete="username" />
          <q-input v-model="password" label="Password" type="password" outlined autocomplete="current-password" />
          <div v-if="error" class="error-msg" role="alert">{{ error }}</div>
          <q-btn type="submit" color="primary" unelevated class="full-width auth-submit" :loading="busy" label="Sign in" />
        </q-form>
        <div class="auth-switch">
          New to MediGo?
          <router-link to="/signup">Create an account</router-link>
        </div>
        <div class="legal">Synthetic demo data · Not for real prescription processing</div>
      </section>
    </main>
  </div>
  <router-view v-else />
</template>

<style>
.auth-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(450px, 0.9fr);
  background: #fff;
}

.login-auth-page {
  grid-template-columns: 70% 30%;
}

.auth-brand-panel {
  position: relative;
  display: flex;
  min-height: 100vh;
  flex-direction: column;
  overflow: hidden;
  padding: 42px clamp(34px, 6vw, 96px);
  background: linear-gradient(145deg, #f2f8f4 0%, #e8f3ec 100%);
}

.auth-brand {
  width: fit-content;
  margin: 0;
}

.auth-brand .brand-mark {
  display: block;
  flex: 0 0 68px;
  width: 68px;
  height: 60px;
  object-fit: contain;
  object-position: center;
  padding: 3px;
  border: 1px solid #d5e4d8;
  border-radius: 13px;
  background: linear-gradient(145deg, #e7f1e8, #dceade);
}

.auth-brand > span:last-child {
  font-size: 25px;
}

.auth-brand small {
  font-size: 8px;
}

.auth-brand-copy {
  z-index: 1;
  max-width: 520px;
  margin-top: clamp(55px, 11vh, 120px);
}

.login-auth-page .auth-brand-copy {
  margin-top: clamp(45px, 8vh, 90px);
}

.auth-brand-copy .eyebrow {
  color: #26735c;
}

.auth-brand-copy h1 {
  margin: 14px 0 15px;
  color: #17392e;
  font: 700 clamp(34px, 4.1vw, 55px)/1.12 Manrope, sans-serif;
  letter-spacing: -1.8px;
}

.auth-brand-copy p {
  max-width: 430px;
  color: #65786e;
  font-size: 15px;
  line-height: 1.8;
}

.auth-illustration {
  width: min(110%, 760px);
  max-height: 48vh;
  margin: auto auto 16px;
  object-fit: contain;
  object-position: center bottom;
  opacity: 0.9;
  filter: saturate(0.86);
}

.auth-brand-footer {
  color: #7a9084;
  font-size: 12px;
  letter-spacing: 0.3px;
}

.auth-form-panel {
  display: flex;
  min-height: 100vh;
  align-items: center;
  justify-content: flex-end;
  padding: 48px clamp(34px, 6vw, 96px);
  background: #fff;
}

.login-auth-page .auth-form-panel {
  position: relative;
  overflow: hidden;
  justify-content: center;
  padding: 40px clamp(20px, 2.5vw, 40px);
  background:
    radial-gradient(ellipse at 100% 0%, rgb(190 218 198 / 75%), transparent 52%),
    linear-gradient(145deg, #dcebe0 0%, #cbded1 52%, #d5e6d9 100%);
}

.login-auth-page .auth-form-panel::before {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgb(58 111 78 / 13%) 1px, transparent 1.5px);
  background-position: 8px 8px;
  background-size: 25px 25px;
  content: '';
  mask-image: linear-gradient(135deg, transparent 0%, #000 55%, transparent 100%);
  pointer-events: none;
}

.login-auth-page .auth-form-panel::after {
  position: absolute;
  top: -13%;
  right: -52%;
  width: 105%;
  height: 125%;
  transform: rotate(24deg);
  border-left: 1px solid rgb(58 111 78 / 10%);
  background:
    linear-gradient(90deg, transparent 0 35%, rgb(255 255 255 / 22%) 35% 69%, transparent 69%),
    radial-gradient(ellipse at 30% 50%, rgb(255 255 255 / 24%), transparent 65%);
  content: '';
  pointer-events: none;
}

.login-auth-page .auth-card {
  position: relative;
  z-index: 2;
  width: min(100%, 448px);
  padding: 30px 25px;
  border: 1px solid rgb(255 255 255 / 75%);
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 18px 46px rgb(35 75 49 / 12%);
}

.login-auth-page .auth-card h1 {
  margin-top: 12px;
  font-size: 31px;
}

.login-auth-page .auth-card > .subtle {
  margin-bottom: 25px;
}

.login-auth-page .auth-form {
  gap: 15px;
}

.login-auth-page .auth-form .q-field__control {
  min-height: 55px;
  border-radius: 8px;
  background: #fff;
}

.login-auth-page .auth-submit {
  min-height: 53px;
  border-radius: 8px;
}

.login-auth-page .auth-switch {
  margin-top: 21px;
}

.login-auth-page .auth-card .legal {
  margin-top: 25px;
}

.signup-auth-form-panel {
  justify-content: center;
}

.auth-card {
  width: min(100%, 430px);
  padding: 12px 0;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.auth-card > .eyebrow {
  color: #26735c;
}

.auth-card h1 {
  margin: 12px 0 8px;
  color: #17392e;
  font: 700 32px Manrope, sans-serif;
  letter-spacing: -0.7px;
}

.auth-card > .subtle {
  margin-bottom: 30px;
  font-size: 14px;
}

.auth-form {
  display: grid;
  gap: 17px;
}

.auth-form .q-field__control {
  min-height: 54px;
  border-radius: 9px;
}

.auth-submit {
  min-height: 50px;
  margin-top: 5px;
  border-radius: 9px;
  font-weight: 600;
}

.auth-switch {
  margin-top: 25px;
  color: #718078;
  font-size: 13px;
  text-align: center;
}

.auth-switch a {
  margin-left: 4px;
  color: #26735c;
  font-weight: 700;
  text-decoration: none;
}

.auth-card .legal {
  margin-top: 34px;
}

@media (max-width: 900px) {
  .auth-page {
    grid-template-columns: minmax(0, 0.9fr) minmax(400px, 1.1fr);
  }

  .login-auth-page {
    grid-template-columns: minmax(0, 0.9fr) minmax(400px, 1.1fr);
  }

  .auth-brand-panel {
    padding: 32px;
  }

  .auth-form-panel {
    padding: 36px;
  }
}

@media (min-width: 681px) and (max-width: 1200px) {
  .login-auth-page .auth-card h1 {
    font-size: 27px;
  }

  .login-auth-page .auth-switch {
    font-size: 12px;
  }
}

@media (max-width: 680px) {
  .auth-page {
    display: block;
  }

  .auth-brand-panel {
    min-height: auto;
    padding: 24px;
  }

  .auth-brand-copy {
    margin-top: 36px;
  }

  .auth-brand-copy h1 {
    font-size: 32px;
  }

  .auth-brand-copy p,
  .auth-illustration,
  .auth-brand-footer {
    display: none;
  }

  .auth-form-panel {
    min-height: calc(100vh - 160px);
    justify-content: center;
    padding: 12px 24px 36px;
  }

  .login-auth-page .auth-form-panel {
    padding: 24px 16px 36px;
  }
}
</style>
