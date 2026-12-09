<template>
  <div :class="['peta', { 'is-provinsi': !!provAktif, 'is-sim': simAktif }]" @keydown.esc="onEsc">
    <!-- jejak posisi + kontrol simulasi + kontrol zoom -->
    <div class="peta__bar">
      <nav class="peta__jejak" aria-label="Posisi peta">
        <button
          type="button"
          class="peta__jejak-btn"
          :disabled="!provAktif"
          @click="keNasional($event.detail === 0)"
        >Indonesia</button>
        <template v-if="provAktif">
          <span class="peta__sep" aria-hidden="true">›</span>
          <span :class="['peta__jejak-item', { 'is-akhir': !namaKabTerpilih }]">{{ provAktif.nama }}</span>
          <template v-if="namaKabTerpilih">
            <span class="peta__sep" aria-hidden="true">›</span>
            <span class="peta__jejak-item is-akhir">{{ namaKabTerpilih }}</span>
          </template>
        </template>
      </nav>

      <div class="peta__kanan">
        <!-- simulasi C6ISR berjalan (skenario Natuna) -->
        <div v-if="sim" class="peta__sim" role="group" aria-label="Kontrol simulasi C6ISR">
          <button
            v-if="!simBerjalanAtauJeda"
            type="button"
            class="peta__sbtn peta__sbtn--utama"
            :disabled="simStatus === 'menyiapkan'"
            :title="simStatus === 'selesai' ? 'Jalankan ulang simulasi dari awal' : 'Mulai simulasi C6ISR: kapal asing tak dikenal di ZEE Natuna'"
            @click="sim.mulai()"
          >
            <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" focusable="false"><path d="M3 1.8v8.4L10 6z" fill="currentColor" /></svg>
            {{ simStatus === 'menyiapkan' ? 'Menyiapkan…' : 'Mulai' }}
          </button>
          <button
            v-else-if="simStatus === 'berjalan'"
            type="button"
            class="peta__sbtn peta__sbtn--ringkas"
            title="Jeda simulasi"
            aria-label="Jeda"
            @click="sim.jeda()"
          >
            <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" focusable="false"><path d="M3 2h2.2v8H3zM6.8 2H9v8H6.8z" fill="currentColor" /></svg>
            <span class="peta__sbtn-teks">Jeda</span>
          </button>
          <button
            v-else
            type="button"
            class="peta__sbtn peta__sbtn--utama peta__sbtn--ringkas"
            title="Lanjutkan simulasi"
            aria-label="Lanjut"
            @click="sim.lanjut()"
          >
            <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" focusable="false"><path d="M3 1.8v8.4L10 6z" fill="currentColor" /></svg>
            <span class="peta__sbtn-teks">Lanjut</span>
          </button>

          <button
            v-if="simStatus !== 'idle' && simStatus !== 'menyiapkan'"
            type="button"
            class="peta__sbtn"
            title="Ulang — hentikan simulasi dan kembali ke awal"
            aria-label="Ulang"
            :class="{ 'peta__sbtn--ringkas': simBerjalanAtauJeda }"
            @click="sim.ulang()"
          >
            <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" focusable="false">
              <path d="M2.4 6a3.6 3.6 0 1 0 1.1-2.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              <path d="M2 1.6v2.6h2.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <span class="peta__sbtn-teks">Ulang</span>
          </button>

          <div v-if="simBerjalanAtauJeda" class="peta__laju" role="group" aria-label="Kecepatan simulasi">
            <button
              v-for="k in LAJU"
              :key="k"
              type="button"
              :class="['peta__laju-btn', { 'is-on': simKecepatan === k }]"
              :aria-pressed="simKecepatan === k ? 'true' : 'false'"
              :title="`Kecepatan ${k}×`"
              @click="sim.aturKecepatan(k)"
            >{{ k }}×</button>
          </div>
        </div>

        <div class="peta__zoom" role="group" aria-label="Kontrol zoom">
          <button type="button" class="peta__zbtn" title="Perbesar" aria-label="Perbesar" @click="zoomRelatif(1.6)">+</button>
          <button type="button" class="peta__zbtn" title="Perkecil" aria-label="Perkecil" @click="zoomRelatif(1 / 1.6)">−</button>
          <button type="button" class="peta__zbtn" title="Seluruh Indonesia" aria-label="Paskan tampilan" @click="paskan()">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
              <path
                d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"
                fill="none" stroke="currentColor" stroke-width="1.6"
                stroke-linecap="round" stroke-linejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>

    <!-- kanvas peta -->
    <div ref="kanvasEl" class="peta__kanvas">
      <svg
        ref="svgEl"
        class="peta__svg"
        :viewBox="`0 0 ${W} ${H}`"
        role="group"
        :aria-label="labelPeta"
        @click="klikPeta"
        @pointermove="gerakKursor"
        @pointerleave="sembunyikanKursor"
      >
        <rect class="peta__laut" x="0" y="0" :width="W" :height="H" />

        <!-- transform zoom dipasang langsung oleh d3-zoom pada <g> ini -->
        <g ref="gEl">
          <!-- daratan negara tetangga (hanya konteks; tidak bisa dipilih) -->
          <g class="lapis-negara">
            <path
              v-for="n in negaraPaths"
              :key="n.kode"
              :d="n.d"
              class="negara"
              @pointerenter="masukPointer(n, 'negara', $event)"
              @pointermove="gerakPointer(n, 'negara', $event)"
              @pointerleave="lepasSorot"
            />
          </g>
          <!-- batas terluar ZEE Indonesia -->
          <path v-if="garisZee" class="garis garis--zee" :d="garisZee" />

          <!--
            Area hover tambahan (tak terlihat) di sekeliling setiap wilayah agar nama
            pulau kecil tetap muncul saat disorot. Berada DI BAWAH isian wilayah, jadi
            tidak pernah menutupi daratan wilayah tetangga. Klik tidak memakai lapis
            ini: titik pin selalu diambil dari koordinat klik yang sebenarnya.
          -->
          <g class="lapis-halo" aria-hidden="true">
            <path
              v-for="p in haloProv"
              :key="`p${p.kode}`"
              :d="p.d"
              :class="['halo', { 'is-mati': provAktif && p.kode === provAktif.kode }]"
              @pointerenter="masukPointer(p, 'prov', $event)"
              @pointermove="gerakPointer(p, 'prov', $event)"
              @pointerleave="lepasSorot"
            />
            <path
              v-for="k in haloKab"
              :key="`k${k.kode}`"
              :d="k.d"
              class="halo"
              @pointerenter="masukPointer(k, 'kab', $event)"
              @pointermove="gerakPointer(k, 'kab', $event)"
              @pointerleave="lepasSorot"
            />
          </g>

          <!-- lapis provinsi -->
          <g class="lapis">
            <path
              v-for="p in provinsiPaths"
              :key="p.kode"
              :d="p.d"
              :data-kode="p.kode"
              :class="['wil', 'wil--prov', {
                'is-tersembunyi': provAktif && p.kode === provAktif.kode,
                'is-berisi': !provAktif && p.kode === provTerpilih,
                'is-sorot': sorotan && sorotan.level === 'prov' && sorotan.kode === p.kode,
              }]"
              :tabindex="provAktif ? -1 : 0"
              role="button"
              :aria-label="`Provinsi ${p.nama}`"
              @keydown.enter.prevent="bukaLewatKeyboard(p)"
              @keydown.space.prevent="bukaLewatKeyboard(p)"
              @pointerenter="masukPointer(p, 'prov', $event)"
              @pointermove="gerakPointer(p, 'prov', $event)"
              @pointerleave="lepasSorot"
              @focus="fokus(p, 'prov', $event)"
              @blur="lepasSorot"
            />
            <path v-if="garisProv.dalam" class="garis garis--prov-dalam" :d="garisProv.dalam" />
            <path v-if="garisProv.luar" class="garis garis--prov-luar" :d="garisProv.luar" />
          </g>

          <!-- lapis kab/kota provinsi yang sedang tampil -->
          <g v-if="kabPaths.length" class="lapis">
            <path
              v-for="k in kabPaths"
              :key="k.kode"
              :d="k.d"
              :data-kode="k.kode"
              :class="['wil', 'wil--kab', {
                'is-terpilih': k.kode === kabTerpilih,
                'is-sorot': sorotan && sorotan.level === 'kab' && sorotan.kode === k.kode,
              }]"
              tabindex="0"
              role="button"
              :aria-label="k.nama"
              :aria-pressed="k.kode === kabTerpilih ? 'true' : 'false'"
              @keydown.enter.prevent="tandaiKab(k)"
              @keydown.space.prevent="tandaiKab(k)"
              @pointerenter="masukPointer(k, 'kab', $event)"
              @pointermove="gerakPointer(k, 'kab', $event)"
              @pointerleave="lepasSorot"
              @focus="fokus(k, 'kab', $event)"
              @blur="lepasSorot"
            />
            <path v-if="garisKab.dalam" class="garis garis--kab-dalam" :d="garisKab.dalam" />
            <path v-if="garisKab.luar" class="garis garis--kab-luar" :d="garisKab.luar" />
          </g>

          <!-- sorotan di atas semua lapis agar garisnya utuh -->
          <path v-if="dTerpilih" class="garis garis--terpilih" :d="dTerpilih" />
          <path v-if="dSorot" class="garis garis--sorot" :d="dSorot" />

          <!-- simulasi: jangkauan sensor, orbit, jejak lintasan (koordinat peta; ikut zoom) -->
          <g ref="simBawahEl" class="sim-bawah" aria-hidden="true">
            <g class="sim-bawah__sensor" />
            <g class="sim-bawah__jejak" />
          </g>
        </g>

        <!--
          Penanda berukuran tetap (tidak ikut membesar saat zoom). Posisinya
          dihitung ulang setiap kali peta digeser/di-zoom (perbaruiPenanda).
        -->
        <g class="penanda" aria-hidden="true">
          <line v-if="pinTampil && pesisirTampil" ref="garisPesisirEl" class="penanda__garis" />
          <circle v-if="pinTampil && pesisirTampil" ref="titikPesisirEl" r="3.5" class="penanda__pesisir" />
          <g v-if="pinTampil" ref="pinEl" :class="['pin', { 'is-menganalisis': menganalisis }]">
            <circle r="16" class="pin__denyut" />
            <circle r="6.5" class="pin__inti" />
            <path d="M-12 0h-7M12 0h7M0 -12v-7M0 12v7" class="pin__silang" />
          </g>
        </g>

        <!-- simulasi: komunikasi, pangkalan, unsur (ukuran tetap; posisi dihitung tiap frame) -->
        <g ref="simAtasEl" class="sim-atas" aria-hidden="true">
          <g class="sim-atas__kom" />
          <g class="sim-atas__pesisir" />
          <g class="sim-atas__pangkalan" />
          <g class="sim-atas__unit" />
        </g>
      </svg>

      <!-- panel kecil di sudut peta selama simulasi -->
      <div v-if="simAktif && simInfo" class="sim-hud">
        <p class="sim-hud__fiktif">{{ simInfo.label }}</p>
        <p class="sim-hud__fase"><span class="sim-hud__k">Tahap {{ simIndeksTahap + 1 }}/5</span> {{ simLabelTahap }}</p>
        <p class="sim-hud__jam">
          {{ simJam }} {{ simInfo.zonaWaktu }}
          <span class="sim-hud__t">{{ simLamaBerjalan }}</span>
          <span v-if="simStatus === 'jeda'" class="sim-hud__jeda">dijeda</span>
        </p>
        <div class="sim-hud__progres" aria-hidden="true">
          <span :style="{ transform: `scaleX(${simProgres})` }" />
        </div>
      </div>

      <div v-if="tip" class="peta__tip" :style="gayaTip" aria-hidden="true">
        <span class="peta__tip-nama">{{ tip.nama }}</span>
        <span v-if="aksiTip" class="peta__tip-aksi">{{ aksiTip }}</span>
      </div>

      <p ref="kursorEl" class="peta__kursor" hidden aria-hidden="true"></p>

      <p v-if="memuat" class="peta__status" role="status">Memuat peta…</p>
      <p v-else-if="galat" class="peta__status peta__status--galat" role="alert">
        {{ galat }}
        <button type="button" class="peta__ulang" @click="cobaLagi">Coba lagi</button>
      </p>
      <p v-else-if="simGalat" class="peta__status peta__status--galat" role="alert">
        {{ simGalat }}
        <button type="button" class="peta__ulang" @click="sim.mulai()">Coba lagi</button>
      </p>
      <p v-else-if="simStatus === 'menyiapkan'" class="peta__status" role="status">Menyiapkan simulasi…</p>
      <p v-else-if="menganalisisLama" class="peta__status" role="status">Menganalisis titik…</p>
    </div>

    <div class="peta__kaki">
      <p class="peta__petunjuk">{{ petunjuk }}</p>
      <ul class="peta__legenda" aria-label="Keterangan peta">
        <li v-if="!simAktif">
          <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" focusable="false">
            <circle cx="7" cy="7" r="4" class="legenda__pin" />
          </svg>
          Titik simulasi
        </li>
        <template v-else>
          <li>
            <svg viewBox="-11 -11 22 22" width="16" height="16" aria-hidden="true" focusable="false">
              <path :d="IKON.kapal" class="legenda__kawan" transform="rotate(45)" />
            </svg>
            Unsur kawan
          </li>
          <li>
            <svg viewBox="-16 -16 32 32" width="16" height="16" aria-hidden="true" focusable="false">
              <path :d="BINGKAI_KONTAK" class="legenda__bingkai legenda__bingkai--tak" />
              <path :d="IKON.kapal" class="legenda__tak" />
            </svg>
            Kontak belum dikenal
          </li>
          <li>
            <svg viewBox="-16 -16 32 32" width="16" height="16" aria-hidden="true" focusable="false">
              <path :d="BINGKAI_KONTAK" class="legenda__bingkai legenda__bingkai--asing" />
              <path :d="IKON.kapal" class="legenda__asing" />
            </svg>
            Kapal asing tak dikenal
          </li>
          <li>
            <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" focusable="false">
              <circle cx="7" cy="7" r="5.5" class="legenda__sensor" />
            </svg>
            Jangkauan sensor (ilustrasi)
          </li>
          <li>
            <svg viewBox="0 0 22 10" width="22" height="10" aria-hidden="true" focusable="false">
              <path d="M1 5h20" class="legenda__kom" />
            </svg>
            Jalur komunikasi
          </li>
        </template>
        <li>
          <svg viewBox="0 0 22 10" width="22" height="10" aria-hidden="true" focusable="false">
            <path d="M1 5h20" class="legenda__zee" />
          </svg>
          Batas ZEE Indonesia
        </li>
        <li>
          <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" focusable="false">
            <rect x="1.5" y="1.5" width="11" height="11" rx="2" class="legenda__negara" />
          </svg>
          Negara tetangga
        </li>
      </ul>
      <p class="peta__sumber">
        Batas wilayah: {{ sumberSingkat }} · Batas laut: Marine Regions (VLIZ, CC BY 4.0) · Negara: Natural Earth
      </p>
    </div>
  </div>
</template>

<script setup>
// ============================================================================
// JadcPeta.vue — peta Indonesia untuk tab "Simulasi siklus C6ISR" di halaman TPT C6ISR.
//
// Mode pin: klik di MANA SAJA (darat atau laut) menjatuhkan titik simulasi,
// misalnya kontak radar. Titik dianalisis oleh analisisTitik.js (data umum):
// darat -> kab/kota yang memuatnya; laut -> kab/kota pesisir terdekat; di luar
// yurisdiksi Indonesia -> tanpa rantai komando (hanya jarak). Hasilnya
// dipancarkan lewat emit('pin', hasil); halaman induk lalu mengambil rantai
// komando kab/kota itu dari API terkunci (useJadc2). Klik berikutnya
// menggantikan titik sebelumnya; hanya hasil klik terakhir yang dipakai.
//
// Zoom/geser memakai d3-zoom (roda/cubit, seret, klik ganda, tombol + −).
// Transform dipasang langsung ke <g> (bukan lewat reaktivitas Vue) agar zoom
// tetap mulus tanpa render ulang tiap frame.
//
// Simulasi C6ISR (tombol Mulai di samping +): pengendalinya dibuat di halaman
// TPT C6ISR (useSimulasi) dan diterima lewat inject('simulasi'). Peta hanya
// menggambar potret tiap frame — unsur, jejak, sensor, komunikasi — langsung
// ke DOM dengan d3-selection, tanpa render ulang Vue. Selama simulasi berjalan
// penandaan titik dimatikan; zoom/geser tetap bisa.
// ============================================================================
import { ref, shallowRef, computed, watch, onMounted, onBeforeUnmount, nextTick, inject } from 'vue';
import { geoMercator, geoPath } from 'd3-geo';
import { pointer, select } from 'd3-selection';
import { zoom as d3Zoom, zoomIdentity, zoomTransform } from 'd3-zoom';
import 'd3-transition';
import { muatPetaProvinsi, muatPetaKab, garisBatas } from '@/data/peta/usePeta.js';
import {
  analisisTitik, formatKoordinat, muatLaut, muatPantai, titikWakil,
} from '@/data/peta/analisisTitik.js';
import meta from '@/data/peta/meta.json';

const props = defineProps({
  /** Kode wilayah terpilih (provinsi, kab/kota, atau kecamatan); disorot di peta. */
  kodeTerpilih: { type: String, default: null },
  /** Hasil analisis titik (pin) yang sedang aktif, atau null. */
  titik: { type: Object, default: null },
});
const emit = defineEmits(['pin']);

// ---- konstanta tampilan ---------------------------------------------------
const W = 1000;          // lebar koordinat peta (viewBox)
const H = 540;           // tinggi koordinat peta
const PAD = 18;          // jarak tepi saat memaskan Indonesia
const K_MAKS = 120;      // zoom maksimum
const ISI_PROVINSI = 0.9; // porsi layar yang diisi provinsi saat dibuka
const DURASI = 650;      // ms animasi masuk/keluar provinsi
const JEDA_STATUS = 200; // ms sebelum "Menganalisis titik…" ditampilkan
const cocokMedia = (q) => typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia(q).matches;
const KURANG_GERAK = cocokMedia('(prefers-reduced-motion: reduce)');
const SENTUH = cocokMedia('(pointer: coarse)'); // layar sentuh: petunjuk "ketuk/cubit"

// ---- simulasi C6ISR ---------------------------------------------------------
const R_BUMI_KM = 6371.0088;
const LAJU = [1, 2, 4];
/** Siluet unsur, menghadap utara (diputar sesuai haluan). */
const IKON = {
  kapal: 'M0 -10.5L4.2 -4.2V7.6L2.6 10.2H-2.6L-4.2 7.6V-4.2Z',
  pesawat: 'M0 -10.5C1.2 -10.5 1.7 -8.8 1.7 -6.4V-2.4L9.8 1.9V4.1L1.7 2.1L1.3 6.6L4.1 8.7V10.2L0 9.2L-4.1 10.2V8.7L-1.3 6.6L-1.7 2.1L-9.8 4.1V1.9L-1.7 -2.4V-6.4C-1.7 -8.8 -1.2 -10.5 0 -10.5Z',
};
/** Bingkai belah ketupat untuk kontak (pola simbol "tak dikenal/asing"). */
const BINGKAI_KONTAK = 'M0 -15L15 0L0 15L-15 0Z';

const sim = inject('simulasi', null);
const simStatus = computed(() => (sim ? sim.status.value : 'idle'));
const simAktif = computed(() => simStatus.value !== 'idle');
const simTerkunci = computed(() => ['menyiapkan', 'berjalan', 'jeda'].includes(simStatus.value));
const simBerjalanAtauJeda = computed(() => simStatus.value === 'berjalan' || simStatus.value === 'jeda');
const simKecepatan = computed(() => (sim ? sim.kecepatan.value : 1));
const simInfo = computed(() => (sim ? sim.info.value : null));
const simLabelTahap = computed(() => (sim ? sim.labelTahap.value : ''));
const simIndeksTahap = computed(() => (sim ? sim.indeksTahap.value : 0));
const simJam = computed(() => (sim ? sim.jam.value : ''));
const simLamaBerjalan = computed(() => (sim ? sim.lamaBerjalan.value : ''));
const simProgres = computed(() => (sim ? sim.progres.value : 0));
const simGalat = computed(() => (sim ? sim.galat.value : ''));
const simKabSorot = computed(() => (sim && simAktif.value ? sim.kabSorot.value : null));

const provOf = (kode) => (kode ? String(kode).split('.')[0] : null);
const kabOf = (kode) => {
  const p = String(kode || '').split('.');
  return p.length >= 2 ? `${p[0]}.${p[1]}` : null;
};

// ---- elemen & state -------------------------------------------------------
const kanvasEl = ref(null);
const svgEl = ref(null);
const gEl = ref(null);
const kursorEl = ref(null);
const pinEl = ref(null);
const garisPesisirEl = ref(null);
const titikPesisirEl = ref(null);
const simBawahEl = ref(null);
const simAtasEl = ref(null);

const provinsiPaths = shallowRef([]);          // [{ kode, nama, d, luas }] urut kode (= urutan Tab)
const kabPaths = shallowRef([]);               // [{ kode, nama, d, luas, geo }]
const negaraPaths = shallowRef([]);            // [{ kode, nama, d }]
const garisZee = ref('');
const garisProv = shallowRef({ dalam: '', luar: '' });
const garisKab = shallowRef({ dalam: '', luar: '' });
const provAktif = shallowRef(null);            // { kode, nama } | null
const siap = ref(false);                       // proyeksi sudah dibuat
const memuat = ref(false);
const galat = ref('');
const sorotan = shallowRef(null);              // { kode, level, nama }
const tip = ref(null);                         // { kode, level, nama, lewat, x, y, kiri, atas }
const pinLokal = shallowRef(null);             // { lon, lat } selama titik baru dianalisis
const menganalisis = ref(false);
const menganalisisLama = ref(false);

let dataProv = null;       // hasil muatPetaProvinsi()
let proyeksi = null;       // geoMercator yang dipaskan ke Indonesia
let pembuatPath = null;    // geoPath dengan proyeksi tetap
let perilakuZoom = null;
let batasAktif = null;     // bounding box provinsi yang dibuka (koordinat peta)
let tokenMuat = 0;         // mencegah hasil pemuatan provinsi lama menimpa yang baru
let tokenTitik = 0;        // hanya analisis klik terakhir yang dipakai
let kodeGagal = null;      // provinsi yang gagal dimuat (untuk "Coba lagi")
let titikGagal = null;     // titik yang gagal dianalisis (untuk "Coba lagi")
let sedangGeser = false;
let pewaktuStatus = null;

// ---- turunan --------------------------------------------------------------
const terluasDulu = (a, b) => b.luas - a.luas;
const haloProv = computed(() => [...provinsiPaths.value].sort(terluasDulu));
const haloKab = computed(() => [...kabPaths.value].sort(terluasDulu));

// selama simulasi, kab/kota yang disorot = pesisir terdekat kontak (hasil analisis)
const kabTerpilih = computed(() => (simAktif.value ? simKabSorot.value : kabOf(props.kodeTerpilih)));
const provTerpilih = computed(() => provOf(props.kodeTerpilih));

const namaKabTerpilih = computed(() => {
  if (!provAktif.value || !kabTerpilih.value) return null;
  const k = kabPaths.value.find((x) => x.kode === kabTerpilih.value);
  return k ? k.nama : null;
});

const dTerpilih = computed(() => {
  if (!kabTerpilih.value) return null;
  const k = kabPaths.value.find((x) => x.kode === kabTerpilih.value);
  return k ? k.d : null;
});

const dSorot = computed(() => {
  const s = sorotan.value;
  if (!s) return null;
  if (s.level === 'kab') {
    if (s.kode === kabTerpilih.value) return null; // sudah bergaris "terpilih"
    const k = kabPaths.value.find((x) => x.kode === s.kode);
    return k ? k.d : null;
  }
  if (s.level === 'negara') {
    const n = negaraPaths.value.find((x) => x.kode === s.kode);
    return n ? n.d : null;
  }
  if (provAktif.value && s.kode === provAktif.value.kode) return null;
  const p = provinsiPaths.value.find((x) => x.kode === s.kode);
  return p ? p.d : null;
});

// titik yang digambar: titik baru yang sedang dianalisis, atau titik aktif dari induk
const pinGeo = computed(() => pinLokal.value
  || (props.titik ? { lon: props.titik.lon, lat: props.titik.lat } : null));
const pesisirGeo = computed(() => {
  const t = props.titik;
  if (pinLokal.value || !t || t.jenis === 'darat' || !t.titikPesisir || !t.adaRantai) return null;
  return t.titikPesisir;
});
const pinTampil = computed(() => siap.value && !!pinGeo.value && !simAktif.value);
const pesisirTampil = computed(() => siap.value && !!pesisirGeo.value && !simAktif.value);

const aksiTip = computed(() => {
  const t = tip.value;
  if (!t) return '';
  if (t.level === 'negara') return 'Di luar wilayah NKRI';
  if (simTerkunci.value) return '';
  if (t.lewat === 'keyboard') {
    return t.level === 'prov' ? 'Enter untuk membuka provinsi' : 'Enter untuk menandai titik di wilayah ini';
  }
  return SENTUH ? '' : 'Klik untuk menandai titik';
});

const gayaTip = computed(() => {
  const t = tip.value;
  if (!t) return {};
  const tx = t.kiri ? 'calc(-100% - 12px)' : '12px';
  const ty = t.atas ? 'calc(-100% - 12px)' : '14px';
  return { left: `${t.x}px`, top: `${t.y}px`, transform: `translate(${tx}, ${ty})` };
});

const labelPeta = computed(() => (simAktif.value
  ? `Peta simulasi C6ISR${simInfo.value ? ` — ${simInfo.value.judul}` : ''}. Rincian kontak, unsur, dan log ada di panel simulasi.`
  : provAktif.value
  ? `Peta ${provAktif.value.nama}. Klik di mana saja untuk menandai titik simulasi.`
  : 'Peta Indonesia. Klik di mana saja, darat maupun laut, untuk menandai titik simulasi.'));

const petunjuk = computed(() => {
  if (simTerkunci.value) {
    return SENTUH
      ? 'Simulasi berjalan — penandaan titik dinonaktifkan. Cubit untuk zoom, geser untuk memindahkan peta.'
      : 'Simulasi berjalan — penandaan titik dinonaktifkan. Gulir untuk zoom, seret untuk menggeser peta.';
  }
  if (simStatus.value === 'selesai') {
    return `Simulasi selesai. ${SENTUH ? 'Ketuk' : 'Klik'} peta untuk kembali ke mode pin, atau tekan Mulai untuk mengulang.`;
  }
  return SENTUH
    ? 'Ketuk di mana saja (darat atau laut) untuk menandai titik. Cubit untuk zoom, geser untuk memindahkan peta.'
    : 'Klik di mana saja (darat atau laut) untuk menandai titik. Gulir atau klik ganda untuk zoom, seret untuk menggeser.';
});

const sumberSingkat = computed(() => {
  const tahun = meta && meta.edisi ? String(meta.edisi).slice(0, 4) : '';
  return `BIG, RBI 1:50.000${tahun ? ` edisi ${tahun}` : ''}`;
});

// ---- zoom -----------------------------------------------------------------
function pasangZoom() {
  perilakuZoom = d3Zoom()
    .scaleExtent([1, K_MAKS])
    .translateExtent([[-W * 0.15, -H * 0.15], [W * 1.15, H * 1.15]])
    .clickDistance(5) // gerakan kecil saat klik tidak dianggap menggeser
    .on('start', (e) => {
      const jenis = e.sourceEvent && e.sourceEvent.type;
      if (jenis === 'mousedown' || jenis === 'touchstart') sedangGeser = true;
    })
    .on('zoom', (e) => {
      if (gEl.value) gEl.value.setAttribute('transform', e.transform.toString());
      perbaruiPenanda(e.transform);
      if (tip.value) tip.value = null; // posisi tooltip tidak lagi tepat
    })
    .on('end', () => { sedangGeser = false; });

  // klik ganda = zoom 2× di titik itu (bawaan d3-zoom)
  select(svgEl.value).call(perilakuZoom);
}

function transformUntuk([[x0, y0], [x1, y1]]) {
  const lebar = Math.max(x1 - x0, 1e-6);
  const tinggi = Math.max(y1 - y0, 1e-6);
  const k = Math.max(1, Math.min(K_MAKS, ISI_PROVINSI / Math.max(lebar / W, tinggi / H)));
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return zoomIdentity.translate(W / 2 - k * cx, H / 2 - k * cy).scale(k);
}

function terapkan(transform, animasi = true) {
  if (!svgEl.value || !perilakuZoom) return;
  const sel = select(svgEl.value);
  sel.interrupt();
  if (!animasi || KURANG_GERAK) sel.call(perilakuZoom.transform, transform);
  else sel.transition().duration(DURASI).call(perilakuZoom.transform, transform);
}

function zoomRelatif(faktor) {
  if (!svgEl.value || !perilakuZoom) return;
  const sel = select(svgEl.value);
  sel.interrupt();
  if (KURANG_GERAK) sel.call(perilakuZoom.scaleBy, faktor);
  else sel.transition().duration(250).call(perilakuZoom.scaleBy, faktor);
}

function paskan() {
  terapkan(zoomIdentity);
}

// ---- penanda (pin, garis ke pesisir) ----------------------------------------
function perbaruiPenanda(transform) {
  if (!proyeksi || !svgEl.value) return;
  const t = transform || zoomTransform(svgEl.value);
  const layar = (lonlat) => t.apply(proyeksi(lonlat));
  let xy = null;
  if (pinEl.value && pinGeo.value) {
    xy = layar([pinGeo.value.lon, pinGeo.value.lat]);
    pinEl.value.setAttribute('transform', `translate(${xy[0]},${xy[1]})`);
  }
  if (pesisirGeo.value && xy) {
    const ps = layar(pesisirGeo.value);
    if (titikPesisirEl.value) {
      titikPesisirEl.value.setAttribute('cx', ps[0]);
      titikPesisirEl.value.setAttribute('cy', ps[1]);
    }
    if (garisPesisirEl.value) {
      garisPesisirEl.value.setAttribute('x1', xy[0]);
      garisPesisirEl.value.setAttribute('y1', xy[1]);
      garisPesisirEl.value.setAttribute('x2', ps[0]);
      garisPesisirEl.value.setAttribute('y2', ps[1]);
    }
  }
  gambarSimAtas(sim ? sim.potret() : null, t);
}

// ---- gambar simulasi ------------------------------------------------------------
// Potret dari useSimulasi digambar langsung ke DOM (d3-selection) agar animasi
// tetap ringan. Lapis bawah berada di dalam <g> zoom (koordinat peta: jejak,
// jangkauan sensor, orbit); lapis atas berukuran tetap di layar (unsur, label,
// jalur komunikasi) dan diposisikan ulang setiap kali peta di-zoom/digeser.
let skProyeksi = null;                 // skenario yang lintasannya sudah diproyeksikan
let lintasanPeta = new Map();          // id -> [[x, y], ...] koordinat peta
const cacheJejak = new Map();          // id -> { awal, sampai, d }
const bulat1 = (v) => Math.round(v * 10) / 10;

function siapkanProyeksiSim() {
  const sk = sim && sim.skenario();
  if (!sk || !proyeksi || skProyeksi === sk) return Boolean(sk && proyeksi);
  skProyeksi = sk;
  lintasanPeta = new Map(sk.aktor.map((a) => [a.id, a.lintasan.map(([, lon, lat]) => proyeksi([lon, lat]))]));
  cacheJejak.clear();
  return true;
}

/** Jari-jari (km di permukaan bumi) dalam satuan peta Mercator pada lintang tertentu. */
function radiusPeta(km, lat) {
  return ((km / R_BUMI_KM) * proyeksi.scale()) / Math.cos((lat * Math.PI) / 180);
}

function dJejak(a) {
  const sk = skProyeksi;
  const asal = sk.aktorMap.get(a.id);
  const titik = lintasanPeta.get(a.id);
  if (!asal || !titik) return '';
  let awal = 0;
  while (awal < asal.lintasan.length - 1 && asal.lintasan[awal][0] < a.jejakDari) awal++;
  if (a.i < awal) return '';
  let c = cacheJejak.get(a.id);
  if (!c || c.awal !== awal || c.sampai > a.i) {
    c = { awal, sampai: awal, d: `M${bulat1(titik[awal][0])},${bulat1(titik[awal][1])}` };
  }
  for (let i = c.sampai + 1; i <= a.i; i++) c.d += `L${bulat1(titik[i][0])},${bulat1(titik[i][1])}`;
  c.sampai = a.i;
  cacheJejak.set(a.id, c);
  const kini = proyeksi([a.lon, a.lat]);
  return `${c.d}L${bulat1(kini[0])},${bulat1(kini[1])}`;
}

function gambarSimBawah(snap) {
  if (!simBawahEl.value) return;
  const akar = select(simBawahEl.value);
  const ada = Boolean(snap && proyeksi && siapkanProyeksiSim());
  const aktor = ada ? snap.aktor : [];

  // jangkauan sensor + orbit pengintaian
  const lingkar = [];
  for (const a of aktor) {
    if (a.sensor) {
      const [x, y] = proyeksi([a.lon, a.lat]);
      lingkar.push({ kunci: `s-${a.id}`, kelas: `sim-sensor sim-sensor--${a.kelas}`, x, y, r: radiusPeta(a.sensor.radiusKm, a.lat) });
    }
    if (a.orbit) {
      const [x, y] = proyeksi([a.orbit.lon, a.orbit.lat]);
      lingkar.push({ kunci: `o-${a.id}`, kelas: 'sim-orbit', x, y, r: radiusPeta(a.orbit.radiusKm, a.orbit.lat) });
    }
  }
  akar.select('.sim-bawah__sensor').selectAll('circle')
    .data(lingkar, (d) => d.kunci)
    .join('circle')
    .attr('class', (d) => d.kelas)
    .attr('cx', (d) => bulat1(d.x))
    .attr('cy', (d) => bulat1(d.y))
    .attr('r', (d) => Math.max(0.1, d.r));

  // jejak lintasan
  const jejak = aktor.filter((a) => a.tampil && a.jejakDari != null && a.i >= 0);
  akar.select('.sim-bawah__jejak').selectAll('path')
    .data(jejak, (d) => d.id)
    .join('path')
    .attr('class', (d) => `sim-jejak sim-jejak--${d.kelas === 'kontak' ? d.identitas : d.kelas}`)
    .attr('d', (d) => dJejak(d));
}

function labelUnsur(a) {
  if (a.kelas !== 'kontak') return a.label;
  return a.identitas === 'asing' ? `${a.label} · kapal asing` : `${a.label} · belum dikenal`;
}

function gambarSimAtas(snap, transform) {
  if (!simAtasEl.value) return;
  const akar = select(simAtasEl.value);
  const ada = Boolean(snap && proyeksi && svgEl.value);
  const t = ada ? (transform || zoomTransform(svgEl.value)) : null;
  const layar = (lonlat) => t.apply(proyeksi(lonlat));

  // jalur komunikasi (garis putus-putus yang "mengalir" dari pengirim ke penerima)
  const kom = ada ? snap.komunikasi.map((k) => ({ ...k, a: layar(k.dari), b: layar(k.ke) })) : [];
  akar.select('.sim-atas__kom').selectAll('line')
    .data(kom, (d) => d.kunci)
    .join('line')
    .attr('class', (d) => `sim-kom sim-kom--${d.jenis}`)
    .attr('x1', (d) => bulat1(d.a[0])).attr('y1', (d) => bulat1(d.a[1]))
    .attr('x2', (d) => bulat1(d.b[0])).attr('y2', (d) => bulat1(d.b[1]));

  // garis kontak -> pesisir terdekat (dasar penentuan satuan pengampu)
  const ps = ada && snap.pesisir ? [{ a: layar(snap.pesisir.dari), b: layar(snap.pesisir.ke) }] : [];
  const gp = akar.select('.sim-atas__pesisir');
  gp.selectAll('line').data(ps).join('line')
    .attr('class', 'sim-pesisir')
    .attr('x1', (d) => bulat1(d.a[0])).attr('y1', (d) => bulat1(d.a[1]))
    .attr('x2', (d) => bulat1(d.b[0])).attr('y2', (d) => bulat1(d.b[1]));
  gp.selectAll('circle').data(ps).join('circle')
    .attr('class', 'sim-pesisir__titik').attr('r', 3.5)
    .attr('cx', (d) => bulat1(d.b[0])).attr('cy', (d) => bulat1(d.b[1]));

  // pangkalan (setingkat kota)
  const pk = ada ? snap.pangkalan.map((p) => ({ ...p, xy: layar([p.lon, p.lat]) })) : [];
  akar.select('.sim-atas__pangkalan').selectAll('g.sim-pangkalan')
    .data(pk, (d) => d.id)
    .join((masuk) => {
      const g = masuk.append('g').attr('class', 'sim-pangkalan');
      g.append('rect').attr('x', -4.5).attr('y', -4.5).attr('width', 9).attr('height', 9).attr('rx', 1.5);
      g.append('text').attr('x', -9).attr('y', 4).attr('text-anchor', 'end').text((d) => d.nama);
      return g;
    })
    .attr('transform', (d) => `translate(${bulat1(d.xy[0])},${bulat1(d.xy[1])})`);

  // unsur & kontak
  const unsur = ada ? snap.aktor.filter((a) => a.tampil).map((a) => ({ ...a, xy: layar([a.lon, a.lat]) })) : [];
  akar.select('.sim-atas__unit').selectAll('g.sim-unit')
    .data(unsur, (d) => d.id)
    .join((masuk) => {
      const g = masuk.append('g');
      g.filter((d) => d.kelas === 'kontak').append('circle').attr('class', 'sim-unit__denyut').attr('r', 15);
      g.filter((d) => d.kelas === 'kontak').append('path').attr('class', 'sim-unit__bingkai').attr('d', BINGKAI_KONTAK);
      g.append('path').attr('class', 'sim-unit__ikon').attr('d', (d) => IKON[d.jenis] || IKON.kapal);
      g.append('text').attr('class', 'sim-unit__label')
        .attr('text-anchor', 'middle')
        .attr('y', (d) => (d.kelas === 'kontak' ? -20 : 24));
      return g;
    })
    .attr('class', (d) => `sim-unit sim-unit--${d.kelas} is-${d.identitas}`)
    .attr('transform', (d) => `translate(${bulat1(d.xy[0])},${bulat1(d.xy[1])})`)
    .call((g) => g.select('.sim-unit__ikon').attr('transform', (d) => `rotate(${Math.round(d.haluan || 0)})`))
    .call((g) => g.select('.sim-unit__label').text(labelUnsur));
}

function gambarSim(snap) {
  gambarSimBawah(snap);
  gambarSimAtas(snap);
}

// ---- pemuatan -------------------------------------------------------------
function keJalur(fitur) {
  return fitur.map((f) => ({
    kode: f.kode,
    nama: f.nama,
    d: pembuatPath(f.geo) || '',
    luas: pembuatPath.area(f.geo) || 0,
    geo: f.geo,
  }));
}

function perbaruiGarisProv(kecuali) {
  const g = garisBatas(dataProv, kecuali);
  garisProv.value = { dalam: pembuatPath(g.dalam) || '', luar: pembuatPath(g.luar) || '' };
}

async function muatNasional() {
  memuat.value = true;
  galat.value = '';
  try {
    const [dp, laut] = await Promise.all([muatPetaProvinsi(), muatLaut()]);
    dataProv = dp;
    proyeksi = geoMercator().fitExtent([[PAD, PAD], [W - PAD, H - PAD]], dataProv.koleksi);
    pembuatPath = geoPath(proyeksi);
    provinsiPaths.value = keJalur(dataProv.fitur);
    perbaruiGarisProv(null);
    negaraPaths.value = laut.fiturNegara.map((f) => ({
      kode: String(f.properties.kode),
      nama: String(f.properties.nama),
      d: pembuatPath(f) || '',
    }));
    garisZee.value = laut.garisZee.map((f) => pembuatPath(f) || '').join('');
    siap.value = true;
  } catch (e) {
    galat.value = 'Peta gagal dimuat.';
    return;
  } finally {
    memuat.value = false;
  }
  muatPantai().catch(() => { /* dimuat ulang saat titik pertama dianalisis */ });

  // simulasi sudah dimulai sebelum peta siap -> gambar & paskan kamera sekarang
  if (simAktif.value) {
    gambarSim(sim.potret());
    if (sim.putaran.value) paskanKameraSim(false);
    if (simKabSorot.value) bukaProvinsi(provOf(simKabSorot.value), { zoom: false });
    return;
  }

  // tampilkan kembali keadaan sebelumnya (mis. setelah pindah tab)
  const t = props.titik;
  if (t && t.kab && t.adaRantai) await bukaProvinsi(t.kab.provKode, { zoom: false });
  else if (!t && provTerpilih.value) await bukaProvinsi(provTerpilih.value, { animasi: false });
}

/**
 * Tampilkan kab/kota sebuah provinsi.
 *   zoom: true  -> peta memperbesar ke provinsi itu (pilihan dari tab lain / keyboard)
 *   zoom: false -> hanya lapis kab/kota yang muncul; tampilan tidak berpindah (mode pin)
 */
async function bukaProvinsi(kode, { animasi = true, zoom = true } = {}) {
  if (!pembuatPath) return;
  const info = provinsiPaths.value.find((p) => p.kode === kode);
  if (!info) return;
  if (provAktif.value && provAktif.value.kode === kode && kabPaths.value.length) {
    if (zoom && batasAktif) terapkan(transformUntuk(batasAktif), animasi);
    return;
  }

  const token = ++tokenMuat;
  galat.value = '';
  kodeGagal = null;
  try {
    const data = await muatPetaKab(kode);
    if (token !== tokenMuat) return; // sudah ada permintaan yang lebih baru
    provAktif.value = { kode, nama: info.nama };
    kabPaths.value = keJalur(data.fitur);
    const g = garisBatas(data);
    garisKab.value = { dalam: pembuatPath(g.dalam) || '', luar: pembuatPath(g.luar) || '' };
    perbaruiGarisProv(kode);
    batasAktif = pembuatPath.bounds(data.koleksi);
    if (zoom) terapkan(transformUntuk(batasAktif), animasi);
  } catch (e) {
    if (token === tokenMuat) {
      kodeGagal = kode;
      galat.value = `Peta ${info.nama} gagal dimuat.`;
    }
  }
}

/** Sembunyikan lapis kab/kota (kembali ke tampilan provinsi) tanpa mengubah zoom. */
function tutupProvinsi() {
  tokenMuat++; // batalkan pemuatan provinsi yang masih berjalan
  if (kodeGagal) galat.value = '';
  kodeGagal = null;
  provAktif.value = null;
  kabPaths.value = [];
  garisKab.value = { dalam: '', luar: '' };
  batasAktif = null;
  if (dataProv) perbaruiGarisProv(null);
}

function keNasional(fokuskan = false) {
  const kodeLama = provAktif.value ? provAktif.value.kode : null;
  tutupProvinsi();
  sorotan.value = null;
  tip.value = null;
  terapkan(zoomIdentity);
  if (fokuskan && kodeLama) fokusElemen(`.wil--prov[data-kode="${kodeLama}"]`);
}

function cobaLagi() {
  if (!dataProv || !siap.value) muatNasional();
  else if (titikGagal) tandaiTitik(titikGagal.lon, titikGagal.lat);
  else if (kodeGagal) bukaProvinsi(kodeGagal);
}

// ---- titik (pin) ------------------------------------------------------------
function keGeo(e) {
  if (!proyeksi || !svgEl.value) return null;
  const [x, y] = pointer(e, svgEl.value);
  const [mx, my] = zoomTransform(svgEl.value).invert([x, y]);
  const g = proyeksi.invert([mx, my]);
  return g && Number.isFinite(g[0]) && Number.isFinite(g[1]) ? g : null;
}

function klikPeta(e) {
  if (simTerkunci.value) return;               // simulasi berjalan: pin dimatikan
  if (simStatus.value === 'selesai') sim.ulang(); // klik setelah selesai = kembali ke mode pin
  const g = keGeo(e);
  if (g) tandaiTitik(g[0], g[1]);
}

/** Kamera ke wilayah skenario (Natuna). */
function paskanKameraSim(animasi = true) {
  const sk = sim && sim.skenario();
  if (!sk || !sk.kamera || !proyeksi) return;
  const [[lon0, lat0], [lon1, lat1]] = sk.kamera;
  const a = proyeksi([lon0, lat1]);
  const b = proyeksi([lon1, lat0]);
  terapkan(transformUntuk([[Math.min(a[0], b[0]), Math.min(a[1], b[1])], [Math.max(a[0], b[0]), Math.max(a[1], b[1])]]), animasi);
}

async function tandaiTitik(lon, lat) {
  const token = ++tokenTitik;
  pinLokal.value = { lon, lat };
  menganalisis.value = true;
  titikGagal = null;
  if (galat.value && !kodeGagal) galat.value = '';
  clearTimeout(pewaktuStatus);
  pewaktuStatus = setTimeout(() => {
    if (token === tokenTitik && menganalisis.value) menganalisisLama.value = true;
  }, JEDA_STATUS);
  try {
    const hasil = await analisisTitik(lon, lat);
    if (token !== tokenTitik) return; // sudah ada klik yang lebih baru
    emit('pin', hasil);
    pinLokal.value = null; // titik kini dipegang induk (props.titik)
  } catch (e) {
    if (token === tokenTitik) {
      titikGagal = { lon, lat };
      galat.value = 'Titik gagal dianalisis.';
    }
  } finally {
    if (token === tokenTitik) {
      menganalisis.value = false;
      menganalisisLama.value = false;
      clearTimeout(pewaktuStatus);
    }
  }
}

// keyboard: Enter pada provinsi membuka provinsi, Enter pada kab/kota menandai titik di dalamnya
async function bukaLewatKeyboard(p) {
  await bukaProvinsi(p.kode, { zoom: true });
  if (provAktif.value && provAktif.value.kode === p.kode) {
    fokusElemen('.wil--kab.is-terpilih', '.wil--kab');
  }
}

function tandaiKab(k) {
  if (simTerkunci.value) return;
  if (simStatus.value === 'selesai') sim.ulang();
  const [lon, lat] = titikWakil(k.geo);
  tandaiTitik(lon, lat);
}

function onEsc(e) {
  if (!provAktif.value) return;
  e.preventDefault();
  keNasional(true);
}

function fokusElemen(...selektor) {
  nextTick(() => {
    if (!svgEl.value) return;
    for (const s of selektor) {
      const el = svgEl.value.querySelector(s);
      if (el) { el.focus({ preventScroll: true }); return; }
    }
  });
}

// ---- koordinat kursor (mouse saja) ------------------------------------------
function gerakKursor(e) {
  if (!kursorEl.value || e.pointerType === 'touch') return;
  const g = keGeo(e);
  if (!g) { kursorEl.value.hidden = true; return; }
  kursorEl.value.textContent = formatKoordinat(g[0], g[1]).dms;
  kursorEl.value.hidden = false;
}

function sembunyikanKursor() {
  if (kursorEl.value) kursorEl.value.hidden = true;
}

// ---- tooltip & sorotan -------------------------------------------------------
function posisi(clientX, clientY) {
  if (!kanvasEl.value) return null;
  const r = kanvasEl.value.getBoundingClientRect();
  const x = clientX - r.left;
  const y = clientY - r.top;
  return { x, y, kiri: x > r.width - 230, atas: y > r.height - 70 };
}

function tampilkanTip(item, level, clientX, clientY, lewat) {
  const pos = posisi(clientX, clientY);
  if (!pos) return;
  sorotan.value = { kode: item.kode, level, nama: item.nama };
  tip.value = { kode: item.kode, level, nama: item.nama, lewat, ...pos };
}

function masukPointer(item, level, e) {
  if (sedangGeser || e.pointerType === 'touch') return; // di layar sentuh tooltip tidak membantu
  tampilkanTip(item, level, e.clientX, e.clientY, 'pointer');
}

function gerakPointer(item, level, e) {
  if (sedangGeser || e.pointerType === 'touch') return;
  const t = tip.value;
  if (t && t.kode === item.kode && t.level === level) {
    const pos = posisi(e.clientX, e.clientY);
    if (pos) tip.value = { ...t, ...pos };
  } else {
    // tooltip disembunyikan selama zoom/geser; tampilkan lagi begitu pointer bergerak
    tampilkanTip(item, level, e.clientX, e.clientY, 'pointer');
  }
}

function fokus(item, level, e) {
  // hanya untuk fokus lewat keyboard; pointer sudah ditangani pointerenter
  let lewatKeyboard = true;
  try { lewatKeyboard = e.target.matches(':focus-visible'); } catch { /* peramban lama */ }
  if (!lewatKeyboard) return;
  const r = e.target.getBoundingClientRect();
  tampilkanTip(item, level, r.left + r.width / 2, r.top + r.height / 2, 'keyboard');
}

function lepasSorot() {
  sorotan.value = null;
  tip.value = null;
}

// ---- siklus hidup -----------------------------------------------------------
// titik baru dari induk -> tampilkan kab/kota provinsinya tanpa memindah tampilan
watch(() => props.titik, (t) => {
  if (!t || !siap.value) return;
  if (t.kab && t.adaRantai) {
    if (!provAktif.value || provAktif.value.kode !== t.kab.provKode) bukaProvinsi(t.kab.provKode, { zoom: false });
  } else if (provAktif.value) {
    // titik di luar yurisdiksi: tidak ada wilayah Indonesia yang disorot
    tutupProvinsi();
  }
});

// pilihan dari tab lain (tanpa titik) -> buka provinsinya seperti biasa
watch(provTerpilih, (p) => {
  if (!p || !siap.value || props.titik || simAktif.value) return;
  if (!provAktif.value || provAktif.value.kode !== p) bukaProvinsi(p);
});

// posisikan penanda setiap kali titiknya berubah (setelah DOM diperbarui)
watch([pinGeo, pesisirGeo, pinTampil, pesisirTampil], () => perbaruiPenanda(), { flush: 'post' });

// ---- simulasi: kamera, sorotan kab/kota, bersih-bersih ----------------------------
let lepasSim = null;
if (sim) {
  // setiap kali simulasi dimulai: tutup lapis kab/kota lama, kamera ke wilayah skenario
  watch(() => sim.putaran.value, () => {
    if (!siap.value) return;
    tutupProvinsi();
    sorotan.value = null;
    tip.value = null;
    paskanKameraSim(true);
  });
  // pesisir terdekat kontak -> tampilkan kab/kota provinsinya (tanpa memindah tampilan)
  watch(simKabSorot, (kode) => {
    if (!kode || !siap.value) return;
    const p = provOf(kode);
    if (!provAktif.value || provAktif.value.kode !== p) bukaProvinsi(p, { zoom: false });
  });
  // kembali ke mode pin -> lapis simulasi dibersihkan
  watch(simStatus, (s, lama) => {
    if (s === 'idle' && lama !== 'idle') {
      gambarSim(null);
      if (!props.titik) tutupProvinsi();
    }
  });
}

onMounted(() => {
  pasangZoom();
  muatNasional();
  if (sim) lepasSim = sim.dengar((snap) => gambarSim(snap));
});

onBeforeUnmount(() => {
  tokenMuat++;
  tokenTitik++;
  clearTimeout(pewaktuStatus);
  if (lepasSim) lepasSim();
  if (svgEl.value) select(svgEl.value).interrupt().on('.zoom', null);
});
</script>

<style scoped>
.peta { display: flex; flex-direction: column; gap: 0.6rem; }

/* ---- bar: jejak + zoom ---- */
.peta__bar {
  display: flex; align-items: center; justify-content: space-between;
  gap: 0.75rem; flex-wrap: wrap;
}
.peta__jejak {
  display: flex; align-items: center; flex-wrap: wrap; gap: 0.35rem;
  min-height: 2rem; font-size: 0.9rem; color: #5a6472;
}
.peta__jejak-btn {
  border: 0; background: none; padding: 0.2rem 0.1rem; margin: 0;
  font: inherit; color: #4b7bec; cursor: pointer; border-radius: 3px;
}
.peta__jejak-btn:hover:not(:disabled) { text-decoration: underline; }
.peta__jejak-btn:disabled { color: #1e272e; font-weight: 600; cursor: default; }
.peta__jejak-btn:focus-visible { outline: 2px solid #4b7bec; outline-offset: 2px; }
.peta__sep { color: #aab2bd; }
.peta__jejak-item { color: #5a6472; }
.peta__jejak-item.is-akhir { color: #1e272e; font-weight: 600; }

.peta__kanan {
  display: flex; align-items: center; justify-content: flex-end;
  gap: 0.5rem; flex-wrap: wrap; margin-left: auto;
}
.peta__zoom { display: inline-flex; gap: 0.3rem; }

/* ---- kontrol simulasi ---- */
.peta__sim { display: inline-flex; align-items: center; gap: 0.3rem; flex-wrap: wrap; }
.peta__sbtn {
  display: inline-flex; align-items: center; gap: 0.35rem;
  height: 2rem; padding: 0 0.7rem;
  border: 1px solid #cfd6dd; border-radius: 6px; background: #fff;
  font: inherit; font-size: 0.85rem; font-weight: 600; line-height: 1; color: #2f3542; cursor: pointer;
  white-space: nowrap;
}
.peta__sbtn:hover:not(:disabled) { background: #f4f6f8; border-color: #b9c2cb; }
.peta__sbtn:focus-visible { outline: 2px solid #4b7bec; outline-offset: 1px; }
.peta__sbtn:disabled { cursor: progress; color: #7a828d; }
.peta__sbtn--utama { background: #1f3f99; border-color: #1f3f99; color: #fff; }
.peta__sbtn--utama:hover:not(:disabled) { background: #183277; border-color: #183277; }
.peta__sbtn--utama:disabled { background: #8094c4; border-color: #8094c4; color: #fff; }

.peta__laju {
  display: inline-flex; height: 2rem; padding: 2px; box-sizing: border-box;
  border: 1px solid #cfd6dd; border-radius: 6px; background: #eef1f4;
}
.peta__laju-btn {
  min-width: 2rem; padding: 0 0.35rem; border: 0; border-radius: 4px; background: transparent;
  font: inherit; font-size: 0.78rem; font-weight: 600; color: #5a6472; cursor: pointer;
}
.peta__laju-btn.is-on { background: #fff; color: #1e272e; box-shadow: 0 1px 2px rgba(30, 39, 46, 0.12); }
.peta__laju-btn:focus-visible { outline: 2px solid #4b7bec; outline-offset: 1px; }

/* layar sempit: kontrol simulasi & zoom muat satu baris (Jeda/Lanjut/Ulang ikon saja) */
@media (max-width: 560px) {
  .peta__kanan { width: 100%; justify-content: space-between; gap: 0.4rem; }
  .peta__sbtn--ringkas { width: 2rem; padding: 0; justify-content: center; }
  .peta__sbtn--ringkas .peta__sbtn-teks {
    position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap;
  }
  .peta__laju-btn { min-width: 1.8rem; }
}
.peta__zbtn {
  display: inline-flex; align-items: center; justify-content: center;
  width: 2rem; height: 2rem; padding: 0;
  border: 1px solid #cfd6dd; border-radius: 6px; background: #fff;
  font: inherit; font-size: 1.05rem; line-height: 1; color: #2f3542; cursor: pointer;
}
.peta__zbtn:hover { background: #f4f6f8; border-color: #b9c2cb; }
.peta__zbtn:focus-visible { outline: 2px solid #4b7bec; outline-offset: 1px; }

/* ---- kanvas ---- */
.peta__kanvas {
  position: relative; overflow: hidden;
  border: 1px solid #dde3e9; border-radius: 6px;
  background: #e6edf4;
}
.peta__svg {
  display: block; width: 100%; height: auto; aspect-ratio: 1000 / 540;
  cursor: crosshair; touch-action: none;
  -webkit-user-select: none; user-select: none;
}
.peta__svg:active { cursor: grabbing; }
.is-sim .peta__svg { cursor: grab; }
.is-sim .peta__svg:active { cursor: grabbing; }
.peta__laut { fill: #e6edf4; }

/* negara tetangga: daratan abu-abu hangat, beda dari laut dan dari Indonesia */
.negara {
  fill: #e7e5dc; stroke: #bab7ab; stroke-width: 0.6px;
  vector-effect: non-scaling-stroke; stroke-linejoin: round;
}

/* area hover tambahan di sekeliling wilayah (tak terlihat, hanya menangkap pointer) */
.halo {
  fill: none; stroke: transparent; stroke-width: 8px;
  stroke-linejoin: round; vector-effect: non-scaling-stroke;
  pointer-events: stroke;
}
.halo.is-mati { display: none; }
@media (pointer: coarse) {
  .halo { stroke-width: 16px; } /* jari lebih besar dari kursor */
}

/* isian wilayah */
.wil {
  stroke: none; pointer-events: fill;
  outline: none;
  transition: fill 0.12s ease;
}
/* sorotan memakai kelas (bukan :hover) agar juga menyala saat pointer berada di
   area hover tambahan, dan tidak "tertinggal" setelah diketuk di layar sentuh */
.wil--prov { fill: #ffffff; }
.wil--prov.is-sorot, .wil--prov:focus-visible { fill: #e3ebfc; }
.wil--prov.is-berisi { fill: #d3e0fb; }
.wil--prov.is-berisi.is-sorot { fill: #c6d6fa; }
.wil--prov.is-tersembunyi { visibility: hidden; pointer-events: none; }

.wil--kab { fill: #ffffff; }
.wil--kab.is-sorot, .wil--kab:focus-visible { fill: #e3ebfc; }
.wil--kab.is-terpilih { fill: #4b7bec; }

/* garis batas digambar sekali (mesh), tidak ikut menebal saat zoom */
.garis {
  fill: none; pointer-events: none;
  vector-effect: non-scaling-stroke;
  stroke-linejoin: round; stroke-linecap: round;
}
.garis--zee { stroke: #7f9ab5; stroke-width: 1px; stroke-dasharray: 5 4; }
.garis--prov-dalam { stroke: #b7c1cc; stroke-width: 0.8px; }
.garis--prov-luar { stroke: #93a0ad; stroke-width: 0.9px; }
.is-provinsi .garis--prov-dalam { stroke: #cfd6de; }
.garis--kab-dalam { stroke: #aeb8c3; stroke-width: 0.8px; }
.garis--kab-luar { stroke: #7d8a98; stroke-width: 1.1px; }
.garis--terpilih { stroke: #1f3f99; stroke-width: 2px; }
.garis--sorot { stroke: #1e272e; stroke-width: 1.6px; }

/* ---- penanda titik ---- */
.penanda { pointer-events: none; }
.penanda__garis {
  stroke: #c0392b; stroke-width: 1.4px; stroke-dasharray: 4 3; opacity: 0.85;
}
.penanda__pesisir { fill: #fff; stroke: #c0392b; stroke-width: 1.6px; }
.pin__inti { fill: #d63031; stroke: #fff; stroke-width: 2px; }
.pin__silang { stroke: #d63031; stroke-width: 2px; stroke-linecap: round; }
.pin__denyut {
  fill: rgba(214, 48, 49, 0.14); stroke: #d63031; stroke-width: 1.2px;
  transform-box: fill-box; transform-origin: center;
  animation: denyut 1.8s ease-out infinite;
}
.pin.is-menganalisis .pin__inti { fill: #7a828d; }
.pin.is-menganalisis .pin__silang,
.pin.is-menganalisis .pin__denyut { stroke: #7a828d; }
.pin.is-menganalisis .pin__denyut { fill: rgba(122, 130, 141, 0.12); }
@keyframes denyut {
  0% { transform: scale(0.55); opacity: 1; }
  100% { transform: scale(1.25); opacity: 0; }
}

/* ---- simulasi C6ISR ----
   Warna identitas: hijau = kawan, kuning = belum dikenal, merah = kapal asing.
   Bentuk ikut membedakan (bingkai belah ketupat untuk kontak), tidak hanya warna. */
.sim-bawah, .sim-atas { pointer-events: none; }
.sim-bawah :deep(.sim-sensor) {
  fill: rgba(39, 174, 96, 0.06); stroke: #27ae60; stroke-width: 1px;
  stroke-dasharray: 5 4; vector-effect: non-scaling-stroke;
}
.sim-bawah :deep(.sim-orbit) {
  fill: none; stroke: #1e8449; stroke-width: 1px; stroke-dasharray: 2 3;
  opacity: 0.8; vector-effect: non-scaling-stroke;
}
.sim-bawah :deep(.sim-jejak) {
  fill: none; stroke-width: 1.6px; stroke-linecap: round; stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.sim-bawah :deep(.sim-jejak--kawan) { stroke: #1e8449; opacity: 0.75; }
.sim-bawah :deep(.sim-jejak--tak-dikenal) { stroke: #c9a227; stroke-dasharray: 1 3; }
.sim-bawah :deep(.sim-jejak--asing) { stroke: #c0392b; stroke-dasharray: 1 3; }

.sim-atas :deep(.sim-kom) {
  stroke: #2d6cdf; stroke-width: 1.6px; stroke-linecap: round;
  stroke-dasharray: 7 5; opacity: 0.85;
  animation: sim-alir 0.9s linear infinite;
}
.sim-atas :deep(.sim-kom--data) { stroke: #0f8a8a; stroke-dasharray: 2 4; }
@keyframes sim-alir { to { stroke-dashoffset: -12; } }

.sim-atas :deep(.sim-pesisir) {
  stroke: #c0392b; stroke-width: 1.2px; stroke-dasharray: 4 3; opacity: 0.75;
}
.sim-atas :deep(.sim-pesisir__titik) { fill: #fff; stroke: #c0392b; stroke-width: 1.6px; }

.sim-atas :deep(.sim-pangkalan rect) { fill: #fff; stroke: #1e272e; stroke-width: 1.6px; }
.sim-atas :deep(.sim-pangkalan text),
.sim-atas :deep(.sim-unit__label) {
  font-size: 11px; font-weight: 600; fill: #1e272e;
  paint-order: stroke; stroke: #fff; stroke-width: 3px; stroke-linejoin: round;
}

.sim-atas :deep(.sim-unit__ikon) { stroke: #fff; stroke-width: 1.2px; stroke-linejoin: round; }
.sim-atas :deep(.sim-unit--kawan .sim-unit__ikon) { fill: #1e8449; }
.sim-atas :deep(.sim-unit--kawan .sim-unit__label) { fill: #145a32; }
.sim-atas :deep(.sim-unit__bingkai) { fill: rgba(255, 255, 255, 0.55); stroke-width: 1.6px; }
.sim-atas :deep(.sim-unit.is-tak-dikenal .sim-unit__ikon) { fill: #f1c40f; stroke: #6b5200; stroke-width: 1px; }
.sim-atas :deep(.sim-unit.is-tak-dikenal .sim-unit__bingkai) { stroke: #b7950b; stroke-dasharray: 3 2; }
.sim-atas :deep(.sim-unit.is-tak-dikenal .sim-unit__label) { fill: #7d6608; }
.sim-atas :deep(.sim-unit.is-asing .sim-unit__ikon) { fill: #d63031; }
.sim-atas :deep(.sim-unit.is-asing .sim-unit__bingkai) { stroke: #c0392b; }
.sim-atas :deep(.sim-unit.is-asing .sim-unit__label) { fill: #a93226; }
.sim-atas :deep(.sim-unit__denyut) {
  fill: none; stroke-width: 1.4px;
  transform-box: fill-box; transform-origin: center;
  animation: denyut 1.8s ease-out infinite;
}
.sim-atas :deep(.sim-unit.is-tak-dikenal .sim-unit__denyut) { stroke: #d4ac0d; }
.sim-atas :deep(.sim-unit.is-asing .sim-unit__denyut) { stroke: #d63031; }

/* panel kecil di sudut peta */
.sim-hud {
  position: absolute; left: 0.6rem; top: 0.6rem; z-index: 4;
  min-width: 11.5rem; max-width: min(17rem, calc(100% - 1.2rem)); box-sizing: border-box;
  padding: 0.45rem 0.6rem 0.5rem; border-radius: 6px;
  background: rgba(20, 30, 48, 0.86); color: #fff;
  box-shadow: 0 4px 14px rgba(20, 30, 48, 0.2);
}
.sim-hud p { margin: 0; }
.sim-hud__fiktif {
  display: inline-block; margin-bottom: 0.3rem !important;
  padding: 0.05rem 0.4rem; border-radius: 3px;
  background: #fbf0d9; color: #7a5b12;
  font-size: 0.68rem; font-weight: 700; letter-spacing: 0.02em;
}
.sim-hud__fase { font-size: 0.82rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; }
.sim-hud__k { font-weight: 500; color: #aebbd0; margin-right: 0.15rem; }
.sim-hud__k::after { content: ':'; }
.sim-hud__jam {
  margin-top: 0.1rem !important;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.78rem; color: #dfe6ef;
}
.sim-hud__t { color: #aebbd0; margin-left: 0.35rem; }
.sim-hud__jeda {
  margin-left: 0.4rem; padding: 0 0.3rem; border-radius: 3px;
  background: #f1c40f; color: #3d3000; font-family: inherit; font-size: 0.68rem; font-weight: 700;
}
.sim-hud__progres { height: 3px; margin-top: 0.4rem; border-radius: 2px; background: rgba(255, 255, 255, 0.18); overflow: hidden; }
.sim-hud__progres span {
  display: block; height: 100%; background: #6ea8ff;
  transform-origin: left center;
}

/* legenda simulasi */
.legenda__kawan { fill: #1e8449; stroke: #fff; stroke-width: 1px; }
.legenda__tak { fill: #f1c40f; stroke: #6b5200; stroke-width: 1px; }
.legenda__asing { fill: #d63031; stroke: #fff; stroke-width: 1px; }
.legenda__bingkai { fill: #fff; stroke-width: 2px; }
.legenda__bingkai--tak { stroke: #b7950b; stroke-dasharray: 3 2; }
.legenda__bingkai--asing { stroke: #c0392b; }
.legenda__sensor { fill: rgba(39, 174, 96, 0.1); stroke: #27ae60; stroke-dasharray: 3 2; }
.legenda__kom { stroke: #2d6cdf; stroke-width: 1.6px; stroke-dasharray: 5 3; fill: none; }

/* layar sempit: peta terlalu kecil untuk ditutupi — panel kecil pindah ke bawah peta */
@media (max-width: 560px) {
  .sim-hud {
    position: static; min-width: 0; max-width: none;
    border-radius: 0; box-shadow: none; padding: 0.4rem 0.6rem 0.45rem;
  }
  .sim-hud__fase { font-size: 0.76rem; }
  .sim-hud__jam { font-size: 0.74rem; }
}

/* ---- tooltip ---- */
.peta__tip {
  position: absolute; z-index: 5; pointer-events: none;
  max-width: 220px; padding: 0.35rem 0.55rem;
  background: #1e272e; color: #fff; border-radius: 4px;
  font-size: 0.82rem; line-height: 1.3;
  box-shadow: 0 4px 12px rgba(30, 39, 46, 0.18);
}
.peta__tip-nama { display: block; font-weight: 600; }
.peta__tip-aksi { display: block; margin-top: 0.1rem; font-size: 0.74rem; color: #c3cbd4; }

/* ---- koordinat kursor ---- */
.peta__kursor {
  position: absolute; right: 0.6rem; bottom: 0.6rem; z-index: 3; margin: 0;
  padding: 0.2rem 0.5rem; border-radius: 4px;
  background: rgba(30, 39, 46, 0.78); color: #fff;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.74rem; pointer-events: none; white-space: nowrap;
}
.peta__kursor[hidden] { display: none; }

/* ---- status ---- */
.peta__status {
  position: absolute; left: 0.6rem; bottom: 0.6rem; z-index: 4; margin: 0;
  padding: 0.3rem 0.6rem; border-radius: 4px;
  background: rgba(255, 255, 255, 0.94); border: 1px solid #dde3e9;
  font-size: 0.82rem; color: #3d4653;
}
.peta__status--galat { color: #b23b3b; border-color: #efc9c9; }
.peta__ulang {
  margin-left: 0.4rem; padding: 0.1rem 0.45rem;
  border: 1px solid #cfd6dd; border-radius: 4px; background: #fff;
  font: inherit; font-size: 0.8rem; color: #2f3542; cursor: pointer;
}

/* ---- kaki ---- */
.peta__kaki { display: flex; flex-direction: column; gap: 0.35rem; }
.peta__petunjuk { margin: 0; font-size: 0.82rem; color: #5a6472; }
.peta__legenda {
  display: flex; flex-wrap: wrap; gap: 0.3rem 1rem;
  margin: 0; padding: 0; list-style: none;
  font-size: 0.78rem; color: #5a6472;
}
.peta__legenda li { display: inline-flex; align-items: center; gap: 0.35rem; }
.legenda__pin { fill: #d63031; stroke: #fff; stroke-width: 1.5px; }
.legenda__zee { stroke: #7f9ab5; stroke-width: 1.4px; stroke-dasharray: 4 3; fill: none; }
.legenda__negara { fill: #e7e5dc; stroke: #bab7ab; }
.peta__sumber { margin: 0; font-size: 0.72rem; color: #8a929c; }

@media (prefers-reduced-motion: reduce) {
  .wil { transition: none; }
  .pin__denyut { animation: none; opacity: 0.6; }
  .sim-atas :deep(.sim-kom) { animation: none; }
  .sim-atas :deep(.sim-unit__denyut) { animation: none; opacity: 0.5; }
}
</style>
