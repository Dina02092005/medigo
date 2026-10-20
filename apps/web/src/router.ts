import { createRouter, createWebHistory } from 'vue-router';
import AppLayout from './layouts/AppLayout.vue';
import TrackingPage from './views/TrackingPage.vue';
import DashboardPage from './pages/Dashboard/DashboardPage.vue';
import OrdersPage from './pages/Orders/OrdersPage.vue';
import PharmaciesPage from './pages/Pharmacies/PharmaciesPage.vue';
import DeliveryPage from './pages/Delivery/DeliveryPage.vue';
import CustomersPage from './pages/Customers/CustomersPage.vue';
import CustomerProfilePage from './pages/Customers/CustomerProfilePage.vue';
import SignupPage from './pages/SignupPage.vue';
import RegistrationRequestsPage from './pages/Registrations/RegistrationRequestsPage.vue';
import MastersPage from './pages/Masters/MastersPage.vue';
import MedicinesPage from './pages/Masters/MedicinesPage.vue';
import NetworkMastersPage from './pages/Masters/NetworkMastersPage.vue';
import { useSession } from './stores/session';
import { canAccessRoute, homePathFor } from './routeAccess';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/dashboard' },
    { path: '/overview', redirect: '/dashboard' },
    { path: '/tracking/:token', component: TrackingPage },
    { path: '/signup', name: 'signup', component: SignupPage },
    {
      path: '/',
      component: AppLayout,
      children: [
        { path: 'dashboard', name: 'dashboard', component: DashboardPage, meta: { roles: ['ADMIN'] } },
        { path: 'orders', name: 'orders', component: OrdersPage, meta: { roles: ['ADMIN', 'PHARMACY', 'DELIVERY', 'CUSTOMER'] } },
        { path: 'pharmacies', name: 'pharmacies', component: PharmaciesPage, meta: { roles: ['ADMIN'] } },
        { path: 'delivery', name: 'delivery', component: DeliveryPage, meta: { roles: ['ADMIN', 'DELIVERY'] } },
        { path: 'customers', name: 'customers', component: CustomersPage, meta: { roles: ['ADMIN'] } },
        { path: 'customers/:id', name: 'customer-profile', component: CustomerProfilePage, meta: { roles: ['ADMIN'] } },
        { path: 'registrations', name: 'registrations', component: RegistrationRequestsPage, meta: { roles: ['ADMIN'] } },
        { path: 'masters', name: 'masters', component: MastersPage, meta: { roles: ['ADMIN'] } },
        { path: 'masters/:type(pharmacies|delivery-partners)', name: 'network-master', component: NetworkMastersPage, meta: { roles: ['ADMIN'] } },
        { path: 'masters/medicines', name: 'master-medicines', component: MedicinesPage, meta: { roles: ['ADMIN'] } }
      ]
    },
    { path: '/:pathMatch(.*)*', redirect: '/dashboard' }
  ]
});

router.beforeEach(async (to) => {
  const session = useSession();
  if (!session.token) return true;
  if (!session.verified && !(await session.verify())) return true;
  if (to.path === '/signup') return homePathFor(session.user?.role);

  const roles = to.matched.flatMap((record) => Array.isArray(record.meta.roles) ? record.meta.roles as string[] : []);
  if (!roles.length) return true;

  if (!canAccessRoute(session.user?.role, roles)) {
    return homePathFor(session.user?.role);
  }

  return true;
});
