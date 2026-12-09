<template>
  <section class="simp" aria-labelledby="simp-judul">
    <!-- kepala: label fiktif, jam skenario, tahap siklus, unsur C6ISR -->
    <header class="simp__kartu simp__head">
      <p class="simp__fiktif">{{ info ? info.label : 'Skenario fiktif — latihan' }}</p>
      <h2 id="simp-judul" class="simp__judul">Simulasi siklus C6ISR</h2>
      <p class="simp__sub">{{ info ? info.judul : 'Menyiapkan skenario…' }}</p>

      <div v-if="info" class="simp__waktu">
        <span class="simp__jam">{{ jam }} {{ info.zonaWaktu }}</span>
        <span class="simp__t">{{ lamaBerjalan }}</span>
        <span :class="['simp__status', `simp__status--${status}`]">{{ labelStatus }}</span>
      </div>

      <!-- lima tahap siklus C6ISR (lapis operasional CRM) -->
      <ol v-if="info" class="tahap" aria-label="Tahap siklus C6ISR">
        <li
          v-for="(t, i) in TAHAP_C6ISR"
          :key="t.id"
          :class="['tahap__i', { 'is-sudah': i < indeksTahap, 'is-kini': i === indeksTahap }]"
          :aria-current="i === indeksTahap ? 'step' : undefined"
        >
          <span class="tahap__n">{{ i + 1 }}</span>
          <span class="tahap__l">{{ t.label }}</span>
        </li>
      </ol>

      <ul class="c6" aria-label="Unsur C6ISR yang sudah aktif">
        <li
          v-for="u in UNSUR_C6ISR"
          :key="u.kode"
          :class="['c6__item', `c6__item--${keluarga(u.kode)}`, {
            'is-sudah': unsur.sudah.has(u.kode),
            'is-kini': unsur.kini === u.kode,
          }]"
          :title="u.ket"
        >
          <span class="c6__kode">{{ u.singkat }}</span>
          <span class="c6__nama">{{ u.label }}</span>
          <span class="visually-hidden">{{ unsur.kini === u.kode ? '(sedang aktif)' : unsur.sudah.has(u.kode) ? '(sudah aktif)' : '(belum)' }}</span>
        </li>
      </ul>
    </header>

    <!-- laporan akhir = tahap Penilaian -->
    <section v-if="laporan" class="simp__kartu simp__laporan" aria-labelledby="simp-lap">
      <p class="simp__tahap">Tahap 5 · Penilaian</p>
      <h3 id="simp-lap" class="simp__h">Laporan penilaian</h3>
      <dl class="simp__dl">
        <div v-for="b in laporan.baris" :key="b.k">
          <dt>{{ b.k }}</dt>
          <dd>
            {{ b.v }}
            <span v-if="b.ket" class="simp__ket">{{ b.ket }}</span>
          </dd>
        </div>
      </dl>
      <p v-if="laporan.catatan" class="simp__catatan">
        <strong>Umpan balik ke pengindraan:</strong> {{ laporan.catatan }}
      </p>
      <p class="simp__petunjuk">Tekan <strong>Mulai</strong> untuk mengulang, atau klik peta untuk kembali ke mode pin.</p>
    </section>

    <!-- kontak -->
    <section
      :class="['simp__kartu', 'simp__kontak', kontak ? `is-${kontak.identitas}` : 'is-kosong']"
      aria-labelledby="simp-kontak"
    >
      <header class="simp__baris">
        <h3 id="simp-kontak" class="simp__h">Kontak{{ kontak ? ` ${kontak.label}` : '' }}</h3>
        <span v-if="kontak" :class="['chip', `chip--${kontak.identitas}`]">
          {{ kontak.identitas === 'asing' ? 'Kapal asing tak dikenal' : 'Belum dikenal' }}
        </span>
      </header>
      <p v-if="!kontak" class="simp__kosong">
        {{ info ? 'Belum ada kontak. Sensor memantau Laut Natuna Utara.' : 'Menyiapkan skenario…' }}
      </p>
      <dl v-else class="simp__dl">
        <div>
          <dt>Posisi</dt>
          <dd class="simp__mono">{{ kontak.koordinat.lintang }}&ensp;{{ kontak.koordinat.bujur }}</dd>
        </div>
        <div>
          <dt>Gerak</dt>
          <dd>{{ kontak.knot < 1 ? 'Hampir diam' : `${formatAngka(kontak.knot)} knot` }} · haluan {{ String(kontak.haluan).padStart(3, '0') }}°</dd>
        </div>
        <div>
          <dt>Zona</dt>
          <dd>{{ kontak.zona }}</dd>
        </div>
        <div v-if="kontak.pesisir">
          <dt>Pesisir terdekat</dt>
          <dd>{{ kontak.pesisir }}<span v-if="kontak.jarak" class="simp__ket">{{ kontak.jarak }}</span></dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd class="simp__tegas">{{ kontak.status }}</dd>
        </div>
      </dl>
    </section>

    <!-- log C2 -->
    <section class="simp__kartu" aria-labelledby="simp-log">
      <header class="simp__baris">
        <h3 id="simp-log" class="simp__h">Log C2</h3>
        <span class="simp__jumlah">{{ log.length }} entri</span>
      </header>
      <ol ref="logEl" class="log" role="log" aria-label="Log komando dan kendali" tabindex="0">
        <li v-if="!log.length" class="log__kosong">Belum ada entri.</li>
        <li v-for="e in log" :key="e.id" :class="['log__item', { 'is-fase': e.fase }]">
          <time class="log__jam">{{ e.jam }}</time>
          <span v-if="e.unsur" :class="['log__tag', `log__tag--${keluarga(e.unsur)}`]" :title="namaUnsur(e.unsur)">{{ singkatUnsur(e.unsur) }}</span>
          <span v-else class="log__tag log__tag--info" title="Informasi">INFO</span>
          <span class="log__teks">{{ e.teks }}</span>
        </li>
      </ol>
    </section>

    <!-- unsur dikerahkan -->
    <section class="simp__kartu" aria-labelledby="simp-unit">
      <h3 id="simp-unit" class="simp__h">Unsur dikerahkan</h3>
      <p v-if="!unit.length" class="simp__kosong">—</p>
      <ul v-else class="unit">
        <li v-for="u in unit" :key="u.id" class="unit__item" :style="{ '--matra': warnaMatra(u.matra) }">
          <span class="unit__tag">{{ u.matra }}</span>
          <div class="unit__isi">
            <p class="unit__nama">{{ u.nama }} <span class="unit__generik">(generik)</span></p>
            <p class="unit__status">{{ u.status }}</p>
            <p v-if="u.perintah" :class="['unit__perintah', { 'is-ok': u.perintah.diterima }]">
              Perintah: {{ u.perintah.teks }} —
              {{ u.perintah.diterima ? `diterima ${u.perintah.jam} ✓` : `dikirim ${u.perintah.jam}, menunggu konfirmasi` }}
            </p>
          </div>
        </li>
      </ul>
    </section>

    <!-- rantai komando (data satuan TNI pada TPT) -->
    <section class="simp__kartu" aria-labelledby="simp-rantai">
      <h3 id="simp-rantai" class="simp__h">Rantai komando pengawasan</h3>
      <p v-if="!rantai" class="simp__kosong">Menunggu analisis posisi kontak…</p>
      <template v-else>
        <p class="simp__lead">
          Pesisir terdekat kontak: <strong>{{ rantai.kab.nama }}</strong>, {{ rantai.kab.provNama }}.
        </p>
        <div
          v-for="m in ['AL', 'AU']"
          :key="m"
          class="rk"
          :style="{ '--matra': warnaMatra(m) }"
        >
          <div class="rk__head">
            <span class="unit__tag">{{ m }}</span>
            <span v-if="rantai[m].keyakinan && rantai[m].keyakinan !== 'tinggi'" class="pill pill--tinjau">Perlu ditinjau</span>
          </div>
          <ol v-if="rantai[m].rantai.length" class="tangga">
            <li
              v-for="(n, i) in rantai[m].rantai"
              :key="n.id"
              :class="['tangga__item', { 'is-leaf': i === rantai[m].rantai.length - 1 }]"
            >
              <span class="tangga__tingkat">{{ n.tingkat }}</span>
              <span class="tangga__nama">{{ n.nama }}</span>
            </li>
          </ol>
          <p v-else class="simp__kosong">Satuan pengampu belum terdata.</p>
        </div>
        <p class="simp__ket simp__ket--blok">AD: tidak berlaku — kejadian di laut.</p>
      </template>
    </section>

    <p v-if="info && info.keterangan" class="simp__kaki">{{ info.keterangan }}</p>
  </section>
</template>

<script setup>
// Panel samping simulasi siklus C6ISR: jam & tahap siklus, unsur C6ISR, kartu
// kontak, log C2, unsur yang dikerahkan, rantai komando, dan laporan penilaian.
// Semua keadaan berasal dari pengendali simulasi (inject 'simulasi').
import { computed, inject, nextTick, ref, watch } from 'vue';
import { UNSUR_C6ISR, TAHAP_C6ISR, infoUnsur } from '@/data/jadc2/simulasi/useSimulasi.js';

const sim = inject('simulasi');

const status = computed(() => sim.status.value);
const info = computed(() => sim.info.value);
const jam = computed(() => sim.jam.value);
const lamaBerjalan = computed(() => sim.lamaBerjalan.value);
const indeksTahap = computed(() => sim.indeksTahap.value);
const unsur = computed(() => sim.unsur.value);
const kontak = computed(() => sim.kontak.value);
const unit = computed(() => sim.unit.value);
const rantai = computed(() => sim.rantai.value);
const log = computed(() => sim.log.value);
const laporan = computed(() => sim.laporan.value);

const labelStatus = computed(() => ({
  menyiapkan: 'Menyiapkan',
  berjalan: `Berjalan ${sim.kecepatan.value}×`,
  jeda: 'Dijeda',
  selesai: 'Selesai',
}[status.value] || ''));

const KELUARGA = {
  command: 'k2', control: 'k2',
  communications: 'tik', computers: 'tik', cyber: 'tik',
  combat: 'tempur',
  intelligence: 'isr', surveillance: 'isr', reconnaissance: 'isr',
};
const keluarga = (kode) => KELUARGA[kode] || 'info';
const singkatUnsur = (kode) => (infoUnsur(kode) || {}).singkat || '';
const namaUnsur = (kode) => (infoUnsur(kode) || {}).label || '';
const warnaMatra = (m) => ({ AD: '#2f6e3b', AL: '#123a6b', AU: '#2f7fb4' }[m] || '#5a6472');
const formatAngka = (x) => String(x).replace('.', ',');

// log: gulir ke entri terbaru (hanya di dalam kotak log, bukan halaman),
// kecuali pengguna sedang menggulir ke atas untuk membaca entri lama
const logEl = ref(null);
watch(() => log.value.length, async (n, lama) => {
  const el = logEl.value;
  if (!el) return;
  const diBawah = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  await nextTick();
  if (diBawah || n < (lama || 0)) el.scrollTop = el.scrollHeight;
});
</script>

<style scoped>
.simp { display: flex; flex-direction: column; gap: 0.85rem; margin-top: 1.5rem; }
@media (min-width: 1024px) { .simp { margin-top: 0; } }

.simp__kartu {
  background: #fff; border: 1px solid #e4e8ec; border-radius: 6px;
  padding: 0.85rem 1rem 0.95rem;
}
.simp__h { margin: 0; font-size: 0.92rem; color: #1e272e; }
.simp__baris { display: flex; align-items: center; justify-content: space-between; gap: 0.6rem; margin-bottom: 0.55rem; }
.simp__kartu > .simp__h { margin-bottom: 0.55rem; }

/* kepala */
.simp__head { border-left: 4px solid #1f3f99; }
.simp__fiktif {
  display: inline-block; margin: 0 0 0.45rem;
  padding: 0.1rem 0.5rem; border-radius: 999px;
  background: #fbf0d9; border: 1px solid #efd9a6; color: #7a5b12;
  font-size: 0.72rem; font-weight: 700; letter-spacing: 0.02em;
}
.simp__judul { margin: 0; font-size: 1.05rem; color: #1e272e; }
.simp__sub { margin: 0.1rem 0 0; color: #5a6472; font-size: 0.86rem; }
.simp__waktu { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0.2rem 0.6rem; margin-top: 0.6rem; }
.simp__jam {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 1.2rem; font-weight: 700; color: #1e272e;
}
.simp__t { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.82rem; color: #7a828d; }
.simp__status {
  margin-left: auto; font-size: 0.72rem; font-weight: 600;
  padding: 0.12rem 0.5rem; border-radius: 999px; background: #edf0f2; color: #5a6472;
}
.simp__status--berjalan { background: #e3ebfc; color: #1f3f99; }
.simp__status--jeda { background: #fbf0d9; color: #8a6316; }
.simp__status--selesai { background: #e6f2e9; color: #256b34; }

/* tahap siklus C6ISR */
.tahap {
  list-style: none; margin: 0.7rem 0 0; padding: 0;
  display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.25rem;
}
.tahap__i {
  position: relative;
  display: flex; flex-direction: column; align-items: center; gap: 0.2rem;
  text-align: center; color: #8a93a6;
}
.tahap__i + .tahap__i::before {
  content: ''; position: absolute; top: 0.72rem; right: calc(50% + 0.85rem); width: calc(100% - 1.45rem);
  height: 2px; background: #dfe3e8;
}
.tahap__i.is-sudah::before,
.tahap__i.is-kini::before { background: #1f3f99; }
.tahap__n {
  width: 1.45rem; height: 1.45rem; border-radius: 50%; display: grid; place-items: center;
  font-size: 0.74rem; font-weight: 800; background: #edf0f2; color: #7a828d; border: 2px solid #dfe3e8;
}
.tahap__l { font-size: 0.68rem; font-weight: 700; line-height: 1.2; }
.tahap__i.is-sudah .tahap__n { background: #1f3f99; border-color: #1f3f99; color: #fff; }
.tahap__i.is-sudah { color: #1f3f99; }
.tahap__i.is-kini .tahap__n { background: #fa6800; border-color: #fa6800; color: #fff; box-shadow: 0 0 0 3px rgba(250, 104, 0, 0.2); }
.tahap__i.is-kini { color: #b84c00; }
.simp__tahap {
  margin: 0 0 0.25rem; font-size: 0.72rem; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: #b84c00;
}

/* unsur C6ISR */
.c6 {
  list-style: none; margin: 0.75rem 0 0; padding: 0;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(6.6rem, 1fr)); gap: 0.3rem;
}
.c6__item {
  --warna: #5a6472; --latar: #f4f6f8;
  display: flex; flex-direction: column; gap: 0.05rem;
  padding: 0.3rem 0.4rem; border-radius: 4px;
  border: 1px solid #e4e8ec; background: #fafbfc; color: #9aa2ac;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}
.c6__item--k2 { --warna: #1f3f99; --latar: #e3ebfc; }
.c6__item--tik { --warna: #5b3fa8; --latar: #ece7fa; }
.c6__item--tempur { --warna: #a93226; --latar: #fbe6e4; }
.c6__item--isr { --warna: #0e6e6e; --latar: #dff3f2; }
.c6__kode { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.04em; }
.c6__nama { font-size: 0.72rem; line-height: 1.2; overflow-wrap: break-word; }
.c6__item.is-sudah { background: var(--latar); border-color: transparent; color: var(--warna); }
.c6__item.is-kini { background: var(--warna); border-color: var(--warna); color: #fff; }

/* laporan */
.simp__laporan { border-left: 4px solid #256b34; }
.simp__catatan {
  margin: 0.7rem 0 0; padding: 0.5rem 0.65rem; border-radius: 6px;
  background: #f1f6f2; border: 1px solid #d6e8da; color: #2f4f37; font-size: 0.82rem; line-height: 1.4;
}
.simp__petunjuk { margin: 0.6rem 0 0; font-size: 0.8rem; color: #7a828d; }

/* daftar data */
.simp__dl { margin: 0; display: grid; gap: 0.4rem; }
.simp__dl > div { display: grid; grid-template-columns: 7.8rem 1fr; gap: 0.6rem; }
.simp__dl dt { font-size: 0.78rem; color: #7a828d; }
.simp__dl dd { margin: 0; font-size: 0.86rem; color: #2f3542; }
.simp__ket { display: block; font-size: 0.76rem; color: #7a828d; margin-top: 0.05rem; }
.simp__ket--blok { margin-top: 0.6rem; }
.simp__mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.82rem !important; }
.simp__tegas { font-weight: 600; }
.simp__kosong { margin: 0; color: #7a828d; font-size: 0.86rem; }
.simp__lead { margin: 0 0 0.6rem; font-size: 0.86rem; color: #3d4653; }

/* kontak */
.simp__kontak { border-left: 4px solid #c9cfd6; }
.simp__kontak.is-tak-dikenal { border-left-color: #d4ac0d; }
.simp__kontak.is-asing { border-left-color: #d63031; }
.chip { font-size: 0.72rem; font-weight: 600; padding: 0.14rem 0.5rem; border-radius: 999px; white-space: nowrap; }
.chip--tak-dikenal { background: #fdf3c7; color: #7d6608; }
.chip--asing { background: #fbe0de; color: #a93226; }

/* log */
.simp__jumlah { font-size: 0.75rem; color: #8a929c; }
.log {
  list-style: none; margin: 0; padding: 0 0.2rem 0 0;
  max-height: 16.5rem; overflow-y: auto; overscroll-behavior: contain;
  display: flex; flex-direction: column; gap: 0.45rem;
}
.log:focus-visible { outline: 2px solid #4b7bec; outline-offset: 2px; border-radius: 4px; }
.log__kosong { color: #7a828d; font-size: 0.84rem; }
.log__item {
  display: grid; grid-template-columns: 2.6rem 2.6rem 1fr; gap: 0.4rem;
  align-items: baseline; font-size: 0.82rem; line-height: 1.38; color: #2f3542;
}
.log__item.is-fase { padding-top: 0.45rem; border-top: 1px dashed #e4e8ec; }
.log__jam { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.76rem; color: #7a828d; }
.log__tag {
  justify-self: start; font-size: 0.64rem; font-weight: 700; letter-spacing: 0.04em;
  padding: 0.08rem 0.3rem; border-radius: 3px;
}
.log__tag--k2 { background: #e3ebfc; color: #1f3f99; }
.log__tag--tik { background: #ece7fa; color: #5b3fa8; }
.log__tag--tempur { background: #fbe6e4; color: #a93226; }
.log__tag--isr { background: #dff3f2; color: #0e6e6e; }
.log__tag--info { background: #edf0f2; color: #6b7480; }

/* unsur dikerahkan */
.unit { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.7rem; }
.unit__item { display: grid; grid-template-columns: auto 1fr; gap: 0.6rem; align-items: start; }
.unit__tag {
  font-weight: 700; font-size: 0.74rem; letter-spacing: 0.02em;
  color: #fff; background: var(--matra); padding: 0.1rem 0.4rem; border-radius: 4px;
}
.unit__isi p { margin: 0; }
.unit__nama { font-size: 0.88rem; font-weight: 600; color: #1e272e; }
.unit__generik { font-weight: 400; font-size: 0.74rem; color: #8a929c; }
.unit__status { font-size: 0.84rem; color: #3d4653; margin-top: 0.1rem !important; }
.unit__perintah { font-size: 0.76rem; color: #8a6316; margin-top: 0.15rem !important; }
.unit__perintah.is-ok { color: #256b34; }

/* rantai komando (gaya sama dengan kartu matra JadcHasil) */
.rk + .rk { margin-top: 0.75rem; padding-top: 0.75rem; border-top: 1px dashed #e4e8ec; }
.rk__head { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem; }
.pill { font-size: 0.7rem; font-weight: 600; padding: 0.12rem 0.45rem; border-radius: 999px; }
.pill--tinjau { background: #fbf0d9; color: #8a6316; }
.tangga { list-style: none; margin: 0; padding: 0; position: relative; }
.tangga::before {
  content: ''; position: absolute; left: 5px; top: 6px; bottom: 10px;
  width: 2px; background: var(--matra); opacity: 0.35;
}
.tangga__item { position: relative; padding: 0 0 0.55rem 1.35rem; font-size: 0.86rem; }
.tangga__item:last-child { padding-bottom: 0; }
.tangga__item::before {
  content: ''; position: absolute; left: 0; top: 4px;
  width: 12px; height: 12px; border-radius: 50%;
  background: #fff; border: 2px solid var(--matra); box-sizing: border-box;
}
.tangga__item.is-leaf::before { background: var(--matra); }
.tangga__tingkat { display: inline-block; font-size: 0.72rem; color: var(--matra); font-weight: 600; margin-right: 0.4rem; }
.tangga__nama { color: #2f3542; }
.tangga__item.is-leaf .tangga__nama { font-weight: 700; color: #1e272e; }

.simp__kaki { margin: 0; font-size: 0.76rem; color: #8a929c; line-height: 1.4; }

.visually-hidden {
  position: absolute !important; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}

@media (max-width: 480px) {
  .simp__dl > div { grid-template-columns: 1fr; gap: 0.1rem; }
}
@media (prefers-reduced-motion: reduce) {
  .c6__item { transition: none; }
}
</style>
