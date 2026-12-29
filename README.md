# Manager YouTuber

Web app pribadi untuk mengelola kreator YouTube, disiapkan untuk berjalan ringan di VPS kecil (1 GB RAM) bersama 9router.

## Fitur Fase 0 (Fondasi)
- Autentikasi satu akun (admin) menggunakan `argon2id` dan sesi cookie `HttpOnly`.
- Proteksi penuh seluruh endpoint `/api/*` (kecuali `POST /api/auth/login`) yang mengembalikan `401` tanpa sesi valid.
- Manajemen kreator (tambah, ubah, hapus, filter) dengan pencatatan `audit_logs`.
- Lapisan `AIService` (`server/src/ai/AIService.ts`) terhubung ke 9router (OpenAI-compatible) dengan pemetaan fitur → model dan endpoint cek kesehatan `GET /api/ai/health`.
- Halaman **Pengaturan → Koneksi YouTube**: panduan setup Google Cloud + OAuth, form Client ID & Client Secret (secret dienkripsi AES-256-GCM di SQLite), dan persiapan tombol hubungkan untuk Fase 1.
- Konfigurasi deployment siap pakai: `deploy/Caddyfile` dan `deploy/manager-youtube.service`.

## Mulai Cepat (Lokal)

1. Salin berkas environment:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Isi `.env`, terutama:
   - `ENCRYPTION_KEY` (string acak minimal 32 karakter)
   - `ADMIN_EMAIL` dan `ADMIN_PASSWORD`
   - `AI_BASE_URL` dan `AI_API_KEY` (dari dashboard 9router)
3. Instal dependensi dan jalankan:
   ```powershell
   npm install
   npm run build
   npm start
   ```
   Untuk mode pengembangan (hot reload):
   ```powershell
   npm run dev:server
   npm run dev:web
   ```

## Pengujian & Build
```powershell
npm test
npm run build
```

## Deploy di VPS Kecil (Caddy + systemd)
1. Build proyek (`npm ci && npm run build`) di `/opt/manager-youtube`.
2. Siapkan `/opt/manager-youtube/.env` dengan `NODE_ENV=production`, `APP_URL=https://domain-anda.com`, `ENCRYPTION_KEY` acak, dan `AI_BASE_URL=http://127.0.0.1:20128/v1`.
3. Pasang unit systemd dari `deploy/manager-youtube.service` dan konfigurasi reverse proxy dari `deploy/Caddyfile`.
