<template>
  <section class="rm">
    <header class="intro">
      <h1 class="brand">Roadmap Arsitektur 2026–2030</h1>
      <p class="intro__sub">Fase E (Opportunities and Solutions) dan F (Migration Planning) — Kemhan RI</p>
      <nav class="toc" aria-label="Isi halaman">
        <a href="#roadmap">Roadmap</a>
        <a href="#tahap">Tahap migrasi</a>
        <a href="#paket">Paket pekerjaan</a>
        <a href="#ketergantungan">Ketergantungan</a>
      </nav>
    </header>

    <p v-if="loadErr" class="state state--error">
      Gagal memuat data. Coba muat ulang halaman, atau login kembali bila sesi berakhir.
    </p>
    <p v-else-if="!data" class="state">Memuat roadmap…</p>

    <template v-else>
      <!-- 1. Roadmap arsitektur (IV.7.6) -->
      <section id="roadmap" class="blok">
        <h2 class="blok__t"><span class="no">{{ data.roadmap.no }}</span>{{ data.roadmap.title }}</h2>
        <PhaseBlocks :blocks="data.roadmap.blocks" />
      </section>

      <!-- 2. Tahap migrasi (Tabel IV.35) + arsitektur transisi (Tabel IV.31) -->
      <section id="tahap" class="blok">
        <h2 class="blok__t"><span class="no">IV.8.4</span>Tahap migrasi dan arsitektur transisi</h2>
        <p class="blok__src">Disusun dari Tabel IV.35 dan Tabel IV.31.</p>
        <ol class="tahap">
          <li v-for="(t, i) in data.tahap" :key="t.nama" class="tahap__i">
            <div class="tahap__head">
              <span class="tahap__n">{{ i + 1 }}</span>
              <div>
                <p class="tahap__nama">{{ t.nama }}</p>
                <p class="tahap__per">{{ t.periode }}</p>
              </div>
            </div>
            <dl class="tahap__dl">
              <dt>Fokus paket pekerjaan</dt>
              <dd>{{ t.fokus }}</dd>
              <dt>Titik keputusan</dt>
              <dd>{{ t.keputusan }}</dd>
            </dl>
            <details v-if="t.transisi.length" class="tahap__tr">
              <summary>{{ t.kolomTransisi }}</summary>
              <dl>
                <template v-for="d in t.transisi" :key="d.domain">
                  <dt>{{ d.domain }}</dt>
                  <dd>{{ d.isi }}</dd>
                </template>
              </dl>
            </details>
          </li>
        </ol>
      </section>

      <!-- 3. Paket pekerjaan (Tabel IV.28–IV.30, IV.33, IV.34) -->
      <section id="paket" class="blok">
        <h2 class="blok__t"><span class="no">IV.7.3</span>Paket pekerjaan</h2>
        <p class="blok__src">Disusun dari Tabel IV.28, IV.29, IV.30, IV.33, dan IV.34.</p>

        <div class="filter" role="toolbar" aria-label="Saring dan urutkan paket pekerjaan">
          <div class="seg">
            <button
              v-for="f in FILTER"
              :key="f.id"
              type="button"
              :class="{ on: saring === f.id }"
              :aria-pressed="saring === f.id"
              @click="saring = f.id"
            >
              {{ f.label }}
            </button>
          </div>
          <div class="seg">
            <button type="button" :class="{ on: urut === 'kode' }" :aria-pressed="urut === 'kode'" @click="urut = 'kode'">Urut kode</button>
            <button type="button" :class="{ on: urut === 'skor' }" :aria-pressed="urut === 'skor'" @click="urut = 'skor'">Urut prioritas</button>
          </div>
        </div>

        <div class="wp-grid">
          <article v-for="w in paket" :key="w.kode" class="wp" :class="'wp--p' + w.prioritas">
            <header class="wp__head">
              <span class="wp__kode">{{ w.kode }}</span>
              <span class="wp__prio">Prioritas {{ w.prioritas }}</span>
              <span v-if="w.skor" class="wp__skor" :title="'Skor total ' + w.skor.total">Skor {{ w.skor.total }}</span>
            </header>
            <h3 class="wp__nama">{{ w.nama }}</h3>
            <p class="wp__pj"><span>Penanggung jawab</span>{{ w.pj }}</p>

            <p class="wp__k">Inisiatif utama</p>
            <ul class="wp__ul">
              <li v-for="x in w.inisiatif" :key="x">{{ kapital(x) }}</li>
            </ul>

            <template v-if="w.abb.length">
              <p class="wp__k">ABB → SBB</p>
              <ul class="wp__ul wp__ul--abb">
                <li v-for="a in w.abb" :key="a.abb">
                  <strong :class="{ 'abb-tip': keteranganAbb(kodeAbb(a.abb)) }" :title="keteranganAbb(kodeAbb(a.abb))">{{ a.abb }}</strong>
                  → {{ tanpaRujukan(a.sbb) }}
                </li>
              </ul>
            </template>

            <p class="wp__k">Tujuan strategis</p>
            <ul class="wp__ul wp__ul--tj">
              <li v-for="t in w.tujuan" :key="t.no"><span class="tj">{{ t.no }}</span>{{ t.teks }}</li>
            </ul>

            <details class="wp__more">
              <summary>Kesiapan, risiko, dan skor</summary>
              <dl>
                <dt>Faktor kesiapan penentu</dt>
                <dd>{{ w.kesiapan }}</dd>
                <dt>Risiko utama</dt>
                <dd>{{ w.risiko }}</dd>
                <dt>Mitigasi</dt>
                <dd>{{ w.mitigasi }}</dd>
                <dt>Sarana penyampaian · kelas biaya</dt>
                <dd>{{ w.sarana }} · {{ w.biaya }}</dd>
              </dl>
              <table v-if="w.skor" class="skor">
                <thead>
                  <tr><th>Manfaat</th><th>Biaya</th><th>Kesiapan</th><th>Ketergantungan</th><th>Total</th></tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{{ w.skor.manfaat }}</td><td>{{ w.skor.biaya }}</td><td>{{ w.skor.kesiapan }}</td>
                    <td>{{ w.skor.ketergantungan }}</td><td><strong>{{ w.skor.total }}</strong></td>
                  </tr>
                </tbody>
              </table>
            </details>
          </article>
        </div>
        <p v-if="!paket.length" class="state">Tidak ada paket pada prioritas ini.</p>

        <details class="metode">
          <summary>Cara menentukan prioritas (IV.8.3)</summary>
          <PhaseBlocks :blocks="data.prioritasTeks" />
        </details>
      </section>

      <!-- 4. Ketergantungan (Gambar IV.14) -->
      <section id="ketergantungan" class="blok">
        <h2 class="blok__t"><span class="no">IV.7.3</span>Ketergantungan paket pekerjaan</h2>
        <PhaseBlocks :blocks="data.ketergantungan.blocks" />
      </section>

      <p class="kembali">
        <router-link :to="{ path: '/arsitektur', query: { fase: 'e' } }">Baca Fase E dan F selengkapnya di halaman Arsitektur →</router-link>
      </p>
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import PhaseBlocks from '@/components/PhaseBlocks.vue';
import { keteranganAbb } from '@/data/dera/abb.js';

const data = ref(null);
const loadErr = ref(false);
onMounted(async () => {
  try {
    const r = await fetch('/api/roadmap', { credentials: 'same-origin' });
    if (!r.ok) throw new Error('gagal');
    data.value = await r.json();
  } catch {
    loadErr.value = true;
  }
});

const FILTER = [
  { id: 'semua', label: 'Semua' },
  { id: 'I', label: 'Prioritas I' },
  { id: 'II', label: 'Prioritas II' },
  { id: 'III', label: 'Prioritas III' },
];
const saring = ref('semua');
const urut = ref('kode');

const ROMAWI = { I: 1, II: 2, III: 3 };
const paket = computed(() => {
  const list = ((data.value && data.value.wp) || []).filter((w) => saring.value === 'semua' || w.prioritas === saring.value);
  return [...list].sort((a, b) => {
    if (urut.value === 'skor') {
      const p = (ROMAWI[a.prioritas] || 9) - (ROMAWI[b.prioritas] || 9);
      if (p) return p;
      const s = Number(b.skor?.total || 0) - Number(a.skor?.total || 0);
      if (s) return s;
    }
    return a.kode.localeCompare(b.kode);
  });
});

const kodeAbb = (s) => (/ABB-\d{2}/.exec(s || '') || [''])[0];
const kapital = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const tanpaRujukan = (s) => (s || '').replace(/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, '');
</script>

<style scoped>
.rm {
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
.intro { text-align: center; padding: 0.5rem 0 1.5rem; }
.brand { margin: 0; font-size: clamp(1.6rem, 4.2vw, 2.6rem); font-weight: 800; letter-spacing: -0.02em; line-height: 1.08; }
.intro__sub { margin: 0.5rem 0 0.9rem; color: var(--muted); }
.toc { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; }
.toc a {
  padding: 0.3rem 0.8rem; border-radius: 999px; border: 1px solid var(--line); background: #fff;
  color: var(--ink); text-decoration: none; font-size: 0.86rem; font-weight: 600;
}
.toc a:hover { border-color: var(--gold); color: var(--ember); }

.state { text-align: center; color: var(--muted); padding: 2rem 0; }
.state--error { color: #b23b3b; }

.blok { scroll-margin-top: 1rem; margin: 0 0 3rem; }
.blok__t { font-size: 1.4rem; margin: 0 0 0.3rem; padding-bottom: 0.45rem; border-bottom: 2px solid var(--line); letter-spacing: -0.01em; }
.blok__src { margin: 0.4rem 0 1rem; font-size: 0.82rem; color: var(--muted); }
.no { color: var(--gold); font-weight: 800; margin-right: 0.6rem; }

/* ---- tahap ---- */
.tahap { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; counter-reset: none; }
.tahap__i { background: #fff; border: 1px solid var(--line); border-radius: 14px; padding: 1rem 1.1rem; display: grid; gap: 0.6rem; align-content: start; }
.tahap__i:nth-child(1) { border-top: 5px solid #4a7fd1; }
.tahap__i:nth-child(2) { border-top: 5px solid #2f5fb0; }
.tahap__i:nth-child(3) { border-top: 5px solid #17213a; }
.tahap__head { display: flex; gap: 0.7rem; align-items: center; }
.tahap__n { flex: none; width: 2rem; height: 2rem; border-radius: 50%; display: grid; place-items: center; background: var(--ink); color: var(--gold-soft); font-weight: 800; }
.tahap__nama { margin: 0; font-weight: 800; line-height: 1.25; }
.tahap__per { margin: 0.1rem 0 0; font-size: 0.85rem; color: var(--ember); font-weight: 700; }
.tahap__dl, .tahap__tr dl { margin: 0; }
.tahap dt { font-size: 0.75rem; font-weight: 700; color: var(--muted); margin-top: 0.3rem; }
.tahap dd { margin: 0.1rem 0 0; font-size: 0.9rem; color: var(--ink-soft); line-height: 1.5; }
.tahap__tr summary { cursor: pointer; font-size: 0.86rem; font-weight: 700; color: var(--gold); }

/* ---- filter ---- */
.filter { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.6rem; margin: 0 0 1rem; }
.seg { display: inline-flex; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; background: #fff; }
.seg button { font: inherit; font-size: 0.86rem; font-weight: 600; border: 0; background: none; padding: 0.45rem 0.85rem; cursor: pointer; color: var(--ink-soft); }
.seg button + button { border-left: 1px solid var(--line); }
.seg button.on { background: var(--ink); color: #fff; }
.seg button:focus-visible { outline: 3px solid var(--ember); outline-offset: -3px; }

/* ---- kartu paket ---- */
.wp-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
.wp { background: #fff; border: 1px solid var(--line); border-radius: 14px; padding: 1rem 1.15rem 0.9rem; border-left: 6px solid #9aa3b5; }
.wp--pI { border-left-color: var(--ember); }
.wp--pII { border-left-color: var(--gold); }
.wp--pIII { border-left-color: #9aa3b5; }
.wp__head { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
.wp__kode { font-weight: 900; color: var(--ink); letter-spacing: 0.02em; }
.wp__prio { font-size: 0.76rem; font-weight: 800; padding: 0.15rem 0.55rem; border-radius: 999px; background: #f3f5f8; color: var(--ink-soft); }
.wp--pI .wp__prio { background: #fff1e6; color: #b84c00; }
.wp--pII .wp__prio { background: #fff8e6; color: #8a5f0a; }
.wp__skor { margin-left: auto; font-size: 0.8rem; font-weight: 700; color: var(--muted); }
.wp__nama { margin: 0.45rem 0 0.35rem; font-size: 1.1rem; line-height: 1.3; }
.wp__pj { margin: 0 0 0.6rem; font-size: 0.86rem; color: var(--ink-soft); line-height: 1.45; }
.wp__pj span { display: block; font-size: 0.74rem; font-weight: 700; color: var(--muted); }
.wp__k { margin: 0.6rem 0 0.2rem; font-size: 0.74rem; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: var(--gold); }
.wp__ul { margin: 0; padding-left: 1.1rem; font-size: 0.9rem; color: var(--ink-soft); line-height: 1.5; }
.wp__ul--abb { list-style: none; padding-left: 0; }
.wp__ul--abb li { margin-bottom: 0.2rem; }
.wp__ul--abb strong { color: var(--ink); }
.abb-tip { cursor: help; text-decoration: underline dotted #c68a12; text-underline-offset: 3px; }
.wp__ul--tj { list-style: none; padding-left: 0; }
.wp__ul--tj li { display: flex; gap: 0.45rem; margin-bottom: 0.2rem; }
.tj { flex: none; width: 1.35rem; height: 1.35rem; border-radius: 50%; display: grid; place-items: center; font-size: 0.74rem; font-weight: 800; background: var(--ink); color: var(--gold-soft); margin-top: 0.05rem; }
.wp__more { margin-top: 0.7rem; border-top: 1px dashed var(--line); padding-top: 0.55rem; }
.wp__more summary { cursor: pointer; font-size: 0.86rem; font-weight: 700; color: var(--ember); }
.wp__more dl { margin: 0.4rem 0 0; }
.wp__more dt { font-size: 0.74rem; font-weight: 700; color: var(--muted); margin-top: 0.35rem; }
.wp__more dd { margin: 0.1rem 0 0; font-size: 0.88rem; color: var(--ink-soft); line-height: 1.5; }
.skor { width: 100%; margin-top: 0.7rem; border-collapse: collapse; font-size: 0.82rem; text-align: center; }
.skor th { background: #f0eee8; padding: 0.35rem 0.3rem; font-weight: 700; }
.skor td { padding: 0.35rem 0.3rem; border-top: 1px solid var(--line); }

.metode { margin-top: 1.2rem; background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 0.8rem 1.1rem; }
.metode summary { cursor: pointer; font-weight: 700; color: var(--ink); }
.metode[open] summary { margin-bottom: 0.8rem; }

.kembali { text-align: center; margin: 0; }
.kembali a { color: var(--ember); font-weight: 700; text-decoration: none; }
.kembali a:hover { text-decoration: underline; }

@media (max-width: 960px) {
  .tahap { grid-template-columns: 1fr; }
  .wp-grid { grid-template-columns: 1fr; }
}
</style>
