import { createRouter, createWebHistory } from 'vue-router';
import Landing from '../views/Landing.vue';
import Arsitektur from '../views/Arsitektur.vue';
import Roadmap from '../views/Roadmap.vue';
import TptC6isr from '../views/TptC6isr.vue';
import Login from '../views/Login.vue';
import { useAuth } from '@/data/auth/useAuth.js';

const routes = [
  { path: '/', name: 'Dera', component: Landing }, // publik: arsitektur referensi DERA (Bab III)
  { path: '/login', name: 'Login', component: Login },
  { path: '/arsitektur', name: 'Arsitektur', component: Arsitektur, meta: { requiresAuth: true } },
  { path: '/roadmap', name: 'Roadmap', component: Roadmap, meta: { requiresAuth: true } },
  { path: '/tpt-c6isr', name: 'TptC6isr', component: TptC6isr, meta: { requiresAuth: true } },
  // tautan lama dari situs transformasi_kemhan
  { path: '/jadc2', redirect: '/tpt-c6isr' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, saved) {
    if (saved) return saved;
    if (to.path !== from.path) return { top: 0 };
    return false;
  },
});

// Penjaga rute: halaman terkunci butuh sesi sah. Ini lapisan UX;
// pengamanan sebenarnya ada di API backend (401 tanpa sesi).
router.beforeEach(async (to) => {
  if (!to.meta.requiresAuth) return true;
  const { authenticated, ensureChecked } = useAuth();
  await ensureChecked();
  if (authenticated.value) return true;
  return { path: '/login', query: { redirect: to.fullPath } };
});

export default router;
