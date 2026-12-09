# DERA — Arsitektur Referensi Pertahanan Berbasis C6ISR

Demo web tesis **"Perancangan Arsitektur Referensi Pertahanan Berbasis C6ISR dan Penerapannya pada
Kementerian Pertahanan RI"** (Magister Informatika ITB). DERA = *Defense Enterprise Reference Architecture*.

- Frontend: Vue 3 + Vite (vue-router, d3, topojson).
- Backend: Node/Express — menyajikan SPA dan API; konten Bab IV dan TPT C6ISR terkunci login
  (JWT di cookie HttpOnly, password disimpan sebagai hash bcrypt).

## Halaman

| Rute | Isi | Akses |
|---|---|---|
| `/` | **DERA** (Bab III): struktur DERA interaktif (versi klik Gambar III.2), tiga lapis, komponen, KR, metamodel | publik |
| `/arsitektur` | **Arsitektur Kemhan RI** (Bab IV): roda TOGAF ADM yang bisa diklik; tiap fase menampilkan *Masukan dari DERA* (Tabel III.23 dan IV.1) lalu isi subbabnya. Fase G dan H redup (di luar lingkup penerapan). | login |
| `/roadmap` | **Roadmap 2026–2030** (IV.7–IV.8): Gambar IV.15, tahap migrasi + arsitektur transisi, kartu WP-01–WP-07 dengan saringan prioritas, ketergantungan paket | login |
| `/tpt-c6isr` | **TPT C6ISR** — Tampilan Pemantauan Terpusat (prototipe ABB-04): cari wilayah, rantai komando, dan *Simulasi siklus C6ISR* | login |
| `/jadc2` | dialihkan ke `/tpt-c6isr` (tautan lama) | — |

## Struktur folder

```
website_dera/
├── index.html, vite.config.js, package.json
├── Dockerfile, docker-compose.yml       # satu container: SPA + API
├── public/favicon.svg
├── scripts/
│   ├── konten/                          # naskah tesis (docx) -> JSON konten
│   ├── buat-skenario-natuna.mjs         # skenario simulasi siklus C6ISR
│   └── buat-peta.py, potong-laut.py     # data peta (butuh data-sumber/)
├── server/
│   ├── server.js                        # Express: login, API, gambar
│   ├── .env.example                     # salin ke .env (JANGAN di-commit)
│   ├── protected-data/                  # arsitektur.json, roadmap.json, jadc2/*
│   └── protected-assets/                # gambar tesis (lihat DAFTAR-GAMBAR.md)
└── src/
    ├── data/dera/dera.json              # isi Bab III (publik, ikut bundel)
    ├── components/                      # AdmWheel, StrukturDera, SectionTree, PhaseBlocks, jadc2/*
    └── views/                           # Landing (DERA), Arsitektur, Roadmap, TptC6isr, Login
```

## Menjalankan

**Pengembangan** (dua terminal):

```bash
# terminal 1 — backend (butuh server/.env, lihat AUTH-SETUP.md)
cd server && npm install && npm start

# terminal 2 — frontend (Vite mem-proxy /api ke localhost:8080)
npm install && npm run dev
```

**Produksi (Docker):**

```bash
docker compose up -d --build      # port 5173 di host -> 8080 di container
```

## Gambar tesis (PNG sementara → SVG)

Semua gambar ada di `server/protected-assets/` dan dipanggil **tanpa ekstensi**, mis.
`/api/assets/gambar-iv-15-roadmap-arsitektur`. Server memilih berkas pertama yang ada dengan urutan
`.drawio.svg` → `.svg` → `.webp` → `.png` → `.jpg`. Jadi cukup **unggah SVG dengan nama dasar yang
sama**; SVG otomatis dipakai dan PNG boleh dihapus. Tidak perlu mengubah kode atau JSON.

Gambar `gambar-iii-*` (DERA) publik; gambar lain hanya untuk pengguna yang login.

**17 gambar yang masih PNG (diambil dari PDF tesis) — ganti dengan SVG:**

| Gambar | Judul | Nama berkas (tanpa ekstensi) | Akses |
|---|---|---|---|
| III.1 | Alur Analisis Kebutuhan Arsitektur Referensi | `gambar-iii-1-alur-analisis-kebutuhan` | publik |
| III.2 | Struktur DERA | `gambar-iii-2-struktur-dera` | publik |
| III.3 | Metamodel DERA | `gambar-iii-3-metamodel-dera` | publik |
| III.4 | Capability Reference Model DERA | `gambar-iii-4-capability-reference-model` | publik |
| III.5 | Pola Arsitektur Lintas Domain C6ISR | `gambar-iii-5-pola-lintas-domain-c6isr` | publik |
| III.6 | Architecture Building Blocks DERA | `gambar-iii-6-architecture-building-blocks` | publik |
| III.7 | Kedudukan DERA dalam Enterprise Continuum | `gambar-iii-7-dera-dalam-enterprise-continuum` | publik |
| III.8 | Pemanfaatan DERA pada Siklus ADM | `gambar-iii-8-pemanfaatan-dera-pada-adm` | publik |
| IV.1 | Ruang Lingkup Arsitektur | `gambar-iv-1-ruang-lingkup-arsitektur` | login |
| IV.2 | Penilaian Kapabilitas Kemhan RI pada Capability Reference Model | `gambar-iv-2-penilaian-kapabilitas-crm` | login |
| IV.3 | Konsep Solusi Arsitektur Target | `gambar-iv-3-konsep-solusi-arsitektur-target` | login |
| IV.5 | Value Stream Kemhan RI | `gambar-iv-5-value-stream-kemhan` | login |
| IV.9 | Arsitektur Data Target | `gambar-iv-9-arsitektur-data-target` | login |
| IV.11 | Model Integrasi Aplikasi Target | `gambar-iv-11-model-integrasi-aplikasi-target` | login |
| IV.13 | Arsitektur Teknologi Target | `gambar-iv-13-arsitektur-teknologi-target` | login |
| IV.14 | Ketergantungan Paket Pekerjaan | `gambar-iv-14-ketergantungan-paket-pekerjaan` | login |
| IV.15 | Roadmap Arsitektur | `gambar-iv-15-roadmap-arsitektur` | login |

> Gambar IV.5 pada PDF beresolusi rendah (1065 × 550 piksel), jadi sebaiknya diganti lebih dulu.

**6 gambar yang sudah SVG** (diambil dari repo `transformasi_kemhan`, isinya sama dengan tesis):

| Gambar | Judul | Nama berkas | Akses |
|---|---|---|---|
| IV.4 | Struktur Organisasi dan Tata Kerja Kemhan RI | `gambar-iv-4-struktur-organisasi-kemhan` | login |
| IV.6 | Business Capability Map Kemhan RI | `gambar-iv-6-business-capability-map` | login |
| IV.7 | Struktur Organisasi To-Be Kemhan RI | `gambar-iv-7-struktur-organisasi-to-be` | login |
| IV.8 | Business Capability Map Kemhan RI To-Be | `gambar-iv-8-business-capability-map-to-be` | login |
| IV.10 | Aplikasi Baseline | `gambar-iv-10-aplikasi-baseline` | login |
| IV.12 | Arsitektur Teknologi Baseline | `gambar-iv-12-arsitektur-teknologi-baseline` | login |

## Konten dari naskah tesis

| Berkas | Isi | Akses |
|---|---|---|
| `src/data/dera/dera.json` | Bab III (DERA) | publik |
| `server/protected-data/arsitektur.json` | Bab IV (IV.1–IV.8) | login |
| `server/protected-data/roadmap.json` | IV.7.3–IV.7.6 dan IV.8 (Tabel IV.28–IV.35) | login |

Ketiganya dibuat otomatis dari docx tesis. Bila naskah berubah, jalankan ulang (berkas JSON akan ditimpa):

```bash
pip install -r scripts/konten/requirements.txt
python3 scripts/konten/build_content.py path/ke/tesis.docx .
```

Skrip membaca gaya judul `Bab`, `SubBab`, `SubSubBab`, `SubsubsubbabHeading4` dan keterangan `Caption`
pada docx. Nama berkas gambar diatur di `scripts/konten/names.py`.

## TPT C6ISR dan simulasi siklus C6ISR

- Data satuan, wilayah, dan skenario ada di `server/protected-data/jadc2/` (nama folder dan endpoint
  `/api/jadc2/*` dipertahankan agar skrip data lama tetap berjalan).
- Skenario dibuat ulang dengan `node scripts/buat-skenario-natuna.mjs` (perlu `npm install` lebih dulu).
- Aturan skenario: nama unsur generik, label **"Skenario fiktif — latihan"** selalu tampil, tanpa
  penggunaan senjata, tanpa nomor lambung, tanpa koordinat instalasi.
- Lima tahap siklus C6ISR mengikuti lapis operasional CRM (III.4.1). Awal tiap tahap disimpan pada larik
  `tahap` di skenario:

| Tahap | Mulai pada |
|---|---|
| 1. Pengindraan | awal patroli (termasuk deteksi radar) |
| 2. Pemahaman situasi | pemeriksaan AIS (Z+2) |
| 3. Keputusan | keputusan penghalauan (Z+16) |
| 4. Penindakan | pesawat intai tiba di atas kontak (pengintaian dekat) |
| 5. Penilaian | penghalauan selesai; laporan penilaian tampil |

## Data sumber peta (tidak disertakan)

Folder `data-sumber/` (±150 MB, data mentah peta) tidak ikut karena hanya dipakai untuk membangun ulang
`src/data/peta/` dan `server/protected-data/jadc2/`, yang hasilnya sudah ada di repo ini. Bila perlu,
salin folder itu dari repo `transformasi_kemhan`. Folder ini sudah masuk `.gitignore` agar tidak
ter-commit.

## Push ke GitHub (repo `website_dera`)

**Pertama kali** (repo masih kosong):

```bash
unzip website_dera.zip && cd website_dera
git init -b main
git add .
git commit -m "DERA: demo arsitektur referensi pertahanan berbasis C6ISR"
git remote add origin https://github.com/<akun>/website_dera.git
git push -u origin main
```

**Memperbarui** repo yang sudah ada: salin isi zip menimpa folder klon (folder `.git` tetap), lalu:

```bash
git add -A
git commit -m "Perbarui konten DERA"
git push
```

`server/.env` tidak ikut di zip dan sudah di-*gitignore*. Cara membuatnya ada di [AUTH-SETUP.md](AUTH-SETUP.md).
