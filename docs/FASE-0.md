# Spesifikasi Fase 0: Fondasi

## Cakupan
1. Proyek `server/` (Fastify+TS) dan `web/` (React+Vite+Tailwind).
2. DB SQLite + Drizzle, migrasi awal: users, sessions, creators, settings, audit_logs.
3. Auth satu pengguna: seed dari `ADMIN_EMAIL`/`ADMIN_PASSWORD` (argon2), sesi cookie httpOnly.
4. CRUD kreator (nama, niche, catatan, status) + audit log.
5. `AIService`: klien OpenAI-compatible ke 9router, env `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL_DEFAULT`; mapping fitur→model; endpoint `GET /api/ai/health`.
6. Halaman **Pengaturan → Koneksi YouTube**: panduan langkah (Google Cloud project, aktifkan YouTube Data & Analytics API, layar persetujuan, OAuth client, redirect URI), form Client ID/Secret, tombol "Hubungkan" (aktif penuh di Fase 1).
7. `.env.example`, config Caddy, unit systemd.

## Kriteria selesai
- `npm run build` dan `npm test` lolos.
- Login berhasil; tanpa login semua `/api/*` (kecuali login) mengembalikan 401.
- Manager bisa menambah, mengubah, menghapus kreator.
- `/api/ai/health` menampilkan status 9router (ok/gagal, tanpa membocorkan key).
- Halaman panduan YouTube tampil dan menyimpan Client ID/Secret (secret terenkripsi).
