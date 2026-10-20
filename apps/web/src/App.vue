<script setup lang="ts">
import { ref } from 'vue';
import { useSession } from './stores/session';
import { useRouter, useRoute } from 'vue-router';
const session=useSession(),router=useRouter(),route=useRoute(),email=ref('admin@medigo.local'),password=ref('ChangeMe123!'),busy=ref(false),error=ref('');
async function login(){busy.value=true;error.value='';try{await session.login(email.value,password.value);if(!route.path.startsWith('/tracking/'))await router.replace(session.user?.role==='ADMIN'?'/dashboard':'/orders')}catch(e){error.value=e instanceof Error?e.message:'Unable to sign in'}finally{busy.value=false}}
</script>
<template>
  <div v-if="!session.token&&route.path.startsWith('/tracking/')" class="login-page"><router-view/></div>
  <div v-else-if="!session.token" class="login-page"><div class="login-card"><div class="brand"><span class="brand-mark">＋</span><span>medi<span>go</span><small>CARE, DELIVERED</small></span></div><p class="eyebrow">OPERATIONS PORTAL</p><h1>Welcome back</h1><p class="subtle">Sign in to manage MediGo orders and deliveries.</p><q-form @submit.prevent="login"><q-input v-model="email" label="Work email" type="email" outlined dense autocomplete="username"/><q-input v-model="password" label="Password" type="password" outlined dense class="q-mt-md" autocomplete="current-password"/><div v-if="error" class="error-msg">{{ error }}</div><q-btn type="submit" color="primary" unelevated class="full-width q-mt-lg" :loading="busy" label="Sign in"/></q-form><div class="demo-login"><b>Synthetic demo accounts</b><br>admin@medigo.local · pharmacy@medigo.local<br>delivery@medigo.local · customer@medigo.local<br>Password: ChangeMe123!</div><div class="legal">Synthetic demo data · Not for real prescription processing</div></div></div>
  <router-view v-else/>
</template>
