import { createRouter, createWebHistory } from 'vue-router';
import Dashboard from './views/Dashboard.vue';
import TrackingPage from './views/TrackingPage.vue';
export const router=createRouter({history:createWebHistory(),routes:[{path:'/',redirect:'/overview'},{path:'/tracking/:token',component:TrackingPage},{path:'/:page(overview|orders|pharmacies|delivery|customers)',component:Dashboard,props:true},{path:'/:pathMatch(.*)*',redirect:'/overview'}]});
