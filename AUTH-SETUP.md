# Login — Setup & Deploy

Halaman **DERA** (`/`) publik. **Arsitektur Kemhan RI**, **Roadmap**, dan **TPT C6ISR** hanya bisa dibuka
setelah login. Data dan gambar halaman terkunci **tidak ikut ke bundel publik**: semuanya dilayani backend
hanya jika sesi sah (tanpa login → HTTP 401). Gambar Bab III (`gambar-iii-*`) tetap publik.

Satu container Node/Express menyajikan SPA **dan** API. Sesi = JWT di cookie **HttpOnly** (`dera_session`,
berlaku 7 hari). Kredensial disimpan sebagai **hash bcrypt** di `server/.env` (tidak pernah di-commit).

---

## 1) Buat `server/.env` (sekali)

```bash
cd server
npm install                        # agar skrip hash bisa dipakai
npm run hash -- "kata-sandi-anda"  # -> salin hash (diawali $2a$12$...)
openssl rand -hex 32               # -> salin secret acak
cp .env.example .env               # lalu isi nilainya
```

Isi `server/.env`:

```ini
APP_USERNAME=dera
APP_PASSWORD_HASH=<hash dari npm run hash>
SESSION_SECRET=<hasil openssl rand -hex 32>
NODE_ENV=production
PORT=8080
```

> `APP_PASSWORD_HASH` dan `SESSION_SECRET` **wajib**; server menolak start bila kosong.
> Dengan `NODE_ENV=production`, cookie hanya dikirim lewat HTTPS. Untuk uji lokal tanpa HTTPS pakai
> `NODE_ENV=development`.

---

## 2) Deploy

```bash
git pull origin main
docker compose up -d --build
```

Port host **5173** dipetakan ke port 8080 di container. `server/.env` dibaca lewat `env_file` di
`docker-compose.yml`.

---

## 3) Mengganti username / password

- **Password:** `cd server && npm run hash -- "KataSandiBaru"`, tempel ke `APP_PASSWORD_HASH`, lalu
  `docker compose up -d --build`.
- **Username:** ubah `APP_USERNAME`, lalu rebuild.

> Catatan: nama cookie sesi berubah dari `sd_session` (situs lama) menjadi `dera_session`, sehingga sesi
> lama otomatis tidak berlaku.

---

## Catatan keamanan

- `server/.env` berisi rahasia dan **sudah di-gitignore**. Jangan pernah di-commit.
- Pakai kata sandi yang panjang (frasa). Bila repo publik dan hash bocor, kata sandi pendek mudah ditebak
  secara offline.
- Saat ini satu login bersama. Pembagian peran (mis. dua peran login) belum diterapkan.
