-- Add expires_at column to impersonation_logs for session timeout enforcement
-- Sessions default to 1 hour TTL, enforced in application code

ALTER TABLE "public"."impersonation_logs"
  ADD COLUMN IF NOT EXISTS "expires_at" TIMESTAMPTZ(6);

-- Backfill existing open sessions: set expires_at to 1 hour after started_at
UPDATE "public"."impersonation_logs"
  SET "expires_at" = "started_at" + INTERVAL '1 hour'
  WHERE "expires_at" IS NULL AND "ended_at" IS NULL;

COMMENT ON COLUMN "public"."impersonation_logs"."expires_at"
  IS 'Hard TTL for impersonation session. Enforced in application code.';
