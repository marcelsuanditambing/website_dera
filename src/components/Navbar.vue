<template>
  <nav class="navbar">
    <router-link to="/" class="brand" aria-label="DERA — beranda">
      <span class="brand__logo" aria-hidden="true">DERA</span>
      <span class="brand__sub">Arsitektur Referensi Pertahanan</span>
    </router-link>

    <ul>
      <li>
        <router-link to="/" exact-active-class="active">DERA</router-link>
      </li>
      <template v-if="authenticated">
        <li>
          <router-link to="/arsitektur" active-class="active">Arsitektur Kemhan RI</router-link>
        </li>
        <li>
          <router-link to="/roadmap" active-class="active">Roadmap 2026–2030</router-link>
        </li>
        <li>
          <router-link to="/tpt-c6isr" active-class="active">TPT C6ISR</router-link>
        </li>
      </template>
    </ul>

    <div class="auth">
      <button v-if="authenticated" type="button" class="auth-btn" @click="doLogout">Keluar</button>
      <router-link v-else to="/login" class="auth-btn" active-class="active">Masuk</router-link>
    </div>
  </nav>
</template>

<script setup>
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '@/data/auth/useAuth.js';

const router = useRouter();
const { authenticated, ensureChecked, logout } = useAuth();

onMounted(ensureChecked);

async function doLogout() {
  await logout();
  router.push('/');
}
</script>

<style scoped>
.navbar {
  background-color: #17213a;
  color: white;
  padding: 0.85rem 2rem;
  display: flex;
  align-items: center;
  gap: 2rem;
}
.brand {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  text-decoration: none;
  color: #fff;
  flex: none;
}
.brand__logo {
  font-weight: 800;
  letter-spacing: 0.08em;
  font-size: 1.15rem;
  color: #f8ce45;
}
.brand__sub { font-size: 0.78rem; color: rgba(255, 255, 255, 0.7); }
.navbar ul {
  list-style: none;
  display: flex;
  gap: 1.5rem;
  margin: 0;
  padding: 0;
  flex-wrap: wrap;
  flex: 1;
}
.navbar ul a {
  color: white;
  text-decoration: none;
  font-weight: 500;
  padding-bottom: 0.2rem;
  transition: color 0.2s;
}
.navbar ul a:hover { color: #f8ce45; }
.navbar ul .active { border-bottom: 2px solid #f8ce45; }

.auth { flex: none; }
.auth-btn {
  font: inherit;
  font-weight: 600;
  color: #fff;
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 8px;
  padding: 0.4rem 0.9rem;
  cursor: pointer;
  text-decoration: none;
  transition: background 0.2s, border-color 0.2s;
}
.auth-btn:hover { background: rgba(248, 206, 69, 0.18); border-color: #f8ce45; color: #fff; }

@media (max-width: 960px) {
  .brand__sub { display: none; }
}
@media (max-width: 760px) {
  .navbar { flex-direction: column; align-items: flex-start; gap: 0.9rem; padding: 1rem 1.25rem; }
  .navbar ul { flex-direction: column; gap: 0.8rem; }
}
</style>
