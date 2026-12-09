<template>
  <div class="sd" role="group" aria-label="Struktur DERA (versi interaktif Gambar III.2)">
    <!-- Lapis 1: Fondasi -->
    <section class="lp lp--fondasi">
      <button type="button" class="lp__title" :class="{ on: active === 'fondasi' }" @click="pick('fondasi')">
        Fondasi DERA <span class="lp__no">III.3</span>
      </button>
      <div class="row row--3">
        <button v-for="k in ['tujuan', 'prinsip', 'kosakata']" :key="k" v-bind="box(k)" @click="pick(k)">
          <span class="bx__t">{{ LABEL[k] }}</span><span class="bx__no">{{ no(k) }}</span>
        </button>
      </div>
    </section>

    <!-- Lapis 2: Model Referensi -->
    <section class="lp lp--model">
      <button type="button" class="lp__title" :class="{ on: active === 'model' }" @click="pick('model')">
        Model Referensi DERA <span class="lp__no">III.4</span>
      </button>
      <div class="model">
        <div class="model__main">
          <button v-bind="box('crm', 'bx--crm')" @click="pick('crm')">
            <span class="bx__t"><strong>{{ LABEL.crm }}</strong></span><span class="bx__no">{{ no('crm') }}</span>
          </button>
          <div class="row row--4">
            <button v-for="k in ['bra', 'dra', 'ara', 'tra']" :key="k" v-bind="box(k, 'bx--dom')" @click="pick(k)">
              <span class="bx__t"><strong>{{ LABEL[k] }}</strong></span><span class="bx__no">{{ no(k) }}</span>
            </button>
          </div>
          <button v-bind="box('pola', 'bx--pola')" @click="pick('pola')">
            <span class="bx__t"><strong>{{ LABEL.pola }}</strong></span><span class="bx__no">{{ no('pola') }}</span>
          </button>
          <button v-bind="box('abb', 'bx--abb')" @click="pick('abb')">
            <span class="bx__t"><strong>{{ LABEL.abb }}</strong></span><span class="bx__no">{{ no('abb') }}</span>
          </button>
        </div>
        <button v-bind="box('aspek', 'bx--aspek')" @click="pick('aspek')">
          <span class="bx__t">{{ LABEL.aspek }}</span><span class="bx__no">{{ no('aspek') }}</span>
        </button>
      </div>
    </section>

    <!-- Lapis 3: Panduan Penerapan -->
    <section class="lp lp--panduan">
      <button type="button" class="lp__title" :class="{ on: active === 'panduan' }" @click="pick('panduan')">
        Panduan Penerapan DERA <span class="lp__no">III.5</span>
      </button>
      <div class="row row--4">
        <button v-for="k in ['continuum', 'adm', 'adopsi', 'kesesuaian']" :key="k" v-bind="box(k)" @click="pick(k)">
          <span class="bx__t">{{ LABEL[k] }}</span><span class="bx__no">{{ no(k) }}</span>
        </button>
      </div>
    </section>

    <!-- Bagian Bab III yang menautkan komponen (tidak tergambar pada Gambar III.2) -->
    <div class="terkait">
      <span class="terkait__k">Bagian terkait</span>
      <button v-for="k in ['kebutuhan', 'metamodel', 'kebijakan']" :key="k" v-bind="box(k, 'bx--chip')" @click="pick(k)">
        <span class="bx__t">{{ LABEL[k] }}</span><span class="bx__no">{{ no(k) }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  active: { type: String, default: null },
  nomor: { type: Object, default: () => ({}) }, // id komponen -> nomor subbab
});
const emit = defineEmits(['select']);

// Label kotak mengikuti teks pada Gambar III.2
const LABEL = {
  tujuan: 'Tujuan Strategis dan Ruang Lingkup',
  prinsip: 'Prinsip Arsitektur Pertahanan',
  kosakata: 'Kosakata',
  crm: 'Capability Reference Model Berbasis C6ISR (CRM)',
  bra: 'Business Reference Architecture (BRA)',
  dra: 'Data Reference Architecture (DRA)',
  ara: 'Application Reference Architecture (ARA)',
  tra: 'Technology Reference Architecture (TRA)',
  pola: 'Pola Arsitektur Lintas Domain C6ISR',
  abb: 'Standar dan Building Blocks',
  aspek: 'Aspek lintas domain: keamanan, interoperabilitas, tata kelola, dan kepatuhan',
  continuum: 'Kedudukan dalam Enterprise Continuum',
  adm: 'Pemanfaatan pada Fase ADM',
  adopsi: 'Mekanisme Adopsi dan Penyesuaian',
  kesesuaian: 'Kriteria Kesesuaian Arsitektur',
  kebutuhan: 'Kebutuhan arsitektur referensi (KR-01–KR-10)',
  metamodel: 'Metamodel DERA',
  kebijakan: 'Penautan dengan Kebijakan Umum Pertahanan Negara',
};

const no = (k) => props.nomor[k] || '';
function box(k, extra = '') {
  return {
    type: 'button',
    class: ['bx', extra, { on: props.active === k }],
    'aria-pressed': props.active === k,
    title: 'Baca: ' + LABEL[k],
  };
}
function pick(k) {
  emit('select', k);
}
</script>

<style scoped>
.sd { display: grid; gap: 0.7rem; max-width: 980px; margin: 0 auto; }

/* ---- lapis ---- */
.lp { border: 2px solid; border-radius: 12px; padding: 0.55rem 0.8rem 0.8rem; }
.lp--fondasi { background: #d5e8d4; border-color: #82b366; --title: #1d6b1d; --bx-bg: #f0fbe9; --bx-line: #2d6a2d; }
.lp--model { background: #dae8fc; border-color: #6c8ebf; --title: #0d5f85; --bx-bg: #ffffff; --bx-line: #6c8ebf; }
.lp--panduan { background: #e1d5e7; border-color: #9673a6; --title: #5b2a86; --bx-bg: #f5f5f5; --bx-line: #666666; }

.lp__title {
  font: inherit;
  border: 0;
  background: none;
  padding: 0.1rem 0.2rem;
  margin: 0 0 0.45rem;
  cursor: pointer;
  color: var(--title);
  font-weight: 800;
  font-size: 1.12rem;
  font-family: 'Times New Roman', Georgia, serif;
  border-radius: 6px;
}
.lp__title:hover,
.lp__title.on { text-decoration: underline; text-underline-offset: 3px; }
.lp__title:focus-visible { outline: 3px solid #fa6800; outline-offset: 2px; }
.lp__no { font-family: Arial, Helvetica, sans-serif; font-size: 0.72rem; font-weight: 700; opacity: 0.75; margin-left: 0.3rem; }

.row { display: grid; gap: 0.6rem; }
.row--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.row--4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }

.model { display: grid; grid-template-columns: minmax(0, 1fr) 170px; gap: 0.6rem; }
.model__main { display: grid; gap: 0.55rem; }

/* ---- kotak komponen ---- */
.bx {
  position: relative;
  font: inherit;
  font-family: 'Times New Roman', Georgia, serif;
  font-size: 0.98rem;
  line-height: 1.25;
  color: #111;
  background: var(--bx-bg);
  border: 2px solid var(--bx-line);
  border-radius: 8px;
  padding: 0.75rem 0.6rem 1.05rem;
  min-height: 3.6rem;
  display: grid;
  place-items: center;
  text-align: center;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.bx:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(23, 33, 58, 0.16); }
.bx:focus-visible { outline: 3px solid #17213a; outline-offset: 2px; }
.bx.on { box-shadow: 0 0 0 3px #fa6800, 0 6px 16px rgba(250, 104, 0, 0.25); }
.bx__no {
  position: absolute;
  right: 0.4rem;
  bottom: 0.2rem;
  font-family: Arial, Helvetica, sans-serif;
  font-size: 0.66rem;
  font-weight: 700;
  color: rgba(17, 17, 17, 0.5);
}

.bx--crm { background: #ffcc99; border-color: #d79b00; }
.bx--dom { background: #b1ddf0; border-color: #10739e; }
.bx--pola { background: #fff2cc; border-color: #d6b656; }
.bx--abb { background: #ffffcc; border-color: #d6b656; }
.bx--aspek { background: #f8cecc; border-color: #b85450; font-size: 0.95rem; padding: 0.8rem 0.7rem 1.2rem; }

/* ---- bagian terkait ---- */
.terkait {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  padding: 0.6rem 0.8rem;
  border: 2px dashed #c9cfda;
  border-radius: 12px;
  background: #fafbfc;
}
.terkait__k { font-size: 0.8rem; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; color: #6b7488; margin-right: 0.3rem; }
.bx--chip {
  --bx-bg: #ffffff;
  --bx-line: #c68a12;
  display: inline-flex;
  align-items: baseline;
  gap: 0.45rem;
  min-height: 0;
  padding: 0.45rem 0.85rem;
  font-family: Arial, Helvetica, sans-serif;
  font-size: 0.86rem;
  font-weight: 600;
  border-radius: 999px;
  border-width: 1.5px;
}
.bx--chip .bx__no { position: static; color: #c68a12; }

@media (max-width: 820px) {
  .row--4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .model { grid-template-columns: 1fr; }
}
@media (max-width: 520px) {
  .row--3,
  .row--4 { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  .bx { transition: none; }
}
</style>
