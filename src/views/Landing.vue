<template>
  <section class="dera">
    <!-- ================= HERO ================= -->
    <header class="hero">
      <p class="hero__kicker">Defense Enterprise Reference Architecture</p>
      <h1 class="hero__title">
        <button type="button" class="hero__btn" @click="pilih(null)">DERA</button>
      </h1>
      <p class="hero__sub">Arsitektur referensi pertahanan berbasis C6ISR</p>
      <p class="hero__c6"><abbr title="C6ISR">C6ISR</abbr>: {{ dera.c6isr }}</p>
      <p class="hero__lead">{{ dera.hero }}</p>

      <ul class="stats" aria-label="Isi DERA dalam angka">
        <li v-for="s in stats" :key="s.id">
          <button type="button" class="stat" @click="pilih(s.id)">
            <span class="stat__n">{{ s.n }}</span>
            <span class="stat__l">{{ s.label }}</span>
          </button>
        </li>
      </ul>
    </header>

    <!-- ================= STRUKTUR (interaktif) ================= -->
    <section class="peta" aria-labelledby="peta-judul">
      <div class="peta__head">
        <h2 id="peta-judul">Struktur DERA</h2>
        <p>Klik lapis atau komponen untuk membaca isinya.</p>
      </div>
      <StrukturDera :active="aktifId" :nomor="nomor" @select="pilih" />
      <p class="peta__cap">
        Versi interaktif Gambar III.2 Struktur DERA ·
        <a :href="FIG_III2" target="_blank" rel="noopener">lihat gambar asli ↗</a>
      </p>
    </section>

    <!-- ================= PANEL ISI ================= -->
    <article ref="panelEl" class="panel" aria-live="polite">
      <!-- awal: penjelasan struktur -->
      <template v-if="!aktif">
        <p class="crumb">Bab III · Rancangan DERA</p>
        <h2 class="panel__title"><span class="no">{{ dera.struktur.no }}</span>{{ dera.struktur.title }}</h2>
        <PhaseBlocks :blocks="strukturTanpaGambar" />
      </template>

      <!-- lapis -->
      <template v-else-if="aktif.kind === 'lapis'">
        <p class="crumb">Struktur DERA › {{ aktif.data.judul }}</p>
        <h2 class="panel__title"><span class="no">{{ aktif.data.no }}</span>{{ aktif.data.judul }}</h2>
        <PhaseBlocks :blocks="aktif.data.intro" />
        <div class="kartu">
          <button v-for="k in aktif.data.komponen" :key="k.id" type="button" class="kartu__i" @click="pilih(k.id)">
            <span class="kartu__no">{{ k.no }}</span>
            <span class="kartu__t">{{ k.title }}</span>
            <span class="kartu__go">Baca →</span>
          </button>
        </div>
      </template>

      <!-- komponen / bagian terkait -->
      <template v-else>
        <p class="crumb">
          <button v-if="aktif.lapis" type="button" class="crumb__btn" @click="pilih(aktif.lapis.id)">{{ aktif.lapis.judul }}</button>
          <span v-else>Bagian terkait</span>
          › {{ aktif.data.label }}
        </p>
        <h2 class="panel__title"><span class="no">{{ aktif.data.no }}</span>{{ aktif.data.title }}</h2>
        <PhaseBlocks :blocks="aktif.data.blocks" />
        <SectionTree v-for="s in aktif.data.subsections || []" :key="s.no" :sec="s" />

        <nav class="nav" aria-label="Navigasi komponen">
          <button v-if="sebelum" type="button" class="nav__b" @click="pilih(sebelum.id)">
            <span class="nav__k">← Sebelumnya</span><span class="nav__t">{{ sebelum.label }}</span>
          </button>
          <span v-else />
          <button v-if="sesudah" type="button" class="nav__b nav__b--next" @click="pilih(sesudah.id)">
            <span class="nav__k">Berikutnya →</span><span class="nav__t">{{ sesudah.label }}</span>
          </button>
        </nav>
      </template>
    </article>

    <!-- ================= PENERAPAN (terkunci) ================= -->
    <section class="lanjut" aria-labelledby="lanjut-judul">
      <h2 id="lanjut-judul">Penerapan DERA pada Kemhan RI</h2>
      <p class="lanjut__lead">
        Demonstrasi DERA pada Kementerian Pertahanan RI (Bab IV tesis).
        <span v-if="!authenticated">Bagian ini memerlukan login.</span>
      </p>
      <div class="lanjut__grid">
        <router-link v-for="c in CTA" :key="c.to" :to="c.to" class="cta">
          <span class="cta__k">{{ c.kicker }}</span>
          <span class="cta__t">{{ c.title }}</span>
          <span class="cta__d">{{ c.desc }}</span>
          <span class="cta__go">{{ authenticated ? 'Buka →' : '🔒 Masuk untuk membuka' }}</span>
        </router-link>
      </div>
    </section>
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import dera from '@/data/dera/dera.json';
import PhaseBlocks from '@/components/PhaseBlocks.vue';
import SectionTree from '@/components/SectionTree.vue';
import StrukturDera from '@/components/StrukturDera.vue';
import { useAuth } from '@/data/auth/useAuth.js';

const route = useRoute();
const router = useRouter();
const { authenticated, ensureChecked } = useAuth();

const FIG_III2 = '/api/assets/gambar-iii-2-struktur-dera';

const CTA = [
  {
    to: '/arsitektur',
    kicker: 'TOGAF ADM · Preliminary–F',
    title: 'Arsitektur Kemhan RI',
    desc: 'Penerapan DERA pada setiap fase ADM: visi, arsitektur bisnis, data, aplikasi, teknologi, dan rencana migrasi.',
  },
  {
    to: '/roadmap',
    kicker: '2026–2030',
    title: 'Roadmap Arsitektur',
    desc: 'Tujuh paket pekerjaan, prioritas, arsitektur transisi, dan tahap migrasi.',
  },
  {
    to: '/tpt-c6isr',
    kicker: 'Prototipe ABB-04',
    title: 'TPT C6ISR',
    desc: 'Tampilan pemantauan terpusat dan simulasi siklus C6ISR pada skenario fiktif.',
  },
];

// ---- indeks seluruh isi DERA ----
const indeks = new Map();
for (const l of dera.lapis) {
  indeks.set(l.id, { kind: 'lapis', data: l });
  for (const k of l.komponen) indeks.set(k.id, { kind: 'komponen', data: k, lapis: l });
}
for (const p of dera.penghubung) indeks.set(p.id, { kind: 'terkait', data: p, lapis: null });

const nomor = Object.fromEntries([...indeks].filter(([, v]) => v.kind !== 'lapis').map(([id, v]) => [id, v.data.no]));

// urutan baca mengikuti naskah: III.1, III.2.4, III.3, III.4, III.5
const URUT = ['kebutuhan', 'metamodel', ...dera.lapis.flatMap((l) => l.komponen.map((k) => k.id))];

// ---- angka ringkas (dihitung dari tabel tesis) ----
function barisTabel(no) {
  let n = 0;
  const cari = (x) => {
    if (Array.isArray(x)) x.forEach(cari);
    else if (x && typeof x === 'object') {
      if (x.t === 'table' && x.no === no) n = x.rows.length;
      Object.values(x).forEach(cari);
    }
  };
  cari(dera);
  return n;
}
const stats = [
  { id: 'kebutuhan', n: barisTabel('III.2'), label: 'kebutuhan (KR)' },
  { id: 'prinsip', n: barisTabel('III.9'), label: 'prinsip arsitektur' },
  { id: 'crm', n: barisTabel('III.11'), label: 'lapis CRM' },
  { id: 'model', n: ['bra', 'dra', 'ara', 'tra'].filter((k) => indeks.has(k)).length, label: 'arsitektur domain' },
  { id: 'pola', n: barisTabel('III.16'), label: 'pola lintas domain' },
  { id: 'abb', n: barisTabel('III.20'), label: 'building blocks (ABB)' },
];

// ---- pilihan aktif (disinkronkan dengan ?k= agar bisa ditautkan) ----
const aktifId = ref(null);
const aktif = computed(() => (aktifId.value ? indeks.get(aktifId.value) || null : null));
const strukturTanpaGambar = dera.struktur.blocks.filter((b) => b.t !== 'fig');

const posisi = computed(() => URUT.indexOf(aktifId.value));
const label = (id) => indeks.get(id).data.label;
const sebelum = computed(() => (posisi.value > 0 ? { id: URUT[posisi.value - 1], label: label(URUT[posisi.value - 1]) } : null));
const sesudah = computed(() =>
  posisi.value >= 0 && posisi.value < URUT.length - 1 ? { id: URUT[posisi.value + 1], label: label(URUT[posisi.value + 1]) } : null
);

const panelEl = ref(null);
function pilih(id) {
  const k = id && indeks.has(id) ? id : null;
  router.replace({ query: k ? { k } : {} });
}
watch(
  () => route.query.k,
  async (k, lama) => {
    aktifId.value = typeof k === 'string' && indeks.has(k) ? k : null;
    if (aktifId.value && k !== lama) {
      await nextTick();
      panelEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  },
  { immediate: true }
);

onMounted(async () => {
  ensureChecked();
  // dibuka dari tautan (mis. /?k=crm dari halaman Arsitektur): langsung ke isinya
  if (aktifId.value) {
    await nextTick();
    panelEl.value?.scrollIntoView({ block: 'start' });
  }
});
</script>

<style scoped>
.dera {
  --ink: #17213a;
  --ink-soft: #454f6b;
  --muted: #6b7488;
  --gold: #c68a12;
  --gold-soft: #f8ce45;
  --ember: #fa6800;
  --line: #e2e5ea;
  max-width: 1140px;
  margin: 0 auto;
  padding: 0 1.25rem 4rem;
  color: var(--ink);
}

/* ---- hero ---- */
.hero { text-align: center; padding: 0.5rem 0 2.2rem; }
.hero__kicker { margin: 0; font-size: 0.82rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--gold); }
.hero__title { margin: 0.2rem 0 0; }
.hero__btn {
  font: inherit;
  border: 0;
  background: none;
  cursor: pointer;
  padding: 0;
  color: var(--ink);
  font-size: clamp(2.6rem, 8vw, 4.4rem);
  font-weight: 900;
  letter-spacing: 0.06em;
  line-height: 1;
}
.hero__btn:hover { color: var(--ember); }
.hero__sub { margin: 0.5rem 0 0.4rem; font-size: clamp(1.05rem, 2.4vw, 1.35rem); font-weight: 700; color: var(--ink-soft); }
.hero__c6 { margin: 0 auto 1.1rem; max-width: 70ch; font-size: 0.84rem; color: var(--muted); }
.hero__c6 abbr { text-decoration: none; font-weight: 700; color: var(--ink); }
.hero__lead { margin: 0 auto; max-width: 74ch; line-height: 1.72; color: var(--ink-soft); font-size: 1.02rem; }

.stats {
  list-style: none;
  padding: 0;
  margin: 1.6rem auto 0;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0.6rem;
  max-width: 900px;
}
.stat {
  width: 100%;
  font: inherit;
  cursor: pointer;
  background: #ffffff;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 0.7rem 0.4rem;
  display: grid;
  gap: 0.15rem;
  transition: border-color 0.15s ease, transform 0.15s ease;
}
.stat:hover { border-color: var(--gold); transform: translateY(-2px); }
.stat:focus-visible { outline: 3px solid var(--ember); outline-offset: 2px; }
.stat__n { font-size: 1.7rem; font-weight: 900; color: var(--ink); line-height: 1.1; }
.stat__l { font-size: 0.78rem; color: var(--muted); font-weight: 600; }

/* ---- peta struktur ---- */
.peta { margin: 0.5rem 0 2rem; }
.peta__head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.5rem; max-width: 980px; margin: 0 auto 0.8rem; }
.peta__head h2 { margin: 0; font-size: 1.45rem; letter-spacing: -0.01em; }
.peta__head p { margin: 0; color: var(--ember); font-weight: 600; font-size: 0.9rem; }
.peta__cap { text-align: center; font-size: 0.84rem; color: var(--muted); margin: 0.7rem 0 0; }
.peta__cap a { color: var(--gold); font-weight: 600; text-decoration: none; }
.peta__cap a:hover { text-decoration: underline; }

/* ---- panel isi ---- */
.panel {
  scroll-margin-top: 1rem;
  background: #ffffff;
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 1.6rem clamp(1rem, 3vw, 2.4rem) 1.8rem;
  box-shadow: 0 8px 30px rgba(23, 33, 58, 0.05);
}
.crumb { margin: 0 0 0.35rem; font-size: 0.8rem; font-weight: 700; letter-spacing: 0.04em; color: var(--muted); }
.crumb__btn { font: inherit; border: 0; background: none; padding: 0; color: var(--gold); cursor: pointer; }
.crumb__btn:hover { text-decoration: underline; }
.panel__title { margin: 0 0 1.2rem; font-size: clamp(1.35rem, 3.4vw, 1.85rem); letter-spacing: -0.015em; line-height: 1.2; }
.no { color: var(--gold); font-weight: 800; margin-right: 0.6rem; }

.kartu { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 0.75rem; margin-top: 1.2rem; }
.kartu__i {
  font: inherit;
  text-align: left;
  cursor: pointer;
  background: #ffffff;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 0.9rem 1rem;
  display: grid;
  gap: 0.3rem;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
}
.kartu__i:hover { border-color: var(--gold); box-shadow: 0 6px 18px rgba(23, 33, 58, 0.08); transform: translateY(-2px); }
.kartu__no { font-size: 0.75rem; font-weight: 800; color: var(--gold); }
.kartu__t { font-weight: 700; color: var(--ink); line-height: 1.3; }
.kartu__go { font-size: 0.82rem; font-weight: 600; color: var(--ember); }

.nav { display: flex; justify-content: space-between; gap: 1rem; margin-top: 2rem; padding-top: 1.2rem; border-top: 1px solid var(--line); }
.nav__b {
  font: inherit;
  cursor: pointer;
  background: #faf9f6;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 0.6rem 0.9rem;
  display: grid;
  gap: 0.15rem;
  text-align: left;
  max-width: 48%;
}
.nav__b--next { text-align: right; margin-left: auto; }
.nav__b:hover { border-color: var(--gold); }
.nav__k { font-size: 0.78rem; font-weight: 700; color: var(--ember); }
.nav__t { font-weight: 700; color: var(--ink); font-size: 0.92rem; }

/* ---- penerapan ---- */
.lanjut { margin-top: 3rem; }
.lanjut h2 { margin: 0 0 0.3rem; font-size: 1.45rem; }
.lanjut__lead { margin: 0 0 1.1rem; color: var(--muted); }
.lanjut__grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; }
.cta {
  display: grid;
  gap: 0.35rem;
  align-content: start;
  text-decoration: none;
  color: var(--ink);
  background: var(--ink);
  border-radius: 14px;
  padding: 1.15rem 1.2rem;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.cta:hover { transform: translateY(-3px); box-shadow: 0 10px 26px rgba(23, 33, 58, 0.25); }
.cta__k { font-size: 0.74rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--gold-soft); }
.cta__t { font-size: 1.2rem; font-weight: 800; color: #ffffff; }
.cta__d { font-size: 0.9rem; line-height: 1.5; color: rgba(255, 255, 255, 0.78); }
.cta__go { margin-top: 0.4rem; font-size: 0.86rem; font-weight: 700; color: #ffb27a; }

@media (max-width: 900px) {
  .stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .lanjut__grid { grid-template-columns: 1fr; }
}
@media (max-width: 480px) {
  .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .nav { flex-direction: column; }
  .nav__b { max-width: none; }
}
@media (prefers-reduced-motion: reduce) {
  .stat, .kartu__i, .cta { transition: none; }
}
</style>
