<template>
  <section class="arsi">
    <header class="intro">
      <h1 class="brand">
        <button type="button" class="brand-btn" @click="pilih(null)">Arsitektur Kemhan RI</button>
      </h1>
      <p class="intro__sub">Penerapan DERA melalui TOGAF ADM pada Kementerian Pertahanan RI (Bab IV)</p>
    </header>

    <p v-if="loadErr" class="state state--error">
      Gagal memuat data. Coba muat ulang halaman, atau login kembali bila sesi berakhir.
    </p>
    <p v-else-if="!data" class="state">Memuat data arsitektur…</p>

    <div v-else class="layout">
      <!-- roda ADM -->
      <aside class="wheel-col">
        <div class="wheel-sticky">
          <AdmWheel :active="aktifId" :dim="LUAR_LINGKUP" @select="pilih">
            Klik fase untuk membaca penerapannya.<br />
            Fase G dan H (redup) berada di luar lingkup penerapan.
          </AdmWheel>
        </div>
      </aside>

      <!-- isi -->
      <div ref="contentEl" class="content">
        <!-- tampilan awal: IV.1 -->
        <template v-if="!aktif">
          <p class="lead">Klik salah satu fase pada roda ADM untuk membaca penerapan DERA pada fase tersebut.</p>
          <SectionTree :sec="data.overview" />
        </template>

        <template v-else>
          <h2 class="phase-title">
            <span class="tag" :class="{ 'tag--dim': luarLingkup }">{{ aktif.letter }}</span>
            <span>
              {{ aktif.title }}
              <span v-if="aktif.no" class="phase-no">{{ aktif.no }}</span>
            </span>
          </h2>

          <!-- masukan dari DERA (Tabel III.23) dan ringkasan penerapan (Tabel IV.1) -->
          <aside class="dera-in" aria-label="Masukan dari DERA">
            <p class="dera-in__k">Masukan dari DERA</p>
            <div class="dera-in__grid" :class="{ 'dera-in__grid--1': !aktif.ringkas }">
              <dl v-if="panduan">
                <p class="dera-in__h">Panduan DERA <span>Tabel III.23</span></p>
                <dt>Komponen DERA</dt>
                <dd>{{ panduan.komponen }}</dd>
                <dt>Pemanfaatan</dt>
                <dd>{{ panduan.pemanfaatan }}</dd>
              </dl>
              <dl v-if="aktif.ringkas">
                <p class="dera-in__h">Penerapan pada Kemhan RI <span>Tabel IV.1</span></p>
                <dt>Komponen yang digunakan</dt>
                <dd>{{ aktif.ringkas.komponen }}</dd>
                <dt>Keluaran utama</dt>
                <dd>{{ aktif.ringkas.keluaran }}</dd>
              </dl>
            </div>
            <p v-if="tautan.length" class="dera-in__links">
              <span>Baca di DERA:</span>
              <router-link v-for="t in tautan" :key="t.id" :to="{ path: '/', query: { k: t.id } }" class="chip">
                {{ t.label }} <span class="chip__no">{{ t.no }}</span>
              </router-link>
            </p>
          </aside>

          <!-- G dan H: tidak dilaksanakan; RM: tidak punya subbab sendiri -->
          <p v-if="luarLingkup" class="note"><strong>Lingkup penerapan (IV.1).</strong> {{ data.luarLingkup }}</p>
          <p v-else-if="aktif.id === 'rm'" class="note">
            Bab IV tidak memuat subbab khusus untuk fase ini; panduannya ada pada DERA (lihat tautan di atas).
          </p>

          <template v-else>
            <PhaseBlocks :blocks="aktif.intro || []" />

            <!-- Fase C: dua sub-domain -->
            <template v-if="aktif.subDomains">
              <div class="subchoice" role="tablist" aria-label="Sub-domain Fase C">
                <button
                  v-for="s in aktif.subDomains"
                  :key="s.id"
                  type="button"
                  role="tab"
                  class="subcard"
                  :class="{ active: s.id === subAktifId }"
                  :aria-selected="s.id === subAktifId"
                  @click="subAktifId = s.id"
                >
                  <span class="subcard-no">{{ s.no }}</span>
                  <span class="subcard-title">{{ s.title }}</span>
                  <span class="subcard-go">{{ s.id === subAktifId ? 'Sedang dibaca' : 'Baca →' }}</span>
                </button>
              </div>
              <template v-if="subAktif">
                <h3 class="sub-title"><span class="phase-no">{{ subAktif.no }}</span> {{ subAktif.title }}</h3>
                <PhaseBlocks :blocks="subAktif.intro || []" />
                <SectionTree v-for="sec in subAktif.sections" :key="sec.no" :sec="sec" />
              </template>
            </template>

            <SectionTree v-for="sec in aktif.sections || []" :key="sec.no" :sec="sec" />

            <nav class="nav" aria-label="Navigasi fase">
              <button v-if="sebelum" type="button" class="nav__b" @click="pilih(sebelum.id)">
                <span class="nav__k">← Fase sebelumnya</span><span class="nav__t">{{ sebelum.letter }}. {{ sebelum.title }}</span>
              </button>
              <span v-else />
              <button v-if="sesudah" type="button" class="nav__b nav__b--next" @click="pilih(sesudah.id)">
                <span class="nav__k">Fase berikutnya →</span><span class="nav__t">{{ sesudah.letter }}. {{ sesudah.title }}</span>
              </button>
            </nav>
          </template>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AdmWheel from '@/components/AdmWheel.vue';
import PhaseBlocks from '@/components/PhaseBlocks.vue';
import SectionTree from '@/components/SectionTree.vue';
import dera from '@/data/dera/dera.json';

const route = useRoute();
const router = useRouter();

// Fase yang tidak dilaksanakan pada penerapan (IV.1 butir 2)
const LUAR_LINGKUP = ['g', 'h'];

// Fase tanpa subbab Bab IV: isinya hanya panduan DERA
const FASE_LAIN = {
  g: { id: 'g', letter: 'G', title: 'Implementation Governance' },
  h: { id: 'h', letter: 'H', title: 'Architecture Change Management' },
  rm: { id: 'rm', letter: 'RM', title: 'Requirements Management' },
};

// Komponen DERA yang dirujuk Tabel III.23 untuk tiap fase -> tautan ke halaman DERA
const BACA = {
  preliminary: ['prinsip', 'kosakata', 'metamodel', 'aspek'],
  a: ['tujuan', 'crm', 'kebutuhan'],
  b: ['bra', 'crm'],
  c: ['dra', 'ara'],
  d: ['tra', 'pola'],
  e: ['pola', 'abb'],
  f: ['crm', 'adopsi'],
  g: ['kesesuaian'],
  h: ['adopsi'],
  rm: ['kebutuhan'],
};
const komponenDera = new Map();
for (const l of dera.lapis) for (const k of l.komponen) komponenDera.set(k.id, k);
for (const p of dera.penghubung) komponenDera.set(p.id, p);

// ---- data Bab IV (terkunci) ----
const data = ref(null);
const loadErr = ref(false);
onMounted(async () => {
  try {
    const r = await fetch('/api/arsitektur', { credentials: 'same-origin' });
    if (!r.ok) throw new Error('gagal');
    data.value = await r.json();
  } catch {
    loadErr.value = true;
  }
});

const URUT = ['preliminary', 'a', 'b', 'c', 'd', 'e', 'f'];
const fase = computed(() => {
  const m = new Map();
  for (const p of (data.value && data.value.phases) || []) m.set(p.id, p);
  for (const [id, p] of Object.entries(FASE_LAIN)) m.set(id, p);
  return m;
});

// ---- pilihan aktif (disinkronkan dengan ?fase=) ----
const aktifId = ref(null);
const subAktifId = ref(null);
const aktif = computed(() => (aktifId.value ? fase.value.get(aktifId.value) || null : null));
const subAktif = computed(() => (aktif.value?.subDomains || []).find((s) => s.id === subAktifId.value) || null);
const luarLingkup = computed(() => LUAR_LINGKUP.includes(aktifId.value));
const panduan = computed(() => (aktifId.value ? dera.adm[aktifId.value] : null));
const tautan = computed(() =>
  (BACA[aktifId.value] || []).filter((id) => komponenDera.has(id)).map((id) => ({ id, ...komponenDera.get(id) }))
);

const pos = computed(() => URUT.indexOf(aktifId.value));
const sebelum = computed(() => (pos.value > 0 ? fase.value.get(URUT[pos.value - 1]) : null));
const sesudah = computed(() => (pos.value >= 0 && pos.value < URUT.length - 1 ? fase.value.get(URUT[pos.value + 1]) : null));

const contentEl = ref(null);
function pilih(id) {
  router.replace({ query: id ? { fase: id } : {} });
}
watch(
  () => [route.query.fase, data.value],
  async ([f], lama) => {
    const id = typeof f === 'string' && fase.value.has(f) ? f : null;
    const berubah = id !== aktifId.value;
    aktifId.value = id;
    if (berubah) {
      const sd = (fase.value.get(id) || {}).subDomains;
      subAktifId.value = sd && sd.length ? sd[0].id : null;
    }
    if (berubah && id && lama) {
      await nextTick();
      contentEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  },
  { immediate: true }
);
</script>

<style scoped>
.arsi {
  --ink: #17213a;
  --ink-soft: #454f6b;
  --muted: #6b7488;
  --gold: #c68a12;
  --gold-soft: #f8ce45;
  --ember: #fa6800;
  --surface: #ffffff;
  --line: #e2e5ea;
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 1.25rem 4rem;
  color: var(--ink);
}

.intro { text-align: center; padding: 0.5rem 0 2rem; }
.brand { margin: 0; }
.brand-btn {
  font: inherit; border: 0; background: none; cursor: pointer; padding: 0;
  color: var(--ink); font-size: clamp(1.6rem, 4.2vw, 2.6rem);
  font-weight: 800; letter-spacing: -0.02em; line-height: 1.08;
}
.brand-btn:hover { color: var(--ember); }
.intro__sub { margin: 0.5rem 0 0; color: var(--muted); }

.state { text-align: center; color: var(--muted); padding: 2rem 0; font-size: 1.02rem; }
.state--error { color: #b23b3b; }

.layout {
  display: grid;
  grid-template-columns: minmax(300px, 400px) minmax(0, 1fr);
  gap: 2.5rem;
  align-items: start;
}
.wheel-sticky { position: sticky; top: 1rem; }

.content { min-width: 0; scroll-margin-top: 1rem; padding-top: 0.35rem; }
.lead { max-width: 70ch; margin: 0 0 0.5rem; line-height: 1.7; color: var(--ember); font-weight: 600; font-size: 0.95rem; }

.phase-title {
  display: flex; align-items: center; gap: 0.75rem;
  font-size: clamp(1.45rem, 3.6vw, 2rem); letter-spacing: -0.015em; margin: 0 0 1.2rem; line-height: 1.2;
}
.tag {
  flex: none; display: grid; place-items: center; min-width: 2.3rem; height: 2.3rem; padding: 0 0.3rem;
  border-radius: 999px; background: var(--gold-soft); color: var(--ink); font-size: 1rem; font-weight: 800;
}
.tag--dim { background: #eef0f4; color: #8a93a6; border: 2px dashed #b8bfcc; }
.phase-no { color: var(--gold); font-size: 0.6em; font-weight: 800; margin-left: 0.35rem; vertical-align: middle; }

/* ---- kotak masukan DERA ---- */
.dera-in {
  margin: 0 0 1.6rem;
  padding: 1rem 1.2rem 0.9rem;
  border-radius: 14px;
  background: #fff8e6;
  border: 1px solid #f1dca6;
}
.dera-in__k { margin: 0 0 0.6rem; font-size: 0.76rem; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: var(--gold); }
.dera-in__grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1.2rem; }
.dera-in__grid--1 { grid-template-columns: 1fr; }
.dera-in dl { margin: 0; }
.dera-in__h { margin: 0 0 0.4rem; font-weight: 800; font-size: 0.92rem; color: var(--ink); }
.dera-in__h span { font-weight: 600; font-size: 0.76rem; color: var(--muted); margin-left: 0.3rem; }
.dera-in dt { font-size: 0.76rem; font-weight: 700; color: var(--muted); margin-top: 0.35rem; }
.dera-in dd { margin: 0.1rem 0 0; color: var(--ink-soft); line-height: 1.5; font-size: 0.93rem; }
.dera-in__links { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; margin: 0.9rem 0 0; font-size: 0.85rem; color: var(--muted); font-weight: 600; }
.chip {
  display: inline-flex; align-items: center; gap: 0.35rem;
  padding: 0.25rem 0.65rem; border-radius: 999px; background: #ffffff; border: 1px solid #e7c46a;
  color: var(--ink); text-decoration: none; font-weight: 700; font-size: 0.82rem;
}
.chip:hover { border-color: var(--ember); color: var(--ember); }
.chip__no { color: var(--gold); font-size: 0.72rem; }

.note {
  max-width: 70ch; margin: 0 0 1rem; padding: 0.9rem 1.1rem; border-radius: 12px;
  background: #f3f5f8; border-left: 4px solid #b8bfcc; color: var(--ink-soft); line-height: 1.65;
}

/* ---- sub-domain fase C ---- */
.subchoice { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; max-width: 70ch; margin: 1.2rem 0 0.5rem; }
.subcard {
  font: inherit; text-align: left; background: var(--surface); border: 1px solid var(--line); border-radius: 12px;
  padding: 1rem 1.2rem; cursor: pointer; display: flex; flex-direction: column; gap: 0.3rem;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
}
.subcard:hover { border-color: var(--gold); box-shadow: 0 6px 20px rgba(23, 33, 58, 0.08); transform: translateY(-2px); }
.subcard.active { border-color: var(--ember); box-shadow: 0 0 0 1px var(--ember); background: #fff7f1; }
.subcard-no { font-size: 0.76rem; font-weight: 800; color: var(--gold); }
.subcard-title { font-size: 1.08rem; font-weight: 700; color: var(--ink); }
.subcard-go { font-size: 0.84rem; color: var(--ember); font-weight: 600; }
.sub-title { font-size: 1.35rem; margin: 1.6rem 0 0.8rem; }
.sub-title .phase-no { margin: 0 0.3rem 0 0; font-size: 0.8em; }

/* ---- navigasi ---- */
.nav { display: flex; justify-content: space-between; gap: 1rem; margin-top: 2rem; padding-top: 1.2rem; border-top: 1px solid var(--line); }
.nav__b {
  font: inherit; cursor: pointer; background: #faf9f6; border: 1px solid var(--line); border-radius: 10px;
  padding: 0.6rem 0.9rem; display: grid; gap: 0.15rem; text-align: left; max-width: 48%;
}
.nav__b--next { text-align: right; margin-left: auto; }
.nav__b:hover { border-color: var(--gold); }
.nav__k { font-size: 0.78rem; font-weight: 700; color: var(--ember); }
.nav__t { font-weight: 700; color: var(--ink); font-size: 0.92rem; }

@media (max-width: 960px) {
  .layout { grid-template-columns: 1fr; gap: 1.5rem; }
  .wheel-sticky { position: static; max-width: 420px; margin: 0 auto; }
  .dera-in__grid { grid-template-columns: 1fr; }
}
@media (max-width: 560px) {
  .subchoice { grid-template-columns: 1fr; }
  .nav { flex-direction: column; }
  .nav__b { max-width: none; }
}
</style>
