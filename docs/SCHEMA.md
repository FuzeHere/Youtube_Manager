# Skema Database (SQLite, Drizzle)

Semua tabel punya `id` (integer PK), `created_at`, `updated_at`.

## Fase 0-1
- **users**: email, password_hash. (satu baris)
- **sessions**: user_id, token_hash, expires_at.
- **creators**: name, niche, notes, status.
- **youtube_connections**: creator_id, channel_id, channel_title, access_token_enc, refresh_token_enc, expires_at, scopes. (token terenkripsi)
- **settings**: key, value. (mis. youtube_client_id; secret dienkripsi)
- **audit_logs**: actor, action, entity, entity_id, detail_json.
- **channel_stats_daily**: creator_id, date, views, subs, watch_minutes, est_revenue.
- **videos**: creator_id, youtube_video_id, title, published_at, stats_json, synced_at.

## Fase 2
- **content_items**: creator_id, title, stage (ide/script/shooting/editing/review/upload), due_date, assignee, priority_score, notes.
- **tasks**: content_item_id, title, assignee, due_date, done.
- **comments**: entity_type, entity_id, body.

## Fase 3
- **brands**, **deals** (brand_id, creator_id, rate, deliverables, air_date, status), **documents**, **invoices**, **incomes** (source, amount, date, creator_id).

## Fase 4
- **skills**: slug, title, content_md, tags, version, status, enabled.
- **skill_sources**: skill_id, url, title, transcript_hash, fetched_at.
- **jobs**: type, payload_json, status, attempts, error, run_at.

## Fase 5
- **postmortems**, **experiments**, **comment_insights**, **goals**.
