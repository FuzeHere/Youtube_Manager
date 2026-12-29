# Aturan Proyek untuk AI Agent

## Konteks
Web app pribadi untuk manager YouTuber. Baca `docs/PRD.md` dan `docs/SCHEMA.md` sebelum mengubah apa pun.

## Stack (jangan diganti tanpa izin)
- Backend: Node.js (ESM) + Fastify + TypeScript
- DB: SQLite (better-sqlite3, WAL) + Drizzle ORM
- Frontend: React + Vite + Tailwind (SPA, bahasa Indonesia)
- Penjadwal: node-cron. Antrean: tabel `jobs`. Tanpa Redis.
- Server: Caddy + systemd

## Struktur
```
server/   backend (src/, drizzle/)
web/      frontend
docs/     PRD, skema, spek fase
```

## Aturan
- Kerjakan **satu fitur per tugas**; commit kecil.
- Wajib ada test untuk logika backend; jalankan `npm test` dan `npm run build` sebelum menyatakan selesai.
- Rahasia hanya di `.env` (ada `.env.example`). Jangan log atau commit rahasia, dan jangan kirim ke frontend.
- Token OAuth dienkripsi di DB.
- Panggilan AI hanya lewat `server/src/ai/AIService.ts` (base URL, key, dan mapping fitur→model dari env/config).
- Output AI wajib divalidasi skema (zod) dan direview manusia sebelum disimpan.
- Hemat memori: tanpa dependensi berat, tanpa proses tambahan.
- Teks UI dalam bahasa Indonesia; kode dan nama variabel dalam bahasa Inggris.
- Jangan mengakali autentikasi atau batasan akses apa pun.
