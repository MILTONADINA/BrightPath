-- Migration: MFA recovery backup codes (security workstream).
--
-- Problem: security-mfa.controller.ts generated 10 backup codes on MFA enable
-- but NEVER persisted or verified them. Losing the authenticator app therefore
-- meant permanent account lockout. This table persists single-use, hashed
-- recovery codes so a user can recover MFA access without the authenticator.
--
-- The table is touched ONLY by the backend's Prisma connection (the `postgres`
-- role, rolbypassrls=true). No client — web, Flutter, or PostgREST — should ever
-- read or write it; the plaintext codes are returned to the user exactly once at
-- enable/regenerate time and only the SHA-256 hash is stored here.
--
-- RLS posture: ENABLE ROW LEVEL SECURITY with NO policies = deny-all to
-- anon/authenticated. This matches the internal-table pattern used by
-- public.job_queue (20260529000000_job_queue.sql) and public.rate_limit
-- (20260529010000_cache_rate_limit.sql) and keeps the Supabase advisor at
-- 0 ERROR (no `rls_disabled_in_public` finding) while granting end-users zero
-- direct access. Prisma bypasses RLS, so the backend read/write path is
-- unaffected.

BEGIN;

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.mfa_backup_codes (
  id         uuid        NOT NULL DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL,
  tenant_id  uuid,
  code_hash  text        NOT NULL,
  used_at    timestamptz,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT mfa_backup_codes_pkey PRIMARY KEY (id),
  CONSTRAINT mfa_backup_codes_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

-- Verify hot path: WHERE user_id = $1 AND used_at IS NULL. Partial index keeps
-- only the still-usable codes (typically <= 10 per user) in the index.
CREATE INDEX IF NOT EXISTS idx_mfa_backup_codes_user_active
  ON public.mfa_backup_codes (user_id)
  WHERE used_at IS NULL;

-- ---------------------------------------------------------------------------
-- RLS: deny-all (no policies). Backend Prisma role bypasses RLS.
-- ---------------------------------------------------------------------------

ALTER TABLE public.mfa_backup_codes ENABLE ROW LEVEL SECURITY;

COMMIT;
