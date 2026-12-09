<template>
  <div id="app">
    <Navbar />
    <main class="main-content">
      <router-view />
    </main>
    <footer class="footer">
      <p>&copy; 2026 DERA — Defense Enterprise Reference Architecture · Arsitektur referensi pertahanan berbasis C6ISR</p>
    </footer>
  </div>
</template>

<script setup>
import Navbar from './components/Navbar.vue';
</script>

<style>
/* global styles could be in main.css but simple base here */
#app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}
.main-content {
  flex: 1;
  padding: 2rem;
}
@media (max-width: 600px) {
  .main-content { padding: 1.25rem 0; }
}
.footer {
  text-align: center;
  padding: 1rem;
  background-color: #17213a;
  font-size: 0.85rem;
  color: #fff;
}
</style>
