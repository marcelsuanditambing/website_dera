# Data JADC2 (hasil konversi Excel tervalidasi)

Letakkan folder ini di: `src/data/jadc2/`

## Struktur
- `index.js` — peta 38 provinsi (PROVINSI) + `loadProvinsi(kode)` (lazy) + `satuanNasional`.
- `satuan-nasional.json` — 88 node lintas-provinsi (Kodam/Korem/Koarmada/Kodaeral/Lantamal/Koopsud).
- `provinsi/{kode}.json` — per provinsi: `wilayah`, `satuan` (leaf lokal: Kodim/Koramil/Posal/Lanal/Lanud), `pemetaan`.

## Cara pakai (langkah 2 — composable)
```js
import { satuanNasional, loadProvinsi, PROVINSI } from '@/data/jadc2';
const data = await loadProvinsi('72');           // muat Sulteng saat dipilih
const semuaSatuan = [...satuanNasional, ...data.satuan];
// bangun Map by id, lalu telusuri induk_id untuk merakit rantai komando.
```

## Catatan
- `tingkat_keyakinan`: `tinggi` = terverifikasi (PP 68/2014 + Perpres 84/2025); `sedang`/`rendah` = perlu ditinjau (tampilkan badge + `sumber`).
- Rantai tiap leaf sudah lengkap sampai Korem di file provinsi; Kodam ke atas di `satuan-nasional.json` (selalu dimuat).

## Simulasi C6ISR (tab Simulasi → tombol **Mulai**)
Skenario fiktif untuk latihan: kapal asing tak dikenal masuk ZEE Natuna, dideteksi,
diidentifikasi, rantai komando dianalisis, lalu digiring keluar ZEE (tanpa senjata).

- `simulasi/mesin.js` — inti simulasi (fungsi murni): tempo waktu, posisi unsur, status, komunikasi.
- `simulasi/useSimulasi.js` — pengendali Mulai/Jeda/Lanjut/Ulang/kecepatan; dipasang di `views/TptC6isr.vue` (halaman TPT C6ISR)
  dan dibagikan ke `JadcPeta.vue` (gambar di peta) serta `JadcSimPanel.vue` (panel samping) lewat `provide/inject`.
- Berkas skenario **terkunci login**: `server/protected-data/jadc2/skenario/natuna.json`,
  dilayani oleh `GET /api/jadc2/skenario/natuna`.
- Membuat ulang berkas skenario (mis. setelah mengubah parameter): `node scripts/buat-skenario-natuna.mjs`.
- Rantai komando di simulasi diambil dari data JADC2 yang sama (`resolveChain`), dengan
  posisi kontak dianalisis oleh `src/data/peta/analisisTitik.js`.
- Aturan isi skenario: nama unsur generik, pangkalan setingkat kota (Ranai), tanpa nomor lambung,
  tanpa koordinat instalasi, tanpa penggunaan senjata; label "Skenario fiktif — latihan" selalu tampil.
