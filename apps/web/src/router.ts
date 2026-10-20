import { createRouter, createWebHistory } from 'vue-router';
import AppLayout from './layouts/AppLayout.vue';
import TrackingPage from './views/TrackingPage.vue';
import DashboardPage from './pages/Dashboard/DashboardPage.vue';
import OrdersPage from './pages/Orders/OrdersPage.vue';
import PharmaciesPage from './pages/Pharmacies/PharmaciesPage.vue';
import DeliveryPage from './pages/Delivery/DeliveryPage.vue';
import CustomersPage from './pages/Customers/CustomersPage.vue';
import CustomerProfilePage from './pages/Customers/CustomerProfilePage.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/dashboard' },
    { path: '/overview', redirect: '/dashboard' },
    { path: '/tracking/:token', component: TrackingPage },
    {
      path: '/',
      component: AppLayout,
      children: [
        { path: 'dashboard', name: 'dashboard', component: DashboardPage },
        { path: 'orders', name: 'orders', component: OrdersPage },
        { path: 'pharmacies', name: 'pharmacies', component: PharmaciesPage },
        { path: 'delivery', name: 'delivery', component: DeliveryPage },
        { path: 'customers', name: 'customers', component: CustomersPage },
        { path: 'customers/:id', name: 'customer-profile', component: CustomerProfilePage }
      ]
    },
    { path: '/:pathMatch(.*)*', redirect: '/dashboard' }
  ]
});
