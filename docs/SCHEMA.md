# Skema Database (SQLite, Drizzle)

Semua tabel punya `id` (integer PK), `created_at`, `updated_at`.

## Fase 0 (Aktif)
- **users**: `email`, `password_hash` (satu baris akun pemilik channel).
- **sessions**: `user_id`, `token_hash`, `expires_at`.
- **settings**: `key`, `value` (mis. `youtube_client_id`; secret dienkripsi AES-256-GCM).
- **audit_logs**: `actor`, `action`, `entity`, `entity_id`, `detail_json`.
- **creators** *(legacy Fase 0)*: masih dipertahankan sementara agar test Fase 0 tetap hijau; akan digantikan penuh oleh `youtube_channel` di Fase 2.

## Fase 2 — Koneksi 1 Channel & Data Real YouTube
- **youtube_channel**: `channel_id`, `channel_title`, `channel_handle`, `thumbnail_url`, `access_token_enc`, `refresh_token_enc`, `expires_at`, `scopes`, `last_synced_at` (maks. 1 baris channel pribadi; token terenkripsi).
- **channel_stats_daily**: `date`, `views`, `subscribers`, `watch_minutes`, `avg_view_duration_sec`, `likes`, `comments`.
- **videos**: `youtube_video_id` (unique), `title`, `description`, `thumbnail_url`, `published_at`, `duration_sec`, `views`, `likes`, `comments_count`, `watch_minutes`, `avg_view_duration_sec`, `avg_view_percentage`, `impressions`, `ctr`, `metrics_json`, `synced_at`.

## Fase 3 — Skrip & Evaluasi Efektivitas AI
- **video_scripts**: `video_id` (nullable FK ke `videos.id` — kosong jika draf video baru), `title`, `script_body`, `analysis_json` (skor efektivitas, kekuatan hook, kelemahan alur, perbandingan dengan pola data real channel), `analyzed_at`, `status` (`draft` / `approved`).

## Fase 4 — Agregasi & Analisis Komentar Seluruh Video
- **video_comments**: `video_id` (FK ke `videos.id`), `youtube_comment_id` (unique), `author_name`, `text`, `like_count`, `published_at`, `sentiment` (`positive` / `neutral` / `negative`), `category` (`question` / `feedback` / `idea` / `praise` / `other`), `is_read`.
- **comment_digests**: `period_start`, `period_end`, `total_comments`, `summary_md`, `top_questions_json`, `content_ideas_json`, `warnings_json`.

## Fase 5 — Chat Personal Manager AI
- **manager_conversations**: `title`, `last_message_at`.
- **manager_messages**: `conversation_id` (FK ke `manager_conversations.id`), `role` (`user` / `assistant`), `content`, `context_refs_json` (ID video/skrip/komentar yang dirujuk), `model_used`.
