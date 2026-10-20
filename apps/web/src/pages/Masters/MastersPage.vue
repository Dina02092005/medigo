<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

const router = useRouter();
const search = ref('');
const groups = [
  { title: 'Care network', icon: 'hub', cards: [
    { title: 'Pharmacies', description: 'Maintain pharmacy master records', icon: 'local_pharmacy', path: '/masters/pharmacies', kind: 'pharmacy' as const, tone: 'mint' },
    { title: 'Delivery partners', description: 'Maintain delivery partner master records', icon: 'moped', path: '/masters/delivery-partners', kind: 'partner' as const, tone: 'blue' }
  ]},
  { title: 'Medicine catalog', icon: 'medication', cards: [
    { title: 'Medicines', description: 'Maintain searchable medicine names, strengths, and forms', icon: 'medication', path: '/masters/medicines', kind: 'medicine' as const, tone: 'gold' }
  ]}
];
const visibleGroups = computed(() => groups.map(group => ({
  ...group,
  cards: group.cards.filter(card => `${card.title} ${card.description}`.toLowerCase().includes(search.value.trim().toLowerCase()))
})).filter(group => group.cards.length));

</script>

<template>
  <div class="masters-page">
    <div class="page-heading masters-heading">
      <div><div class="eyebrow">REFERENCE DATA</div><h1>Masters</h1><p>Manage the shared records used across MediGo.</p></div>
      <q-input v-model="search" outlined rounded dense placeholder="Search masters…" class="masters-search"><template #prepend><q-icon name="search" /></template></q-input>
    </div>
    <section v-for="group in visibleGroups" :key="group.title" class="master-group">
      <div class="master-group-title"><q-icon :name="group.icon" /><h2>{{ group.title }}</h2><span /></div>
      <div class="master-cards">
        <article v-for="card in group.cards" :key="card.path" class="master-card" role="link" tabindex="0" @click="router.push(card.path)" @keydown.enter="router.push(card.path)" @keydown.space.prevent="router.push(card.path)">
          <span class="master-card-icon" :class="`tone-${card.tone}`"><q-icon :name="card.icon" /></span>
          <span class="master-card-copy"><b>{{ card.title }}</b><small>{{ card.description }}</small></span>
          <span class="master-card-link">Open <q-icon name="arrow_forward" /></span>
        </article>
      </div>
    </section>
    <div v-if="!visibleGroups.length" class="empty-state">No master records match “{{ search }}”.</div>

  </div>
</template>

