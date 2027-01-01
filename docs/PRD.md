# PRD: Personal YouTube Manager (1 Kreator / 1 Channel)

## Tujuan
Menjadi **manager YouTube pribadi** untuk satu kreator (satu channel) yang menganalisis channel berdasarkan **data real** dari YouTube Data API v3 dan YouTube Analytics API, lalu membantu menjawab: **"video saya sejauh ini bagaimana, skrip ini seberapa efektif, apa kata semua penonton di komentar, dan langkah berikutnya apa?"**

## Pengguna
Satu pengguna (pemilik channel pribadi). Tidak ada registrasi publik. Bahasa antarmuka: Indonesia.

## Lingkungan
- VPS kecil (1 GB RAM), satu mesin dengan 9router (atau akses LAN ke 9router).
- AI lewat 9router (kompatibel OpenAI, perlu API key) — model combo diambil otomatis dari `/v1/models`.
- Semua rahasia hanya di `.env` atau terenkripsi di SQLite (`AES-256-GCM`), tidak pernah di repo atau frontend.

## Fitur Inti
1. **Koneksi 1 Channel YouTube Pribadi (OAuth 2.0)**
   - Hubungkan satu channel YouTube milik sendiri.
   - Sinkronisasi data real (statistik harian channel, daftar video yang di-upload, metrik video, dan komentar seluruh video) dengan cache di SQLite agar hemat kuota API.
2. **Ringkasan Channel (Dashboard)**
   - Pantau status channel YouTube, video yang sudah dianalisis, komentar terkumpul, dan koneksi AI 9router (model combo aktif).
3. **Analisis Video & Evaluasi Efektivitas Skrip**
   - Analisis metrik real video yang sudah di-upload (views, likes, jumlah komentar, watch time, rata-rata durasi tonton, retensi/CTR jika tersedia).
   - Evaluasi efektivitas skrip (baik skrip video yang sudah tayang maupun draf skrip baru) berdasarkan pola performa data real channel.
4. **Agregasi Komentar Seluruh Video**
   - Kumpulkan komentar dari seluruh video di channel dalam satu tempat.
   - Kelompokkan pertanyaan penonton, masukan/kritik, ide konten dari audiens, dan ringkasan sentimen agar mudah ditindaklanjuti.
5. **Chat Personal Manager AI**
   - Tanya jawab langsung dengan Personal Manager AI yang memahami konteks data real channel, metrik video, skrip, dan komentar.

## Di luar cakupan (sementara)
Multi-user/SaaS, manajemen banyak kreator/agensi, aplikasi mobile native, pembayaran online.

## Batasan kritis
- Cache data YouTube di SQLite karena kuota API.
- Output AI selalu divalidasi skema (`zod`) dan direview manusia sebelum disimpan.
- Simpan sintesis dan referensi sumber yang relevan, hemat ruang DB & RAM.
- Panggilan AI hanya dari backend lewat `server/src/ai/AIService.ts`.
- Token OAuth dienkripsi di DB (`AES-256-GCM`).

## Roadmap Fase
- **Fase 0 (Selesai)**: Fondasi auth 1 akun (`argon2id`, cookie `HttpOnly`), konfigurasi `.env`, `AIService` 9router (filter model combo), dan penyimpanan kredensial OAuth YouTube terenkripsi.
- **Fase 1 (Aktif)**: Realign konsep ke Personal YouTube Manager (1 channel) + pembaruan PRD/Skema + redesign UI/UX Pro Max (**Dark Creator Studio**).
- **Fase 2**: OAuth 2.0 YouTube untuk 1 channel pribadi + sinkronisasi data real channel & daftar video (beserta metrik YouTube Data + Analytics).
- **Fase 3**: Analisis performa video & evaluasi efektivitas skrip berbasis data real dengan AI.
- **Fase 4**: Agregasi komentar seluruh video + klasifikasi & ringkasan wawasan audiens AI.
- **Fase 5**: Chat Personal Manager AI yang terhubung langsung ke konteks data real channel, video, skrip, dan komentar.
