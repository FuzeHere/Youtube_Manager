# PRD: Manager YouTuber (pemakaian pribadi)

## Tujuan
Membantu satu manager mengelola beberapa kreator YouTube dan menjawab: **"video berikutnya sebaiknya apa, dan kenapa?"**

## Pengguna
Satu pengguna (manager). Tidak ada registrasi publik. Bahasa antarmuka: Indonesia.

## Lingkungan
- VPS kecil (1 GB RAM), satu mesin dengan 9router.
- AI lewat 9router: `http://localhost:20128/v1` (kompatibel OpenAI, perlu API key).
- Semua rahasia di `.env`, tidak pernah di repo atau frontend.

## Alur utama
1. Login → tambah kreator → hubungkan channel YouTube (OAuth).
2. Lihat dashboard analytics per kreator.
3. Kelola produksi video lewat Kanban dan kalender.
4. Kelola sponsor, invoice, dan pemasukan.
5. Tempel link video → draf `SKILL.md` → review → simpan di perpustakaan skill.
6. Post-mortem video, pelacak eksperimen, analisis komentar.

## Di luar cakupan (sementara)
Multi-user/SaaS, aplikasi mobile native, pembayaran online.

## Batasan kritis
- Cache data YouTube karena kuota API.
- Output AI selalu divalidasi dan direview manual sebelum disimpan.
- Simpan sintesis dan sumber, bukan salinan utuh transkrip.
- Panggilan AI hanya dari backend.

## Fase
Lihat roadmap (Fase 0-6). Setiap fase punya kriteria selesai yang bisa dites.
