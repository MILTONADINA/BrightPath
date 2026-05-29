-- Migration: Postgres-native cache support tables (Render→Vercel migration, Phase 3).
--
-- Phase 3 moves best-effort caching to an in-process per-instance cache and
-- replaces the Redis-backed rate-limiter + request-idempotency store with
-- Postgres so they survive across serverless instances without ioredis:
--
--   * public.idempotency_keys — cross-instance request idempotency. A client
--     sends `X-Idempotency-Key: <uuid>` per logical mutation; the row stores the
--     captured response so a retry returns the same result within the 24h TTL.
--   * public.rate_limit       — fixed-window rate limiter. window_start is the
--     bucket = floor(epoch_seconds / window_seconds); count is incremented via an
--     atomic ON CONFLICT upsert by the backend.
--
-- Both tables are touched ONLY by the backend's Prisma connection (BYPASSRLS
-- service role); no client — web, Flutter, or PostgREST — should ever read or
-- write them.
--
-- RLS posture: ENABLE ROW LEVEL SECURITY with NO policies = deny-all. This is
-- the same internal-table pattern used for `public.job_queue` (see
-- 20260529000000_job_queue.sql) and `_prisma_migrations` (see
-- 20260504190000_advisor_cleanup_*.sql) and keeps the Supabase advisor at
-- 0 ERROR (no `rls_disabled_in_public` finding) while granting end-users zero
-- access. Prisma bypasses RLS, so the backend is unaffected.

BEGIN;

-- ---------------------------------------------------------------------------
-- idempotency_keys
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.idempotency_keys (
  key         text        NOT NULL,
  method      text        NOT NULL,
  path        text        NOT NULL,
  response    jsonb,
  status_code int,
  tenant_id   uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  CONSTRAINT idempotency_keys_pkey PRIMARY KEY (key)
);

-- Reaper hot path: DELETE FROM idempotency_keys WHERE expires_at < now().
CREATE INDEX IF NOT EXISTS idx_idempotency_keys_expires_at
  ON public.idempotency_keys (expires_at);

ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- rate_limit
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.rate_limit (
  identifier   text        NOT NULL,
  window_start bigint      NOT NULL,   -- floor(epoch_seconds / window_seconds)
  count        int         NOT NULL DEFAULT 0,
  expires_at   timestamptz NOT NULL,
  CONSTRAINT rate_limit_pkey PRIMARY KEY (identifier, window_start)
);

-- Reaper hot path: DELETE FROM rate_limit WHERE expires_at < now().
CREATE INDEX IF NOT EXISTS idx_rate_limit_expires_at
  ON public.rate_limit (expires_at);

ALTER TABLE public.rate_limit ENABLE ROW LEVEL SECURITY;

COMMIT;
