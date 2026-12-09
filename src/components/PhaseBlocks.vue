<template>
  <div class="blocks">
    <template v-for="(b, i) in blocks" :key="i">
      <!-- Butir bernomor ("1. Organisasi. ...") atau berkode ("ABB-01 Layanan ..., yaitu ...") -->
      <p v-if="b.t === 'p' && butir(b.v)" class="para para--item" :class="{ 'para--kode': butir(b.v).kode }">
        <span class="item-no">{{ butir(b.v).no }}</span>
        <span><strong v-if="butir(b.v).lead">{{ butir(b.v).lead }}</strong>{{ butir(b.v).rest }}</span>
      </p>

      <!-- Paragraf (b.b = judul butir bernomor, ditebalkan) -->
      <p v-else-if="b.t === 'p'" class="para" :class="{ 'para--lead': b.b }">{{ b.v }}</p>

      <!-- Kotak pernyataan (mis. visi arsitektur) -->
      <blockquote v-else-if="b.t === 'quote'" class="quote">{{ b.v }}</blockquote>

      <!-- Tautan ke halaman lain di website -->
      <p v-else-if="b.t === 'link'" class="cta-wrap">
        <router-link :to="b.to" class="cta">{{ b.label }} <span aria-hidden="true">→</span></router-link>
      </p>

      <!-- Slot kartu (mis. layer C6ISR); isinya disediakan halaman pemakai -->
      <slot v-else-if="b.t === 'layers'" name="layers" />

      <!-- Gambar (lebar opsional lewat b.w); b.hotspots = area yang bisa diklik -->
      <figure v-else-if="b.t === 'fig'" class="fig">
        <div class="fig-frame" :style="b.w ? { maxWidth: b.w } : null">
          <img :src="b.src" :alt="b.cap" loading="lazy" />
          <button
            v-for="h in b.hotspots || []"
            :key="h.id"
            type="button"
            class="hotspot"
            :class="{ active: h.id === activeHotspot }"
            :style="{ left: h.x + '%', top: h.y + '%', width: h.w + '%', height: h.h + '%' }"
            :aria-label="'Buka ' + (h.label || h.id)"
            :aria-pressed="h.id === activeHotspot"
            :title="h.label"
            @click="$emit('hotspot', h.id)"
          />
        </div>
        <figcaption v-if="b.cap">
          {{ b.cap }}
          <a class="fig-open" :href="b.src" target="_blank" rel="noopener">Perbesar ↗</a>
        </figcaption>
        <p v-if="(b.hotspots || []).length" class="fig-hint">Klik salah satu layer pada gambar untuk membaca rinciannya.</p>
      </figure>

      <!-- Tabel -->
      <div v-else-if="b.t === 'table'" class="table-wrap">
        <p v-if="b.title" class="table-title">{{ b.title }}</p>
        <table>
          <thead v-if="b.header && b.header.length">
            <tr><th v-for="(c, j) in b.header" :key="j">{{ c }}</th></tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, r) in b.rows"
              :key="r"
              :class="{ 'row-head': row.length === 1 && cols(b) > 1 }"
            >
              <td v-if="row.length === 1 && cols(b) > 1" :colspan="cols(b)">{{ row[0] }}</td>
              <template v-else>
                <td v-for="(c, k) in row" :key="k">{{ c }}</td>
              </template>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<script setup>
defineProps({
  blocks: { type: Array, default: () => [] },
  activeHotspot: { type: String, default: null },
});
defineEmits(['hotspot']);
function cols(b) { return (b.header && b.header.length) || 1; }

// Butir bernomor: "1. Horizon waktu. Arsitektur ..." atau "1. Wajib, yaitu komponen ..."
// -> { no, lead (ditebalkan), rest }. Judul butir hanya ditebalkan bila pendek.
const cache = new Map();
function butir(v) {
  if (cache.has(v)) return cache.get(v);
  let out = null;
  // butir berkode, mis. penjelasan ABB di bawah Tabel III.20
  const k = /^((?:ABB|KR|WP)-\d{2})\s+([^.;:]{2,90}?)(, yaitu .+)$/s.exec(v);
  if (k) {
    out = { no: k[1], lead: k[2], rest: k[3], kode: true };
    cache.set(v, out);
    return out;
  }
  const m = /^(\d{1,2})\.\s+(.+)$/s.exec(v);
  if (m) {
    const isi = m[2];
    const titik = /^([^.;:,]{2,45}\.)(\s.+)$/s.exec(isi);
    const koma = /^([^.;:]{2,60}?)(, (?:yaitu|yang|sebagai|berdasarkan) .+)$/s.exec(isi);
    const lead = titik || koma;
    out = { no: m[1] + '.', lead: lead ? lead[1] : '', rest: lead ? lead[2] : isi };
  }
  cache.set(v, out);
  return out;
}
</script>

<style scoped>
.para {
  max-width: 70ch;
  margin: 0 0 1.05rem;
  line-height: 1.72;
  color: #454f6b;
  font-size: 1.02rem;
  text-align: justify;
  overflow-wrap: break-word;
}
.para--item {
  display: grid;
  grid-template-columns: 1.9rem minmax(0, 1fr);
  margin-bottom: 0.65rem;
  text-align: left;
}
.para--kode { grid-template-columns: 4.6rem minmax(0, 1fr); }
.item-no { font-weight: 700; color: #c68a12; }
.para--item strong { color: #17213a; }
.para--lead {
  margin: 1.3rem 0 0.35rem;
  font-weight: 700;
  color: #17213a;
  text-align: left;
}

.quote {
  max-width: 70ch;
  margin: 0.4rem 0 1.4rem;
  padding: 1rem 1.25rem;
  border-left: 4px solid #c68a12;
  background: #fff8e6;
  border-radius: 0 10px 10px 0;
  color: #17213a;
  font-size: 1.05rem;
  font-style: italic;
  line-height: 1.65;
}

.cta-wrap { margin: -0.4rem 0 1.4rem; text-align: center; }
.cta {
  display: inline-block;
  padding: 0.55rem 1rem;
  border-radius: 9px;
  background: #fa6800;
  color: #fff;
  font-weight: 700;
  font-size: 0.92rem;
  text-decoration: none;
  transition: filter 0.15s ease;
}
.cta:hover { filter: brightness(1.06); }
.cta:focus-visible { outline: 3px solid #17213a; outline-offset: 2px; }

.fig { margin: 0.6rem 0 1.4rem; background: transparent; }
.fig-frame { position: relative; margin: 0 auto; }
.fig-frame img {
  display: block;
  width: 100%;
  max-width: 100%;
  height: auto;
}
.fig figcaption {
  margin-top: 0.5rem;
  text-align: center;
  font-size: 0.85rem;
  color: #6b7488;
}
.fig-open {
  margin-left: 0.5rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: #c68a12;
  text-decoration: none;
  white-space: nowrap;
}
.fig-open:hover { text-decoration: underline; }
.fig-hint {
  margin: 0.25rem 0 0;
  text-align: center;
  font-size: 0.82rem;
  color: #fa6800;
  font-weight: 600;
}

.hotspot {
  position: absolute;
  border: 0;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  transition: background 0.15s ease, box-shadow 0.15s ease;
}
.hotspot:hover { background: rgba(23, 33, 58, 0.08); box-shadow: 0 0 0 2px rgba(23, 33, 58, 0.35); }
.hotspot:focus-visible { outline: 3px solid #17213a; outline-offset: 2px; }
.hotspot.active { background: rgba(250, 104, 0, 0.12); box-shadow: 0 0 0 3px #fa6800; }

.table-wrap { margin: 1.1rem 0 1.5rem; max-width: 100%; overflow-x: auto; }
.table-title { font-size: 0.9rem; font-weight: 700; color: #17213a; margin: 0 0 0.5rem; }
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
  background: #ffffff;
  border: 1px solid #e2e5ea;
  border-radius: 10px;
  overflow: hidden;
}
th {
  text-align: left;
  background: #f0eee8;
  color: #17213a;
  font-weight: 700;
  padding: 0.6rem 0.8rem;
  border-bottom: 2px solid #e2e5ea;
}
td {
  padding: 0.55rem 0.8rem;
  border-bottom: 1px solid #e2e5ea;
  color: #454f6b;
  line-height: 1.5;
  vertical-align: top;
  overflow-wrap: break-word;
  white-space: pre-line; /* sel berisi beberapa baris/butir dari tesis */
}
.row-head td { background: #faf9f6; font-weight: 700; color: #17213a; }
tr:last-child td { border-bottom: 0; }

@media (prefers-reduced-motion: reduce) {
  .hotspot, .cta { transition: none; }
}
</style>
