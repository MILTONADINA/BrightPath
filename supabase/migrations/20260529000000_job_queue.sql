-- Migration: durable Postgres-backed job queue (Render→Vercel migration, Phase 2).
--
-- Replaces BullMQ/Redis with a single `public.job_queue` table that the backend
-- drains via `SELECT ... FOR UPDATE SKIP LOCKED`. The table is touched ONLY by
-- the backend's Prisma connection (BYPASSRLS service role); no client — web,
-- Flutter, or PostgREST — should ever read or write it.
--
-- RLS posture: ENABLE ROW LEVEL SECURITY with NO policies = deny-all. This is
-- the same internal-table pattern used for `_prisma_migrations` (see
-- 20260504190000_advisor_cleanup_*.sql) and keeps the Supabase advisor at
-- 0 ERROR (no `rls_disabled_in_public` finding) while granting end-users zero
-- access. Prisma bypasses RLS, so the drain worker is unaffected.

BEGIN;

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.job_queue (
  id           uuid        NOT NULL DEFAULT gen_random_uuid(),
  queue        text        NOT NULL,   -- email | report | sms | import
  name         text        NOT NULL,   -- job name, e.g. 'send-email'
  payload      jsonb       NOT NULL,
  status       text        NOT NULL DEFAULT 'pending', -- pending | processing | completed | failed
  attempts     int         NOT NULL DEFAULT 0,
  max_attempts int         NOT NULL DEFAULT 3,
  run_after    timestamptz NOT NULL DEFAULT now(),
  locked_at    timestamptz,
  last_error   text,
  tenant_id    uuid,
  created_at   timestamptz DEFAULT now(),
  updated_at   timestamptz DEFAULT now(),
  CONSTRAINT job_queue_pkey PRIMARY KEY (id),
  CONSTRAINT job_queue_queue_check
    CHECK (queue IN ('email', 'report', 'sms', 'import')),
  CONSTRAINT job_queue_status_check
    CHECK (status IN ('pending', 'processing', 'completed', 'failed'))
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

-- Drain hot path: WHERE status = 'pending' AND run_after <= now() ORDER BY run_after.
CREATE INDEX IF NOT EXISTS idx_job_queue_status_run_after
  ON public.job_queue (status, run_after);

-- Per-queue status counts for getQueueStatus / getAllQueueStatuses.
CREATE INDEX IF NOT EXISTS idx_job_queue_queue_status
  ON public.job_queue (queue, status);

-- ---------------------------------------------------------------------------
-- RLS: deny-all (no policies). Backend Prisma role bypasses RLS.
-- ---------------------------------------------------------------------------

ALTER TABLE public.job_queue ENABLE ROW LEVEL SECURITY;

COMMIT;
