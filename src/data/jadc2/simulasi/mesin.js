// ============================================================================
// mesin.js — inti simulasi C6ISR (fungsi murni, tanpa Vue/DOM).
//
// Seluruh keadaan simulasi adalah FUNGSI DARI WAKTU: posisi unsur, status,
// identitas kontak, jalur komunikasi, dan isi log dihitung dari "menit
// skenario". Karena itu Jeda, Ulang, dan ganti kecepatan cukup mengubah jam;
// tidak ada keadaan tersembunyi yang bisa melenceng.
//
//   detik tayang (pada 1×) --tempo--> menit skenario --> keadaanPada(menit)
//
// Format berkas skenario: lihat scripts/buat-skenario-natuna.mjs.
// ============================================================================

const R_BUMI_KM = 6371.0088;
const KM_PER_MIL_LAUT = 1.852;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

function jarakKm(lon1, lat1, lon2, lat2) {
  const p1 = rad(lat1); const p2 = rad(lat2);
  const dp = p2 - p1; const dl = rad(lon2 - lon1);
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R_BUMI_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

function arah(lon1, lat1, lon2, lat2) {
  const p1 = rad(lat1); const p2 = rad(lat2); const dl = rad(lon2 - lon1);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

// ---- waktu ------------------------------------------------------------------
function interpolasiTabel(tabel, x, kolomX, kolomY) {
  if (x <= tabel[0][kolomX]) return tabel[0][kolomY];
  for (let i = 1; i < tabel.length; i++) {
    const a = tabel[i - 1]; const b = tabel[i];
    if (x <= b[kolomX]) {
      const f = (x - a[kolomX]) / (b[kolomX] - a[kolomX] || 1);
      return a[kolomY] + f * (b[kolomY] - a[kolomY]);
    }
  }
  return tabel[tabel.length - 1][kolomY];
}

/** Detik tayang (pada kecepatan 1×) -> menit skenario. */
export const menitDari = (sk, detik) => interpolasiTabel(sk.tempo, detik, 0, 1);
/** Menit skenario -> detik tayang (pada kecepatan 1×). */
export const detikDari = (sk, menit) => interpolasiTabel(sk.tempo, menit, 1, 0);

/** "HH:MM" jam skenario untuk menit tertentu. */
export function jamDari(sk, menit) {
  const [h, m] = String(sk.jamMulai || '00:00').split(':').map(Number);
  const total = h * 60 + m + Math.floor(menit + 1e-6);
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(((total % 60) + 60) % 60).padStart(2, '0')}`;
}

/** "T+2:05" — lama berjalan sejak awal skenario. */
export function tPlus(menit) {
  const total = Math.max(0, Math.floor(menit + 1e-6));
  return `T+${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** "25 menit" / "6 jam 7 menit". */
export function formatDurasi(menit) {
  const total = Math.max(0, Math.round(menit));
  const j = Math.floor(total / 60);
  const m = total % 60;
  if (!j) return `${m} menit`;
  return m ? `${j} jam ${m} menit` : `${j} jam`;
}

// ---- lintasan -----------------------------------------------------------------
/** Indeks sampel terakhir dengan waktu <= menit (pencarian biner). */
function indeksPada(lintasan, menit) {
  let lo = 0;
  let hi = lintasan.length - 1;
  if (menit <= lintasan[0][0]) return 0;
  if (menit >= lintasan[hi][0]) return hi;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (lintasan[mid][0] <= menit) lo = mid; else hi = mid;
  }
  return lo;
}

/** Haluan & kecepatan tiap segmen (sampel i -> i+1). Segmen diam memakai haluan terdekat. */
function hitungGerak(lintasan) {
  const n = lintasan.length;
  const haluan = new Float32Array(n);
  const knot = new Float32Array(n);
  let akhir = NaN;
  for (let i = 0; i < n - 1; i++) {
    const [m0, x0, y0] = lintasan[i];
    const [m1, x1, y1] = lintasan[i + 1];
    const km = jarakKm(x0, y0, x1, y1);
    knot[i] = m1 > m0 ? (km / ((m1 - m0) / 60)) / KM_PER_MIL_LAUT : 0;
    if (km > 0.005) akhir = arah(x0, y0, x1, y1);
    haluan[i] = akhir;
  }
  haluan[n - 1] = akhir;
  // sampel awal yang diam menghadap ke arah gerak pertama
  let pertama = NaN;
  for (let i = 0; i < n; i++) if (!Number.isNaN(haluan[i])) { pertama = haluan[i]; break; }
  for (let i = 0; i < n && Number.isNaN(haluan[i]); i++) haluan[i] = Number.isNaN(pertama) ? 0 : pertama;
  return { haluan, knot };
}

/** Posisi unsur pada menit tertentu (interpolasi linear antarsampel). */
export function posisi(aktor, menit) {
  const l = aktor.lintasan;
  const i = indeksPada(l, menit);
  const a = l[i];
  const b = l[Math.min(i + 1, l.length - 1)];
  const f = b[0] > a[0] ? Math.max(0, Math.min(1, (menit - a[0]) / (b[0] - a[0]))) : 0;
  return {
    i,
    lon: a[1] + (b[1] - a[1]) * f,
    lat: a[2] + (b[2] - a[2]) * f,
    haluan: aktor.gerak.haluan[i],
    // sampel terakhir: pakai kecepatan segmen sebelumnya (unsur tetap bergerak)
    knot: aktor.gerak.knot[Math.min(i, Math.max(0, l.length - 2))],
  };
}

/** Nilai terakhir pada garis waktu [[menit, nilai], ...] yang sudah berlaku. */
export function nilaiPada(garis, menit, awal = null) {
  let v = awal;
  if (!garis) return v;
  for (const [m, isi] of garis) {
    if (m <= menit + 1e-9) v = isi; else break;
  }
  return v;
}

const dalamRentang = (r, menit) => Boolean(r) && menit >= r.mulai - 1e-9 && menit <= r.akhir + 1e-9;

// ---- persiapan ----------------------------------------------------------------
/** Validasi ringan + struktur bantu. Melempar Error bila berkas tidak sesuai. */
export function siapkanSkenario(json) {
  if (!json || json.versi !== 1 || !Array.isArray(json.tempo) || !Array.isArray(json.aktor)) {
    throw new Error('Format skenario tidak dikenal.');
  }
  const aktor = json.aktor.map((a) => {
    if (!Array.isArray(a.lintasan) || a.lintasan.length < 2) throw new Error(`Lintasan ${a.id} kosong.`);
    let jejakDari = null;
    if (a.jejak) {
      const terlihat = a.kelas === 'kontak' && Array.isArray(a.identitas)
        ? (a.identitas.find((x) => x[1] !== 'tersembunyi') || [0])[0]
        : 0;
      jejakDari = a.jejakMulai != null ? a.jejakMulai : terlihat;
    }
    return { ...a, jejakDari, gerak: hitungGerak(a.lintasan) };
  });
  const tempo = json.tempo;
  return {
    ...json,
    aktor,
    aktorMap: new Map(aktor.map((a) => [a.id, a])),
    pangkalanMap: new Map((json.pangkalan || []).map((p) => [p.id, p])),
    peristiwa: [...(json.peristiwa || [])].sort((a, b) => a.menit - b.menit),
    durasiNyata: tempo[tempo.length - 1][0],
    menitAkhir: tempo[tempo.length - 1][1],
  };
}

// ---- keadaan pada satu waktu ---------------------------------------------------
/**
 * Potret keadaan untuk digambar di peta.
 * @returns {{ menit, aktor: object[], komunikasi: object[], pangkalan: object[] }}
 */
export function keadaanPada(sk, menit) {
  const posMap = new Map();
  const aktor = sk.aktor.map((a) => {
    const p = posisi(a, menit);
    posMap.set(a.id, p);
    const identitas = a.kelas === 'kontak' ? nilaiPada(a.identitas, menit, 'tersembunyi') : 'kawan';
    // unsur yang sudah kembali ke pangkalan (mis. pesawat mendarat) tidak lagi digambar
    const kembali = a.tampilSampai != null && menit > a.tampilSampai + 1e-9;
    return {
      id: a.id,
      kelas: a.kelas,
      jenis: a.jenis,
      matra: a.matra || null,
      label: a.label,
      nama: a.nama,
      identitas,
      tampil: identitas !== 'tersembunyi' && !kembali,
      lon: p.lon,
      lat: p.lat,
      haluan: p.haluan,
      knot: p.knot,
      i: p.i,
      status: nilaiPada(a.status, menit, ''),
      sensor: a.sensor && dalamRentang(a.sensor, menit) ? { radiusKm: a.sensor.radiusKm } : null,
      orbit: a.orbit && dalamRentang(a.orbit, menit) ? { pusat: a.orbit.pusat, radiusKm: a.orbit.radiusKm } : null,
      jejakDari: a.jejakDari, // menit awal jejak lintasan, atau null (tanpa jejak)
    };
  });

  const titikNode = (id) => {
    const p = posMap.get(id);
    if (p) return [p.lon, p.lat];
    const b = sk.pangkalanMap.get(id);
    return b ? [b.lon, b.lat] : null;
  };
  const komunikasi = (sk.komunikasi || [])
    .filter((k) => dalamRentang(k, menit))
    .map((k) => ({ dari: titikNode(k.dari), ke: titikNode(k.ke), jenis: k.jenis, kunci: `${k.dari}-${k.ke}-${k.mulai}` }))
    .filter((k) => k.dari && k.ke);

  // pusat orbit mengikuti unsur yang diorbit
  for (const a of aktor) {
    if (a.orbit) {
      const p = posMap.get(a.orbit.pusat);
      if (p) { a.orbit.lon = p.lon; a.orbit.lat = p.lat; } else a.orbit = null;
    }
  }

  return { menit, aktor, komunikasi, pangkalan: sk.pangkalan || [] };
}

/** Fase yang berlaku: fase dari peristiwa terakhir yang membawa `fase`. */
export function fasePada(sk, menit) {
  let f = 'normal';
  for (const p of sk.peristiwa) {
    if (p.menit > menit + 1e-9) break;
    if (p.fase) f = p.fase;
  }
  return f;
}

export { jarakKm };

/**
 * Lima tahap siklus C6ISR pada lapis operasional CRM DERA (III.4.1):
 * pengindraan → pemahaman situasi → keputusan → penindakan → penilaian.
 */
export const TAHAP_C6ISR = [
  { id: 'pengindraan', label: 'Pengindraan' },
  { id: 'pemahaman', label: 'Pemahaman situasi' },
  { id: 'keputusan', label: 'Keputusan' },
  { id: 'penindakan', label: 'Penindakan' },
  { id: 'penilaian', label: 'Penilaian' },
];

// Cadangan untuk skenario tanpa larik `tahap`: diturunkan dari penanda fase.
const FASE_KE_TAHAP = {
  normal: 'pengindraan', surveillance: 'pengindraan', intelligence: 'pemahaman', command: 'keputusan',
  control: 'keputusan', reconnaissance: 'penindakan', combat: 'penindakan', selesai: 'penilaian',
};

/** Tahap siklus C6ISR yang berlaku pada menit skenario (id tahap). */
export function tahapPada(sk, menit) {
  if (Array.isArray(sk.tahap) && sk.tahap.length) {
    let id = sk.tahap[0].id;
    for (const t of sk.tahap) {
      if (t.mulai > menit + 1e-9) break;
      id = t.id;
    }
    return id;
  }
  return FASE_KE_TAHAP[fasePada(sk, menit)] || 'pengindraan';
}
