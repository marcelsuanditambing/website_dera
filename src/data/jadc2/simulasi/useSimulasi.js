// ============================================================================
// useSimulasi.js — pengendali simulasi siklus C6ISR (tab "Simulasi siklus C6ISR"
// pada halaman TPT C6ISR).
//
// buatSimulasi() dipanggil sekali di halaman TPT C6ISR lalu dibagikan lewat
// provide/inject: peta (JadcPeta) menggambar unsur & kontrol, panel samping
// (JadcSimPanel) menampilkan kontak, unsur, rantai komando, log C2, laporan.
//
// Alur:
//   Mulai -> siapkan (ambil skenario terkunci, analisis posisi kontak dengan
//   analisisTitik, rantai komando dengan resolveChain) -> jalankan jam ->
//   setiap frame: keadaanPada(menit) -> peta; panel diperbarui ±10×/detik.
//
// Waktu: "detik tayang" maju sesuai kecepatan (1×/2×/4×); tempo skenario
// mengubahnya menjadi menit skenario (fase keputusan pelan, transit cepat).
// Tahap siklus (pengindraan … penilaian) dibaca dari larik `tahap` skenario.
// ============================================================================
import { ref, shallowRef, computed } from 'vue';
import { fetchSkenario } from '../index.js';
import { formatJarak, formatKoordinat } from '@/data/peta/formatTitik.js';
import {
  siapkanSkenario, menitDari, jamDari, tPlus, formatDurasi,
  keadaanPada, fasePada, tahapPada, nilaiPada, posisi, TAHAP_C6ISR,
} from './mesin.js';

export { TAHAP_C6ISR };

/** Sembilan unsur C6ISR — urutan tampilan di panel. */
export const UNSUR_C6ISR = [
  { kode: 'command', label: 'Command', singkat: 'CMD', ket: 'Keputusan dan rantai komando' },
  { kode: 'control', label: 'Control', singkat: 'CTL', ket: 'Perintah kepada unsur dan pemantauan pelaksanaannya' },
  { kode: 'communications', label: 'Communications', singkat: 'COM', ket: 'Jalur komunikasi dan tautan data antarunsur' },
  { kode: 'computers', label: 'Computers', singkat: 'CPU', ket: 'Pengolahan jejak dan analisis posisi otomatis' },
  { kode: 'cyber', label: 'Cyber-Defense', singkat: 'CYB', ket: 'Pertahanan siber: keamanan jaringan komunikasi' },
  { kode: 'combat', label: 'Combat Systems', singkat: 'CBT', ket: 'Pencegatan dan penghalauan — tanpa senjata' },
  { kode: 'intelligence', label: 'Intelligence', singkat: 'INT', ket: 'Identifikasi dan klasifikasi kontak' },
  { kode: 'surveillance', label: 'Surveillance', singkat: 'SUR', ket: 'Pengawasan wilayah dengan sensor' },
  { kode: 'reconnaissance', label: 'Reconnaissance', singkat: 'REC', ket: 'Pengintaian dekat sasaran' },
];
const UNSUR_MAP = new Map(UNSUR_C6ISR.map((u) => [u.kode, u]));
export const infoUnsur = (kode) => UNSUR_MAP.get(kode) || null;

const ID_SKENARIO = 'natuna';
const LANGKAH_ANALISIS = 4;   // menit skenario antar-analisis posisi kontak
const SELA_PANEL = 100;       // ms antar-pembaruan panel
const DT_MAKS = 0.1;          // detik; tab tersembunyi tidak membuat lompatan

export function buatSimulasi({ resolveChain } = {}) {
  // ---- keadaan reaktif (untuk panel & kontrol) ----
  const status = ref('idle');         // idle | menyiapkan | berjalan | jeda | selesai
  const galat = ref('');
  const kecepatan = ref(1);
  const info = shallowRef(null);      // { judul, label, keterangan, zonaWaktu, fase }
  const menit = ref(0);
  const progres = ref(0);
  const log = shallowRef([]);
  const kontak = shallowRef(null);
  const unit = shallowRef([]);
  const rantai = shallowRef(null);
  const kabSorot = ref(null);
  const putaran = ref(0);             // naik tiap kali simulasi dimulai (peta memaskan kamera)

  // ---- keadaan tidak reaktif ----
  let data = null;          // hasil persiapan (disimpan untuk putaran berikutnya)
  let tNyata = 0;           // detik tayang pada 1×
  let raf = 0;
  let waktuLalu = 0;
  let panelLalu = 0;
  let jumlahLog = -1;
  let potret = null;
  let tokenSiap = 0;
  const pendengar = new Set();

  const aktif = computed(() => status.value !== 'idle');
  const sedangJalan = computed(() => status.value === 'berjalan' || status.value === 'jeda');
  const fase = computed(() => (data ? fasePada(data.sk, menit.value) : 'normal'));
  const labelFase = computed(() => (info.value && info.value.fase[fase.value]) || '');
  const tahap = computed(() => (data ? tahapPada(data.sk, menit.value) : 'pengindraan'));
  const indeksTahap = computed(() => Math.max(0, TAHAP_C6ISR.findIndex((t) => t.id === tahap.value)));
  const labelTahap = computed(() => TAHAP_C6ISR[indeksTahap.value].label);
  const jam = computed(() => (data ? jamDari(data.sk, menit.value) : ''));
  const lamaBerjalan = computed(() => tPlus(menit.value));
  const unsur = computed(() => {
    const sudah = new Set();
    let kini = null;
    for (const e of log.value) {
      if (!e.unsur) continue;
      sudah.add(e.unsur);
      kini = e.unsur;
    }
    return { sudah, kini };
  });
  const laporan = computed(() => (status.value === 'selesai' && data ? buatLaporan(data.sk) : null));

  // ---- persiapan ----
  async function ringkasRantai(cache, kab) {
    if (cache.has(kab.kode)) return cache.get(kab.kode);
    let hasil = null;
    try { hasil = resolveChain ? await resolveChain(kab.kode) : null; } catch { hasil = null; }
    const ambil = (m) => {
      const e = hasil && (hasil.matra[m] || []).find((x) => !x.na && x.rantai && x.rantai.length);
      return e
        ? { rantai: e.rantai.map((n) => ({ id: n.id, nama: n.nama, tingkat: n.tingkat, markas: n.markas })), keyakinan: e.tingkat_keyakinan }
        : { rantai: [], keyakinan: null };
    };
    const r = { kab, AL: ambil('AL'), AU: ambil('AU') };
    cache.set(kab.kode, r);
    return r;
  }

  async function siapkan() {
    const sk = siapkanSkenario(await fetchSkenario(ID_SKENARIO));
    const { analisisTitik } = await import('@/data/peta/analisisTitik.js');
    const kontakA = sk.aktor.find((a) => a.kelas === 'kontak');

    // 1. analisis posisi kontak sepanjang lintasan (zona, pesisir terdekat)
    const waktu = new Set();
    const mulai = kontakA ? (kontakA.jejakDari || 0) : 0;
    for (let m = mulai; m <= sk.menitAkhir + 1e-9; m += LANGKAH_ANALISIS) waktu.add(+m.toFixed(3));
    for (const p of sk.peristiwa) if (p.analisis) waktu.add(p.menit);
    for (const k of ['masukZee', 'keluarZee']) {
      if (sk.metrik && sk.metrik[k] != null) waktu.add(+(sk.metrik[k] + 0.01).toFixed(3));
    }
    const analisis = [];
    if (kontakA) {
      const daftar = [...waktu].sort((a, b) => a - b);
      for (let i = 0; i < daftar.length; i++) {
        const p = posisi(kontakA, daftar[i]);
        analisis.push({ menit: daftar[i], hasil: await analisisTitik(p.lon, p.lat) });
        if (i % 25 === 24) await new Promise((r) => { setTimeout(r, 0); }); // beri jeda gambar
      }
    }

    // 2. kab/kota pengampu & rantai komando sejak analisis pertama (serah terima bila berganti)
    const pAnalisis = sk.peristiwa.find((p) => p.analisis);
    const mAnalisis = pAnalisis ? pAnalisis.menit : Infinity;
    const cache = new Map();
    const kabGaris = [];
    const rantaiGaris = [];
    const tambahan = [];
    let kabKini = null;
    for (const a of analisis) {
      if (a.menit < mAnalisis - 1e-9) continue;
      const h = a.hasil;
      if (!h.yurisdiksi || !h.adaRantai || !h.kab) continue;
      if (kabKini && h.kab.kode === kabKini.kode) continue;
      const r = await ringkasRantai(cache, h.kab);
      if (kabKini) {
        tambahan.push({
          menit: a.menit,
          unsur: 'command',
          teks: `Serah terima pengawasan: pesisir terdekat T-01 kini ${h.kab.nama}, ${h.kab.provNama}.`,
        });
      }
      kabKini = h.kab;
      kabGaris.push([a.menit, h.kab.kode]);
      rantaiGaris.push([a.menit, r]);
    }

    const analisisPada = (m) => {
      let hasil = null;
      for (const a of analisis) { if (a.menit <= m + 1e-9) hasil = a; else break; }
      return hasil;
    };

    // 3. isi teks log (placeholder dari analisis & rantai)
    const isi = (teks, m) => {
      const r = nilaiPada(rantaiGaris, m, rantaiGaris.length ? rantaiGaris[0][1] : null);
      const a = analisisPada(m);
      const h = a ? a.hasil : null;
      const nama = (x) => (x ? x.nama : '');
      const nilai = {
        zona: h ? (h.yurisdiksi ? h.zona.label : 'di luar yurisdiksi Indonesia') : '',
        pesisir: h && h.kab ? h.kab.nama : 'wilayah terdekat',
        prov: h && h.kab ? h.kab.provNama : '',
        jarak: h && h.jarakKm != null ? formatJarak(h.jarakKm) : '',
        'AL.rantai': r && r.AL.rantai.length ? r.AL.rantai.map(nama).join(' › ') : 'belum terdata',
        'AU.rantai': r && r.AU.rantai.length ? r.AU.rantai.map(nama).join(' › ') : 'belum terdata',
        'AL.akhir': r && r.AL.rantai.length ? nama(r.AL.rantai[r.AL.rantai.length - 1]) : 'Satuan AL pengampu',
        'AL.awal': r && r.AL.rantai.length ? nama(r.AL.rantai[0]) : 'Satuan AL pengampu',
        'AU.akhir': r && r.AU.rantai.length ? nama(r.AU.rantai[r.AU.rantai.length - 1]) : 'Satuan AU pengampu',
        'AU.awal': r && r.AU.rantai.length ? nama(r.AU.rantai[0]) : 'Satuan AU pengampu',
      };
      return teks.replace(/\{([A-Za-z.]+)\}/g, (asli, k) => (nilai[k] != null ? nilai[k] : asli));
    };

    const logPenuh = [...sk.peristiwa, ...tambahan]
      .map((p, urut) => ({ ...p, urut }))
      .sort((a, b) => a.menit - b.menit || a.urut - b.urut)
      .map((p, i) => ({
        id: i,
        menit: p.menit,
        jam: jamDari(sk, p.menit),
        unsur: p.unsur || null,
        fase: p.fase || null,
        teks: isi(p.teks, p.menit),
      }));

    return { sk, analisis, analisisPada, mAnalisis, kabGaris, rantaiGaris, logPenuh };
  }

  // ---- laporan akhir ----
  function buatLaporan(sk) {
    const m = sk.metrik || {};
    const l = sk.laporan || {};
    const wib = (x) => `${jamDari(sk, x)} ${sk.zonaWaktu || ''}`.trim();
    return {
      judul: sk.judul,
      baris: [
        { k: 'Kontak terdeteksi', v: wib(m.deteksi), ket: l.sensorDeteksi || '' },
        { k: 'Masuk ZEE Indonesia', v: wib(m.masukZee) },
        { k: 'Deteksi → klasifikasi', v: formatDurasi(m.klasifikasi - m.deteksi) },
        { k: 'Deteksi → keputusan', v: formatDurasi(m.keputusan - m.deteksi) },
        {
          k: 'Keputusan → pencegatan',
          v: formatDurasi(m.pencegatan - m.keputusan),
          ket: [l.asalKapal, m.jarakTempuhKapalKm ? `±${m.jarakTempuhKapalKm} km` : ''].filter(Boolean).join(', '),
        },
        { k: 'Kontak keluar ZEE', v: wib(m.keluarZee) },
        { k: 'Lama operasi', v: formatDurasi(m.selesai - m.deteksi), ket: 'sejak deteksi' },
        { k: 'Unsur dikerahkan', v: l.unsur || '—' },
        { k: 'Penggunaan senjata', v: 'Tidak ada — penghalauan' },
      ],
      catatan: l.catatan || '',
    };
  }

  // ---- satu langkah tampilan ----
  function kartuKontak(snap, m) {
    const k = snap.aktor.find((a) => a.kelas === 'kontak');
    if (!k || !k.tampil) return null;
    const a = data.analisisPada(m);
    const h = a ? a.hasil : null;
    return {
      label: k.label,
      nama: k.nama,
      identitas: k.identitas,
      status: k.status,
      koordinat: formatKoordinat(k.lon, k.lat),
      knot: Math.round(k.knot * 2) / 2,
      haluan: Math.round(k.haluan) % 360,
      diZee: h ? h.yurisdiksi : null,
      zona: h ? (h.yurisdiksi ? h.zona.label : 'Di luar ZEE Indonesia') : '—',
      pesisir: h && h.kab ? h.kab.nama : null,
      jarak: h && h.jarakKm != null ? formatJarak(h.jarakKm) : null,
    };
  }

  function daftarUnit(snap, m) {
    const sk = data.sk;
    return sk.aktor.filter((a) => a.kelas === 'kawan').map((a) => {
      const s = snap.aktor.find((x) => x.id === a.id);
      const p = a.perintah;
      let perintah = null;
      if (p && m >= p.dikirim - 1e-9) {
        const diterima = m >= p.diterima - 1e-9;
        perintah = { teks: p.teks, diterima, jam: jamDari(sk, diterima ? p.diterima : p.dikirim) };
      }
      return { id: a.id, nama: a.nama, matra: a.matra, jenis: a.jenis, status: s ? s.status : '', perintah };
    });
  }

  function perbarui(paksa = false) {
    if (!data) return;
    const sk = data.sk;
    const m = menitDari(sk, tNyata);
    const snap = keadaanPada(sk, m);

    // garis kontak -> pesisir terdekat (sejak analisis posisi)
    snap.pesisir = null;
    if (m >= data.mAnalisis - 1e-9) {
      const k = snap.aktor.find((a) => a.kelas === 'kontak');
      const a = data.analisisPada(m);
      if (k && k.tampil && a && a.hasil.yurisdiksi && a.hasil.titikPesisir) {
        snap.pesisir = { dari: [k.lon, k.lat], ke: a.hasil.titikPesisir };
      }
    }
    potret = snap;
    for (const fn of pendengar) fn(snap);

    // panel: dibatasi ±10×/detik, kecuali ada entri log baru
    let n = 0;
    while (n < data.logPenuh.length && data.logPenuh[n].menit <= m + 1e-9) n++;
    const sekarang = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!paksa && n === jumlahLog && sekarang - panelLalu < SELA_PANEL) return;
    panelLalu = sekarang;
    if (n !== jumlahLog) { log.value = data.logPenuh.slice(0, n); jumlahLog = n; }
    menit.value = m;
    progres.value = Math.min(1, tNyata / sk.durasiNyata);
    kontak.value = kartuKontak(snap, m);
    unit.value = daftarUnit(snap, m);
    const r = nilaiPada(data.rantaiGaris, m, null);
    if (r !== rantai.value) rantai.value = r;
    kabSorot.value = nilaiPada(data.kabGaris, m, null);
  }

  function langkah(ts) {
    raf = 0;
    if (status.value !== 'berjalan' || !data) return;
    const dt = Math.min(DT_MAKS, Math.max(0, (ts - waktuLalu) / 1000));
    waktuLalu = ts;
    tNyata = Math.min(data.sk.durasiNyata, tNyata + dt * kecepatan.value);
    const habis = tNyata >= data.sk.durasiNyata;
    perbarui(habis);
    if (habis) { status.value = 'selesai'; return; }
    raf = requestAnimationFrame(langkah);
  }

  function jalankan() {
    cancelAnimationFrame(raf);
    waktuLalu = performance.now();
    raf = requestAnimationFrame(langkah);
  }

  // ---- kontrol ----
  async function mulai() {
    if (status.value === 'menyiapkan' || status.value === 'berjalan') return;
    galat.value = '';
    if (!data) {
      const token = ++tokenSiap;
      status.value = 'menyiapkan';
      try {
        const hasil = await siapkan();
        if (token !== tokenSiap) return; // dibatalkan (Ulang/pindah tab)
        data = hasil;
        info.value = {
          judul: hasil.sk.judul,
          label: hasil.sk.label,
          keterangan: hasil.sk.keterangan,
          zonaWaktu: hasil.sk.zonaWaktu || '',
          fase: hasil.sk.fase || {},
        };
      } catch (e) {
        if (token !== tokenSiap) return;
        status.value = 'idle';
        galat.value = /401/.test(String(e && e.message))
          ? 'Skenario hanya tersedia setelah login.'
          : 'Skenario simulasi gagal dimuat.';
        return;
      }
    }
    tNyata = 0;
    jumlahLog = -1;
    status.value = 'berjalan';
    putaran.value++;
    perbarui(true);
    jalankan();
  }

  function jeda() {
    if (status.value !== 'berjalan') return;
    cancelAnimationFrame(raf);
    raf = 0;
    status.value = 'jeda';
    perbarui(true);
  }

  function lanjut() {
    if (status.value !== 'jeda') return;
    status.value = 'berjalan';
    jalankan();
  }

  /** Kembali ke awal: simulasi berhenti, peta kembali ke mode pin. */
  function ulang() {
    tokenSiap++;
    cancelAnimationFrame(raf);
    raf = 0;
    tNyata = 0;
    jumlahLog = -1;
    potret = null;
    status.value = 'idle';
    menit.value = 0;
    progres.value = 0;
    log.value = [];
    kontak.value = null;
    unit.value = [];
    rantai.value = null;
    kabSorot.value = null;
    for (const fn of pendengar) fn(null);
  }

  function aturKecepatan(k) {
    if ([1, 2, 4].includes(k)) kecepatan.value = k;
  }

  /** Peta mendaftar untuk menerima potret tiap frame. Mengembalikan fungsi pelepas. */
  function dengar(fn) {
    pendengar.add(fn);
    return () => pendengar.delete(fn);
  }

  function hentikan() {
    ulang();
    pendengar.clear();
  }

  return {
    // keadaan
    status, galat, kecepatan, info, menit, progres, log, kontak, unit, rantai, kabSorot, putaran,
    aktif, sedangJalan, fase, labelFase, tahap, indeksTahap, labelTahap, jam, lamaBerjalan, unsur, laporan,
    // data skenario untuk peta (lintasan, kamera)
    skenario: () => (data ? data.sk : null),
    potret: () => potret,
    // kontrol
    mulai, jeda, lanjut, ulang, aturKecepatan, dengar, hentikan,
  };
}
