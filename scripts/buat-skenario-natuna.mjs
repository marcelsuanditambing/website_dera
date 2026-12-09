#!/usr/bin/env node
// ============================================================================
// buat-skenario-natuna.mjs — membangun berkas skenario simulasi C6ISR "Natuna".
//
//   node scripts/buat-skenario-natuna.mjs
//
// Keluaran: server/protected-data/jadc2/skenario/natuna.json (TERKUNCI, hanya
// dilayani lewat /api/jadc2/skenario/natuna setelah login). Dipakai oleh tab
// "Simulasi siklus C6ISR" pada halaman TPT C6ISR.
//
// Skenario FIKTIF untuk latihan. Semua unsur bernama generik, pangkalan hanya
// setingkat kota (Ranai), tanpa nomor lambung, tanpa koordinat instalasi, dan
// tanpa penggunaan senjata (penghalauan saja).
//
// Lintasan dihitung dengan kinematika sederhana di bola bumi:
//   • Kontak T-01  : masuk ZEE dari utara, lalu bergerak lambat di dalam ZEE,
//                    berhenti saat dicegat, lalu berbalik keluar ZEE.
//   • Kapal patroli: berangkat dari Ranai, mengejar (pure pursuit), lalu
//                    membayangi dan menggiring T-01 keluar ZEE.
//   • Pesawat intai: lepas landas dari Ranai, patroli, mendeteksi T-01 dengan
//                    radar, dialihkan untuk mengorbit T-01, lalu kembali.
// Batas ZEE diambil dari src/data/peta/laut.json (sama dengan yang dipakai
// peta), sehingga waktu "masuk/keluar ZEE" konsisten dengan tampilan.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { geoContains, geoDistance } from 'd3-geo';

const require = createRequire(import.meta.url);
const { feature } = require('topojson-client');

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KELUAR = path.join(AKAR, 'server', 'protected-data', 'jadc2', 'skenario', 'natuna.json');

// ---- geodesi (bola) ---------------------------------------------------------
const R = 6371.0088;   // km
const KNOT = 1.852;    // km/jam
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const jarakKm = (a, b) => geoDistance(a, b) * R;

function arah(a, b) {
  const l1 = rad(a[0]); const p1 = rad(a[1]); const l2 = rad(b[0]); const p2 = rad(b[1]);
  const y = Math.sin(l2 - l1) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(l2 - l1);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

function tujuan(a, haluan, km) {
  const d = km / R; const b = rad(haluan); const l1 = rad(a[0]); const p1 = rad(a[1]);
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [deg(l2), deg(p2)];
}

/** Bergerak dari `a` menuju `b` sejauh paling jauh `km` (berhenti di b). */
function menuju(a, b, km) {
  const d = jarakKm(a, b);
  if (d <= km || d < 1e-6) return [...b];
  return tujuan(a, arah(a, b), km);
}

/** Putar haluan `dari` menuju `ke` dengan laju belok maksimum `maks` derajat. */
function belok(dari, ke, maks) {
  const selisih = ((ke - dari + 540) % 360) - 180;
  return (dari + Math.max(-maks, Math.min(maks, selisih)) + 360) % 360;
}

// ---- data batas (umum) ------------------------------------------------------
const laut = JSON.parse(fs.readFileSync(path.join(AKAR, 'src', 'data', 'peta', 'laut.json'), 'utf8'));
const objek = (topo) => feature(topo, topo.objects[Object.keys(topo.objects)[0]]).features;
const zona = objek(laut.zona);       // seluruh laut yurisdiksi Indonesia
const negara = objek(laut.negara);
const kepri = JSON.parse(fs.readFileSync(path.join(AKAR, 'src', 'data', 'peta', 'kab', '21.json'), 'utf8'));
const daratKepri = objek(kepri);

const diYurisdiksi = (p) => zona.some((f) => geoContains(f, p));
const diDarat = (p) => daratKepri.some((f) => geoContains(f, p)) || negara.some((f) => geoContains(f, p));

// ---- titik rujukan (setingkat kota; bukan koordinat instalasi) ---------------
const RANAI = [108.383, 3.94];          // kota Ranai, ibu kota Kab. Natuna
const RANAI_LAUT = [108.418, 3.946];    // perairan di depan Ranai (kapal)
const PATROLI_A = [108.62, 5.2];        // rute patroli udara rutin (fiktif)
const PATROLI_B = [109.12, 5.72];
const KONTAK_AWAL = [108.985, 6.862];   // di utara batas ZEE

// ---- parameter (fiktif, wajar untuk latihan) ---------------------------------
const DT = 0.25;                 // langkah integrasi (menit)
const RADAR_PESAWAT_KM = 150;    // jangkauan radar pesawat intai (ilustrasi)
const RADAR_KAPAL_KM = 40;       // jangkauan radar kapal patroli (ilustrasi)
const ORBIT_KM = 18;             // jari-jari orbit pengintaian
const CEGAT_KM = 4;              // kapal dianggap "mencegat" bila sedekat ini
const KAWAL_KM = 2.5;            // jarak membayangi
const KN = { kontak: 9, kontakLambat: 3, kontakKeluar: 10, kapal: 24, kapalKawal: 14, pesawat: 200, pesawatAlih: 220 };
const JAM_MULAI = '04:35';
const DURASI_NYATA_DETIK = 70;   // lama tayang pada kecepatan 1×

// generator acak deterministik (agar berkas selalu sama)
let benih = 20261008;
const acak = () => {
  benih = (benih * 1664525 + 1013904223) % 4294967296;
  return benih / 4294967296;
};

// ============================================================================
// Tahap 1 — kontak & kapal (saling bergantung), pesawat sebelum orbit
// ============================================================================
const kontak = { pos: [...KONTAK_AWAL], haluan: 200, kn: KN.kontak, keadaan: 'masuk' };
const kapal = { pos: [...RANAI_LAUT], haluan: 20, keadaan: 'siaga' };
const jejakKontak = [];   // [menit, lon, lat] tiap langkah DT
const jejakKapal = [];
const t = {};             // waktu kejadian (menit sejak 04:35)

let diZeeSebelum = diYurisdiksi(kontak.pos);
let pusatKeliaran = null;
let gantiHaluanBerikut = 0;

for (let m = 0; m <= 900; m = +(m + DT).toFixed(4)) {
  jejakKontak.push([m, ...kontak.pos]);
  jejakKapal.push([m, ...kapal.pos]);

  // --- kejadian berbasis keadaan ---
  const diZee = diYurisdiksi(kontak.pos);
  if (diZee && !diZeeSebelum && t.masukZee == null) t.masukZee = m;
  if (!diZee && diZeeSebelum && t.keluarZee == null && t.patuh != null) t.keluarZee = m;
  diZeeSebelum = diZee;

  if (t.masukZee != null && t.berangkat == null) t.berangkat = t.masukZee + 45;
  const jarakKK = jarakKm(kapal.pos, kontak.pos);
  if (kapal.keadaan === 'cegat' && t.radarKapal == null && jarakKK <= RADAR_KAPAL_KM) t.radarKapal = m;
  if (t.keluarZee != null && m >= t.keluarZee + 30) { t.selesai = m; break; }

  // --- kontak ---
  if (kontak.keadaan === 'masuk' && t.masukZee != null && m >= t.masukZee + 95) {
    kontak.keadaan = 'berkeliaran';
    kontak.kn = KN.kontakLambat;
    pusatKeliaran = [...kontak.pos];
    t.lambat = m;
  }
  if (kontak.keadaan === 'berkeliaran' && m >= gantiHaluanBerikut) {
    const keTengah = arah(kontak.pos, pusatKeliaran);
    const jauh = jarakKm(kontak.pos, pusatKeliaran) > 5;
    kontak.haluanTarget = jauh ? keTengah + (acak() - 0.5) * 50 : 225 + (acak() - 0.5) * 140;
    gantiHaluanBerikut = m + 5 + acak() * 6;
  }
  if (kontak.keadaan === 'dicegat') {
    kontak.kn = Math.max(0.3, kontak.kn - 0.25 * DT * 4); // melambat lalu berhenti (hanyut)
    if (m >= t.patuh) { kontak.keadaan = 'keluar'; kontak.kn = KN.kontakKeluar; kontak.haluanTarget = 15; }
  }
  if (kontak.haluanTarget != null) kontak.haluan = belok(kontak.haluan, kontak.haluanTarget, 15 * DT);
  kontak.pos = tujuan(kontak.pos, kontak.haluan, kontak.kn * KNOT * (DT / 60));

  // --- kapal patroli ---
  if (kapal.keadaan === 'siaga' && t.berangkat != null && m >= t.berangkat) kapal.keadaan = 'cegat';
  if (kapal.keadaan === 'cegat') {
    kapal.haluan = belok(kapal.haluan, arah(kapal.pos, kontak.pos), 20 * DT);
    kapal.pos = tujuan(kapal.pos, kapal.haluan, KN.kapal * KNOT * (DT / 60));
    if (jarakKm(kapal.pos, kontak.pos) <= CEGAT_KM) {
      kapal.keadaan = 'dekat';
      t.cegat = m + DT;
      t.patuh = t.cegat + 15;
      kontak.keadaan = 'dicegat';
      kontak.haluanTarget = null;
    }
  } else if (kapal.keadaan === 'dekat' || kapal.keadaan === 'giring') {
    if (kapal.keadaan === 'dekat' && t.patuh != null && m >= t.patuh) kapal.keadaan = 'giring';
    const sudut = kapal.keadaan === 'dekat' ? 150 : kontak.haluan + 150; // sisi kanan-belakang
    const sasaran = tujuan(kontak.pos, sudut, KAWAL_KM);
    const lompat = (kapal.keadaan === 'dekat' ? 12 : KN.kapalKawal) * KNOT * (DT / 60);
    const baru = menuju(kapal.pos, sasaran, lompat);
    if (jarakKm(kapal.pos, baru) > 0.01) kapal.haluan = belok(kapal.haluan, arah(kapal.pos, baru), 25 * DT);
    kapal.pos = baru;
    if (t.keluarZee != null && m >= t.keluarZee + 10) {
      kapal.keadaan = 'awasi';
      kapal.titikAwasi = tujuan(kapal.pos, 195, 4);
    }
  } else if (kapal.keadaan === 'awasi') {
    const baru = menuju(kapal.pos, kapal.titikAwasi, 6 * KNOT * (DT / 60));
    if (jarakKm(kapal.pos, baru) > 0.01) kapal.haluan = belok(kapal.haluan, arah(kapal.pos, baru), 25 * DT);
    kapal.pos = baru;
  }
}

if ([t.masukZee, t.berangkat, t.radarKapal, t.cegat, t.patuh, t.keluarZee, t.selesai].some((x) => x == null)) {
  console.error('Skenario tidak lengkap:', t);
  process.exit(1);
}

// posisi kontak pada menit sembarang (interpolasi jejak DT)
function posPada(jejak, m) {
  if (m <= jejak[0][0]) return [jejak[0][1], jejak[0][2]];
  const i = Math.min(jejak.length - 2, Math.floor(m / DT));
  const a = jejak[i]; const b = jejak[i + 1];
  const f = Math.max(0, Math.min(1, (m - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
const kontakPada = (m) => posPada(jejakKontak, m);

// --- pesawat sampai orbit ---
t.alih = t.masukZee + 21; // perintah diterima, pesawat berbelok
const jejakPesawat = [];
{
  let pos = [...RANAI];
  let sasaran = PATROLI_A;
  let keadaan = 'patroli';
  for (let m = 0; m <= t.selesai; m = +(m + DT).toFixed(4)) {
    jejakPesawat.push([m, ...pos]);
    if (t.deteksi == null && jarakKm(pos, kontakPada(m)) <= RADAR_PESAWAT_KM) t.deteksi = m;
    if (keadaan === 'patroli') {
      if (m >= t.alih) keadaan = 'alih';
      else {
        if (jarakKm(pos, sasaran) < 0.5) {
          if (t.tibaPatroli == null) t.tibaPatroli = m;
          sasaran = sasaran === PATROLI_A ? PATROLI_B : PATROLI_A;
        }
        pos = menuju(pos, sasaran, (t.tibaPatroli == null ? KN.pesawat : 180) * KNOT * (DT / 60));
        continue;
      }
    }
    if (keadaan === 'alih') {
      const k = kontakPada(m);
      if (jarakKm(pos, k) <= ORBIT_KM) { t.orbit = m; break; }
      pos = menuju(pos, k, KN.pesawatAlih * KNOT * (DT / 60));
    }
  }
}
if (t.deteksi == null || t.orbit == null || !(t.deteksi < t.masukZee)) {
  console.error('Deteksi/orbit tidak sesuai rancangan:', t);
  process.exit(1);
}
t.serahTerima = t.radarKapal + 5;  // pelacakan diserahkan ke kapal; pesawat kembali

// ============================================================================
// Tahap 2 — tempo: detik tayang (pada 1×) -> menit skenario
// Waktu dipadatkan: fase keputusan berjalan pelan, transit berjalan cepat.
// ============================================================================
const bulat = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const tempo = [
  [0, 0],
  [5, t.deteksi],
  [9, t.masukZee],
  [16, t.masukZee + 10],   // klasifikasi
  [22, t.masukZee + 16],   // keputusan
  [28, t.masukZee + 24],   // perintah & komunikasi
  [34, t.orbit + 10],      // pengintaian
  [44, t.radarKapal],      // transit kapal (dipadatkan)
  [48, t.cegat],
  [53, t.patuh],
  [64, t.keluarZee],
  [DURASI_NYATA_DETIK, t.selesai],
].map(([d, m]) => [d, bulat(m)]);
for (let i = 1; i < tempo.length; i++) {
  if (!(tempo[i][1] > tempo[i - 1][1])) { console.error('Tempo tidak menaik:', tempo); process.exit(1); }
}
const menitDari = (detik) => {
  for (let i = 1; i < tempo.length; i++) {
    const [d0, m0] = tempo[i - 1]; const [d1, m1] = tempo[i];
    if (detik <= d1) return m0 + ((detik - d0) / (d1 - d0)) * (m1 - m0);
  }
  return tempo[tempo.length - 1][1];
};
const detikDari = (menit) => {
  for (let i = 1; i < tempo.length; i++) {
    const [d0, m0] = tempo[i - 1]; const [d1, m1] = tempo[i];
    if (menit <= m1) return d0 + ((menit - m0) / (m1 - m0)) * (d1 - d0);
  }
  return tempo[tempo.length - 1][0];
};

// --- orbit pesawat: sudut mengikuti waktu tayang (±6 detik per putaran pada 1×)
//     agar tetap terbaca saat waktu skenario dipadatkan ---
const pesawatAkhir = jejakPesawat.filter((s) => s[0] < t.orbit);
{
  const awal = posPada(jejakPesawat, Math.min(t.orbit, jejakPesawat[jejakPesawat.length - 1][0]));
  const theta0 = arah(kontakPada(t.orbit), awal);
  const d0 = detikDari(t.orbit);
  const d1 = detikDari(t.serahTerima);
  let pos = awal;
  for (let d = d0; d <= d1 + 1e-9; d += 0.05) {
    const m = menitDari(d);
    pos = tujuan(kontakPada(m), theta0 + 60 * (d - d0), ORBIT_KM);
    pesawatAkhir.push([m, ...pos]);
  }
  // kembali ke Ranai
  let m = pesawatAkhir[pesawatAkhir.length - 1][0];
  while (jarakKm(pos, RANAI) > 0.2) {
    m += DT;
    pos = menuju(pos, RANAI, KN.pesawat * KNOT * (DT / 60));
    pesawatAkhir.push([m, ...pos]);
  }
  t.mendarat = m;
  pesawatAkhir.push([t.selesai, ...RANAI]);
}

// ---- penipisan sampel (tiap 1 menit; orbit dibiarkan rapat) -----------------
function tipis(jejak, langkah = 1) {
  const out = [];
  let berikut = -Infinity;
  for (let i = 0; i < jejak.length; i++) {
    const s = jejak[i];
    const akhir = i === jejak.length - 1;
    if (s[0] >= berikut || akhir) { out.push(s); berikut = s[0] + langkah; }
  }
  return out;
}
const fmt = (jejak) => jejak.map(([m, lon, lat]) => [bulat(m, 3), bulat(lon, 5), bulat(lat, 5)]);

const lintasanKontak = fmt(tipis(jejakKontak.filter((s) => s[0] <= t.selesai)));
const lintasanKapal = fmt(tipis(jejakKapal.filter((s) => s[0] <= t.selesai)));
const lintasanPesawat = fmt([
  ...tipis(pesawatAkhir.filter((s) => s[0] < t.orbit)),
  ...pesawatAkhir.filter((s) => s[0] >= t.orbit && s[0] <= t.serahTerima + 1e-6),
  ...tipis(pesawatAkhir.filter((s) => s[0] > t.serahTerima + 1e-6)),
]);
for (const [nama, l] of [['kontak', lintasanKontak], ['kapal', lintasanKapal], ['pesawat', lintasanPesawat]]) {
  for (let i = 1; i < l.length; i++) {
    if (!(l[i][0] > l[i - 1][0])) { console.error(`Lintasan ${nama} tidak menaik di`, i, l[i - 1], l[i]); process.exit(1); }
  }
}

// ---- pemeriksaan: kapal tidak melintasi daratan ----------------------------------
const kandas = lintasanKapal.filter(([, lon, lat]) => diDarat([lon, lat]));
if (kandas.length) { console.error('Lintasan kapal melewati daratan:', kandas.slice(0, 5)); process.exit(1); }
const kontakDarat = lintasanKontak.filter(([, lon, lat]) => diDarat([lon, lat]));
if (kontakDarat.length) { console.error('Lintasan kontak melewati daratan'); process.exit(1); }

// ---- angka untuk teks ---------------------------------------------------------
const panjang = (jejak, dari, sampai) => {
  let km = 0;
  for (let i = 1; i < jejak.length; i++) {
    if (jejak[i][0] <= dari || jejak[i - 1][0] >= sampai) continue;
    km += jarakKm([jejak[i - 1][1], jejak[i - 1][2]], [jejak[i][1], jejak[i][2]]);
  }
  return km;
};
const jarakTempuhKapal = panjang(jejakKapal, t.berangkat, t.cegat);
const jarakDeteksiBatas = KN.kontak * KNOT * ((t.masukZee - t.deteksi) / 60);
const jarakAwalKapal = jarakKm(RANAI_LAUT, kontakPada(t.berangkat));
const tengahTransit = Math.round((t.berangkat + t.radarKapal) / 2);
const jarakTengah = jarakKm(posPada(jejakKapal, tengahTransit), kontakPada(tengahTransit));
const kmBulat = (km) => (km >= 20 ? Math.round(km / 5) * 5 : Math.round(km));

const jamDari = (menit) => {
  const [h, mm] = JAM_MULAI.split(':').map(Number);
  const total = h * 60 + mm + Math.floor(menit + 1e-6);
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

// ============================================================================
// Isi skenario
// ============================================================================
const Z = t.masukZee;
const peristiwa = [
  // --- situasi normal ---
  { menit: 0, unsur: 'surveillance', teks: 'Pesawat intai maritim AU lepas landas dari Ranai untuk patroli udara maritim rutin di Laut Natuna Utara.' },
  { menit: 0, unsur: null, teks: 'Kapal patroli AL siaga di Ranai.' },
  { menit: t.tibaPatroli, unsur: 'surveillance', teks: 'Pesawat intai tiba di rute patroli; radar pengawasan permukaan aktif.' },
  // --- surveillance ---
  { menit: t.deteksi, unsur: 'surveillance', fase: 'surveillance', teks: `Radar pesawat intai mendeteksi kontak permukaan baru, ±${kmBulat(jarakDeteksiBatas)} km di utara batas ZEE Indonesia; haluan ±200°, ${KN.kontak} knot.` },
  { menit: t.deteksi + 2, unsur: 'computers', teks: 'Sistem C2 membuat jejak T-01 dan menampilkannya di gambaran situasi maritim bersama.' },
  { menit: Z, unsur: 'surveillance', teks: 'T-01 melintasi batas ZEE Indonesia.' },
  // --- intelligence ---
  { menit: Z + 2, unsur: 'intelligence', fase: 'intelligence', teks: 'Pemeriksaan AIS: T-01 tidak memancarkan sinyal identitas (AIS).' },
  { menit: Z + 5, unsur: 'intelligence', teks: 'Panggilan radio VHF kanal 16 dilakukan dua kali — tidak dijawab.' },
  { menit: Z + 8, unsur: 'intelligence', teks: 'Pola gerak: kecepatan rendah, haluan menuju perairan dalam ZEE Indonesia.' },
  { menit: Z + 10, unsur: 'intelligence', teks: 'Klasifikasi T-01: KAPAL ASING TAK DIKENAL.' },
  // --- command (computers mengisi analisis posisi) ---
  { menit: Z + 12, unsur: 'computers', fase: 'command', analisis: true, teks: 'Analisis posisi otomatis: {zona} — pesisir terdekat {pesisir}, {prov} ({jarak}).' },
  { menit: Z + 13, unsur: 'command', teks: 'Rantai komando pengawasan wilayah: AL — {AL.rantai}; AU — {AU.rantai}.' },
  { menit: Z + 16, unsur: 'command', teks: 'Keputusan: penghalauan — cegat, bayangi, dan giring T-01 keluar ZEE Indonesia tanpa penggunaan senjata.' },
  // --- control & communications ---
  { menit: Z + 18, unsur: 'control', fase: 'control', teks: '{AL.akhir} → Kapal patroli AL di Ranai: cegat dan halau T-01.' },
  { menit: Z + 19, unsur: 'control', teks: '{AU.awal} → Pesawat intai maritim AU: alihkan ke T-01 untuk pengintaian dekat.' },
  { menit: Z + 20, unsur: 'cyber', teks: 'Jalur komunikasi terenkripsi diverifikasi — status aman.' },
  { menit: Z + 21, unsur: 'communications', teks: 'Pesawat intai: perintah diterima, berbelok menuju T-01.' },
  { menit: Z + 22, unsur: 'communications', teks: 'Kapal patroli AL: perintah diterima, persiapan lepas tambat.' },
  { menit: Z + 24, unsur: 'communications', teks: 'Koordinasi: informasi kontak T-01 dibagikan ke Bakamla.' },
  // --- reconnaissance ---
  { menit: t.orbit, unsur: 'reconnaissance', fase: 'reconnaissance', teks: 'Pesawat intai tiba di atas T-01 dan memulai orbit pengintaian.' },
  { menit: t.berangkat, unsur: 'control', teks: `Kapal patroli AL lepas tambat dari Ranai, ${KN.kapal} knot menuju T-01 (±${kmBulat(jarakAwalKapal)} km).` },
  { menit: t.orbit + 6, unsur: 'reconnaissance', teks: 'Identifikasi visual: kapal berukuran sedang (±35 m), tanpa bendera kebangsaan; nama lambung tidak terbaca.' },
  { menit: t.orbit + 8, unsur: 'communications', teks: 'Foto dan video T-01 dikirim ke pusat komando.' },
  { menit: t.orbit + 10, unsur: 'communications', teks: 'Posisi T-01 diteruskan terus-menerus dari pesawat ke kapal patroli (tautan data).' },
  { menit: t.lambat, unsur: 'surveillance', teks: 'T-01 melambat (±3 knot) dan bergerak tidak beraturan di dalam ZEE.' },
  { menit: tengahTransit, unsur: 'control', teks: `Kapal patroli AL: jarak ke T-01 ±${kmBulat(jarakTengah)} km, terus mendekat.` },
  // --- combat systems (penghalauan) ---
  { menit: t.radarKapal, unsur: 'surveillance', fase: 'combat', teks: `Radar kapal patroli AL menangkap T-01 (±${RADAR_KAPAL_KM} km).` },
  { menit: t.serahTerima, unsur: 'control', teks: 'Pelacakan T-01 diserahterimakan dari pesawat ke kapal patroli; pesawat intai kembali ke Ranai.' },
  { menit: t.cegat, unsur: 'combat', teks: 'Kapal patroli AL tiba di dekat T-01 — pencegatan.' },
  { menit: t.cegat + 3, unsur: 'combat', teks: 'Peringatan lewat radio dan pengeras suara: T-01 berada di ZEE Indonesia dan diperintahkan meninggalkan perairan.' },
  { menit: t.cegat + 8, unsur: 'combat', teks: 'Isyarat lampu dan manuver pembayangan; T-01 berhenti.' },
  { menit: t.patuh, unsur: 'combat', teks: `T-01 berbalik ke utara (±015°, ${KN.kontakKeluar} knot); kapal patroli membayangi dan menggiring dari sisi kanan-belakang.` },
  { menit: t.mendarat, unsur: 'reconnaissance', teks: 'Pesawat intai mendarat di Ranai.' },
  { menit: t.keluarZee, unsur: 'surveillance', teks: 'T-01 keluar dari ZEE Indonesia.' },
  { menit: t.keluarZee + 10, unsur: 'combat', teks: 'Kapal patroli AL menghentikan penggiringan di batas ZEE; T-01 tetap dipantau.' },
  { menit: t.selesai, unsur: 'command', fase: 'selesai', teks: 'Penghalauan selesai tanpa penggunaan senjata. Laporan dikirim ke {AL.akhir} dan {AU.awal}.' },
].map((p) => ({ ...p, menit: bulat(p.menit) }))
  .sort((a, b) => a.menit - b.menit);

const skenario = {
  versi: 1,
  id: 'natuna',
  judul: 'Kapal asing tak dikenal di ZEE Natuna',
  label: 'Skenario fiktif — latihan',
  keterangan: 'Seluruh unsur, waktu, dan kejadian bersifat fiktif untuk latihan. Rantai komando diambil dari data satuan pada TPT C6ISR; nama unsur generik.',
  zonaWaktu: 'WIB',
  jamMulai: JAM_MULAI,
  durasiNyata: DURASI_NYATA_DETIK,
  tempo,
  kamera: [[107.8, 3.62], [109.7, 7.22]],
  pangkalan: [{ id: 'ranai', nama: 'Ranai', lon: RANAI[0], lat: RANAI[1] }],
  // Lima tahap siklus C6ISR pada lapis operasional CRM DERA (III.4.1).
  // `mulai` = menit skenario saat tahap dimulai.
  tahap: [
    { id: 'pengindraan', label: 'Pengindraan', mulai: 0 },                    // patroli, deteksi radar
    { id: 'pemahaman', label: 'Pemahaman situasi', mulai: bulat(Z + 2) },      // AIS, VHF, klasifikasi, analisis posisi
    { id: 'keputusan', label: 'Keputusan', mulai: bulat(Z + 16) },             // keputusan penghalauan, perintah
    { id: 'penindakan', label: 'Penindakan', mulai: bulat(t.orbit) },          // pengintaian dekat, pencegatan, penggiringan
    { id: 'penilaian', label: 'Penilaian', mulai: bulat(t.selesai) },          // laporan penilaian, umpan balik
  ],
  fase: {
    normal: 'Situasi normal',
    surveillance: 'Surveillance',
    intelligence: 'Intelligence',
    command: 'Command',
    control: 'Control & Communications',
    reconnaissance: 'Reconnaissance',
    combat: 'Combat Systems — penghalauan',
    selesai: 'Selesai',
  },
  aktor: [
    {
      id: 'kontak',
      kelas: 'kontak',
      jenis: 'kapal',
      label: 'T-01',
      nama: 'Kapal asing tak dikenal',
      jejak: true,
      identitas: [[0, 'tersembunyi'], [bulat(t.deteksi), 'tak-dikenal'], [bulat(Z + 10), 'asing']],
      status: [
        [bulat(t.deteksi), 'Terdeteksi radar — belum dikenal'],
        [bulat(Z), 'Masuk ZEE Indonesia — dipantau'],
        [bulat(Z + 10), 'Diklasifikasi kapal asing tak dikenal'],
        [bulat(t.lambat), 'Bergerak lambat di dalam ZEE'],
        [bulat(t.cegat), 'Dicegat kapal patroli AL'],
        [bulat(t.cegat + 8), 'Berhenti — menerima peringatan'],
        [bulat(t.patuh), 'Digiring keluar ZEE'],
        [bulat(t.keluarZee), 'Di luar ZEE Indonesia — dipantau'],
      ],
      lintasan: lintasanKontak,
    },
    {
      id: 'pesawat',
      kelas: 'kawan',
      matra: 'AU',
      jenis: 'pesawat',
      label: 'Pesawat intai AU',
      nama: 'Pesawat intai maritim AU',
      jejak: false,
      tampilSampai: bulat(t.mendarat + 3), // setelah mendarat, ikon tidak digambar lagi
      sensor: { radiusKm: RADAR_PESAWAT_KM, nama: 'Radar pesawat', mulai: 0, akhir: bulat(t.mendarat) },
      orbit: { pusat: 'kontak', radiusKm: ORBIT_KM, mulai: bulat(t.orbit), akhir: bulat(t.serahTerima) },
      perintah: { teks: 'Pengintaian dekat T-01', dikirim: bulat(Z + 19), diterima: bulat(Z + 21) },
      status: [
        [0, 'Lepas landas dari Ranai — patroli rutin'],
        [bulat(t.tibaPatroli), 'Patroli udara maritim — radar aktif'],
        [bulat(t.deteksi), 'Melacak T-01 dengan radar'],
        [bulat(Z + 21), 'Dialihkan menuju T-01'],
        [bulat(t.orbit), 'Mengorbit T-01 — pengintaian dekat'],
        [bulat(t.serahTerima), 'Serah terima ke kapal; kembali ke Ranai'],
        [bulat(t.mendarat), 'Mendarat di Ranai'],
      ],
      lintasan: lintasanPesawat,
    },
    {
      id: 'kapal',
      kelas: 'kawan',
      matra: 'AL',
      jenis: 'kapal',
      label: 'Kapal patroli AL',
      nama: 'Kapal patroli AL',
      jejak: true,
      jejakMulai: bulat(t.berangkat),
      sensor: { radiusKm: RADAR_KAPAL_KM, nama: 'Radar kapal', mulai: bulat(t.berangkat), akhir: bulat(t.selesai) },
      perintah: { teks: 'Cegat dan halau T-01', dikirim: bulat(Z + 18), diterima: bulat(Z + 22) },
      status: [
        [0, 'Siaga di Ranai'],
        [bulat(Z + 18), 'Menerima perintah cegat dan halau'],
        [bulat(Z + 22), 'Persiapan lepas tambat'],
        [bulat(t.berangkat), `Menuju T-01 — ${KN.kapal} knot`],
        [bulat(t.radarKapal), 'T-01 tertangkap radar kapal'],
        [bulat(t.cegat), 'Mencegat T-01 — memberi peringatan'],
        [bulat(t.patuh), 'Membayangi dan menggiring T-01'],
        [bulat(t.keluarZee + 10), 'Mengawasi di batas ZEE'],
      ],
      lintasan: lintasanKapal,
    },
  ],
  komunikasi: [
    { dari: 'ranai', ke: 'kapal', mulai: bulat(Z + 18), akhir: bulat(Z + 24), jenis: 'perintah' },
    { dari: 'ranai', ke: 'pesawat', mulai: bulat(Z + 19), akhir: bulat(Z + 24), jenis: 'perintah' },
    { dari: 'pesawat', ke: 'ranai', mulai: bulat(t.orbit + 6), akhir: bulat(t.orbit + 12), jenis: 'data' },
    { dari: 'pesawat', ke: 'kapal', mulai: bulat(t.orbit + 10), akhir: bulat(t.serahTerima), jenis: 'data' },
    { dari: 'kapal', ke: 'ranai', mulai: bulat(t.cegat), akhir: bulat(t.patuh), jenis: 'data' },
    { dari: 'kapal', ke: 'ranai', mulai: bulat(t.keluarZee), akhir: bulat(t.selesai), jenis: 'data' },
  ],
  peristiwa,
  metrik: {
    deteksi: bulat(t.deteksi),
    masukZee: bulat(Z),
    klasifikasi: bulat(Z + 10),
    keputusan: bulat(Z + 16),
    berangkat: bulat(t.berangkat),
    pencegatan: bulat(t.cegat),
    keluarZee: bulat(t.keluarZee),
    selesai: bulat(t.selesai),
    jarakTempuhKapalKm: Math.round(jarakTempuhKapal),
  },
  laporan: {
    unsur: '1 kapal patroli AL, 1 pesawat intai maritim AU',
    sensorDeteksi: 'radar pesawat intai maritim AU',
    asalKapal: 'kapal patroli AL dari Ranai',
    catatan: 'Waktu tanggap didominasi jarak tempuh kapal dari pangkalan. Kehadiran unsur laut di dekat batas ZEE akan memperpendek waktu pencegatan.',
  },
};

fs.mkdirSync(path.dirname(KELUAR), { recursive: true });
fs.writeFileSync(KELUAR, `${JSON.stringify(skenario)}\n`);

const ringkas = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, `${jamDari(v)} (m${bulat(v, 1)}, T+${bulat(detikDari(v), 1)}s)`]));
console.log('Skenario ditulis:', path.relative(AKAR, KELUAR), `(${(fs.statSync(KELUAR).size / 1024).toFixed(1)} KB)`);
console.table(ringkas);
console.log('Jarak tempuh kapal sampai mencegat:', Math.round(jarakTempuhKapal), 'km;',
  'sampel:', { kontak: lintasanKontak.length, kapal: lintasanKapal.length, pesawat: lintasanPesawat.length });
