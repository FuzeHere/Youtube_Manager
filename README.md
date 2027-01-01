# Personal YouTube Manager

Web app pribadi (*self-hosted*, ringan untuk VPS 1 GB RAM) yang bertindak sebagai **manager YouTube pribadi untuk 1 channel**. Aplikasi ini terhubung langsung ke channel Anda melalui Google OAuth 2.0 (hanya izin baca), menarik data real dari **YouTube Data API v3** dan **YouTube Analytics API**, serta siap terintegrasi dengan **9router** (OpenAI-compatible) untuk analisis AI.

---

## Fitur Utama & Status Roadmap

| Fase | Status | Cakupan |
| :--- | :---: | :--- |
| **Fase 0 — Fondasi** | ✅ Selesai | Autentikasi 1 akun (`argon2id`, cookie `HttpOnly`), proteksi penuh `/api/*`, enkripsi kredensial AES-256-GCM, `AIService` 9router (filter model combo + cache health-check 5 menit), log aktivitas. |
| **Fase 1 — Konsep & UI** | ✅ Selesai | Fokus ke 1 channel pribadi & antarmuka **Dark Creator Studio** (`Ringkasan`, `Video & Skrip`, `Komentar`, `Chat Manager AI`, `Pengaturan`). |
| **Fase 2 — OAuth & Sync Data Real** | ✅ Selesai | OAuth 2.0 YouTube (`readonly`), auto-refresh token terenkripsi, sinkronisasi profil & statistik channel, 50 video terbaru, serta metrik tambahan YouTube Analytics (watch time, AVD, retensi). |
| **Fase 3 — Analisis Video & Skrip AI** | 🔜 Berikutnya | Analisis performa metrik video & evaluasi efektivitas skrip (draf maupun video tayang) berdasarkan pola data real channel. |
| **Fase 4 — Komentar Seluruh Video** | 🔜 Berikutnya | Agregasi komentar dari seluruh video, pengelompokan pertanyaan/masukan/ide audiens, dan ringkasan AI. |
| **Fase 5 — Chat Manager AI** | 🔜 Berikutnya | Tanya jawab langsung dengan Personal Manager AI yang memahami konteks data real channel, video, skrip, dan komentar. |

---

## Tech Stack

- **Backend**: Node.js (ESM), Fastify 5, TypeScript, Zod, Argon2id
- **Database**: SQLite (`better-sqlite3`, mode WAL) + Drizzle ORM
- **Frontend**: React 19, Vite 6, Tailwind CSS v4, Lucide Icons
- **AI Gateway**: 9router (OpenAI-compatible) melalui `server/src/ai/AIService.ts`
- **Deployment**: Caddy (HTTPS otomatis) + `systemd`

## Struktur Proyek

```text
.
├── server/          # Backend Fastify, skema & migrasi Drizzle, layanan YouTube & AI
│   ├── src/
│   │   ├── ai/      # AIService (9router OpenAI-compatible, filter combo & cache)
│   │   ├── db/      # Skema SQLite, koneksi WAL, seeding admin awal
│   │   ├── routes/  # Endpoint REST & OAuth callback
│   │   └── services/# Logika auth, audit, settings terenkripsi, dan YouTube API
│   ├── drizzle/     # Migrasi SQL Drizzle
│   └── test/        # Unit & integration test (Vitest)
├── web/             # Frontend SPA (React + Vite + Tailwind, bahasa Indonesia)
├── docs/            # PRD dan rancangan skema database
└── deploy/          # Contoh Caddyfile dan unit systemd
```

---

## Keamanan & Privasi

- **Rahasia hanya di `.env`**: `.env`, `data/`, `*.db`, `client_secret*.json`, dan kunci privat lainnya sudah diabaikan oleh `.gitignore`.
- **Enkripsi di database**: `Client Secret`, `access_token`, dan `refresh_token` YouTube dienkripsi dengan **AES-256-GCM** di SQLite dan tidak pernah dikirim ulang ke browser.
- **Izin baca saja (`readonly`)**: Scope OAuth YouTube dibatasi pada:
  - `https://www.googleapis.com/auth/youtube.readonly`
  - `https://www.googleapis.com/auth/yt-analytics.readonly`
  Aplikasi tidak dapat mengunggah, mengedit, atau menghapus konten di channel Anda.
- **Panggilan AI hanya dari backend**: API key 9router tidak pernah terekspos ke frontend, dan output AI wajib divalidasi dengan `zod`.

---

## Mulai Cepat (Lokal)

### Prasyarat
- **Node.js 22+** (disarankan LTS / 24+)
- *(Opsional untuk fitur AI)* Server **9router** yang dapat diakses beserta API key-nya

### 1. Salin & isi `.env`

```powershell
Copy-Item .env.example .env
```

Generate `ENCRYPTION_KEY` acak (64 karakter hex):

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Isi variabel utama di `.env`:
- `ENCRYPTION_KEY` — hasil generate acak di atas
- `ADMIN_EMAIL` & `ADMIN_PASSWORD` — kredensial akun pemilik tunggal (di-seed otomatis saat DB kosong)
- `AI_BASE_URL` & `AI_API_KEY` — URL dan API key dari dashboard 9router (contoh lokal: `http://127.0.0.1:20128/v1`)
- `AI_MODEL_DEFAULT` — nama model/combo default di 9router (opsional: `AI_MODEL_*` per fitur)
- `AI_TIMEOUT_MS` — batas waktu request ke 9router (default: `20000`)

### 2. Instal dependensi & jalankan

```powershell
npm install
npm run build
npm start
```

Buka `http://localhost:3000`.

Untuk mode pengembangan (*hot reload*, jalankan di 2 terminal terpisah):

```powershell
npm run dev:server
npm run dev:web
```

---

## Setup Google Cloud & YouTube OAuth (Gratis)

1. Buat project baru di [Google Cloud Console](https://console.cloud.google.com/) (tanpa billing/kartu kredit).
2. Di **APIs & Services → Library**, aktifkan **YouTube Data API v3** dan **YouTube Analytics API**.
3. Di **OAuth consent screen**, pilih **External**, isi info dasar aplikasi, lalu tambahkan email akun YouTube Anda pada **Test users**.
4. Di **Credentials → Create Credentials → OAuth client ID**, pilih **Web application**.
5. Tambahkan **Authorized redirect URI**:
   - Lokal: `http://localhost:3000/api/youtube/oauth/callback`
   - Produksi: `https://domain-anda.com/api/youtube/oauth/callback`
6. Simpan **Client ID** dan **Client Secret** di aplikasi melalui menu **Pengaturan → Koneksi YouTube**, lalu klik **Hubungkan Channel YouTube**.

> **Catatan:** Selama OAuth consent screen berstatus **Testing**, Google memberi masa berlaku *refresh token* **7 hari**. Jika kedaluwarsa, cukup klik **Hubungkan Ulang Channel YouTube** di menu Pengaturan. Peringatan *"Google hasn't verified this app"* adalah hal normal untuk project pribadi — pilih **Advanced → Continue**.

---

## Pengujian & Build

```powershell
npm test
npm run build
```

Untuk membuat migrasi database baru setelah mengubah `server/src/db/schema.ts`:

```powershell
npm run db:generate
```

---

## Deploy di VPS Kecil (Caddy + systemd)

1. Clone repo ke `/opt/manager-youtube`, lalu jalankan:
   ```bash
   npm ci && npm run build
   ```
2. Buat `/opt/manager-youtube/.env` dengan `NODE_ENV=production`, `APP_URL=https://domain-anda.com`, `ENCRYPTION_KEY` acak (min. 32 karakter), `ADMIN_PASSWORD` kuat, dan `AI_BASE_URL=http://127.0.0.1:20128/v1`.
3. Pasang unit service dari [`deploy/manager-youtube.service`](deploy/manager-youtube.service) dan konfigurasi reverse proxy dari [`deploy/Caddyfile`](deploy/Caddyfile).
4. Tambahkan `https://domain-anda.com/api/youtube/oauth/callback` ke *Authorized redirect URIs* di Google Cloud Console.

---

## Dokumentasi Terkait

- [PRD (`docs/PRD.md`)](docs/PRD.md)
- [Skema Database (`docs/SCHEMA.md`)](docs/SCHEMA.md)
- [Catatan Fase 0 (`docs/FASE-0.md`)](docs/FASE-0.md)
