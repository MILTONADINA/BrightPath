-- Feature 82 (BPB-SECURITY-PRINCIPAL-THREAT) FR-011 / SC-005:
-- a support elevation (impersonation_logs row) MUST carry an expiry. A NULL
-- expires_at used to be read as "non-expiring"; that hole is closed here and
-- in the application lookup (impersonation-context.helper.ts).
--
-- Expand -> backfill -> enforce, per the spec's migration order. Reversal:
--   ALTER TABLE public.impersonation_logs DROP CONSTRAINT impersonation_logs_expires_after_start;
--   ALTER TABLE public.impersonation_logs ALTER COLUMN expires_at DROP NOT NULL;
-- No data is lost in either direction.

BEGIN;

-- 1. A row without a start time cannot anchor an expiry: use its creation time.
UPDATE public.impersonation_logs
   SET started_at = COALESCE(created_at, NOW())
 WHERE started_at IS NULL;

-- 2. End every still-open elevation that never had an expiry, so no formerly
--    "non-expiring" session survives as active. Rows that carry their own
--    expiry are untouched (they lapse naturally).
UPDATE public.impersonation_logs
   SET ended_at = NOW()
 WHERE ended_at IS NULL
   AND expires_at IS NULL;

-- 3. Backfill missing expiries with the decided 60-minute ceiling (O-05-2).
UPDATE public.impersonation_logs
   SET expires_at = started_at + INTERVAL '60 minutes'
 WHERE expires_at IS NULL;

-- 4. Repair any expiry that does not follow its start (cannot pass the check).
UPDATE public.impersonation_logs
   SET expires_at = started_at + INTERVAL '1 second'
 WHERE expires_at <= started_at;

-- 5. Enforce.
ALTER TABLE public.impersonation_logs
  ALTER COLUMN started_at SET NOT NULL;
ALTER TABLE public.impersonation_logs
  ALTER COLUMN expires_at SET NOT NULL;
ALTER TABLE public.impersonation_logs
  ADD CONSTRAINT impersonation_logs_expires_after_start
  CHECK (expires_at > started_at);

-- RLS stays enabled (idempotent restatement; tenant_id already NOT NULL).
ALTER TABLE public.impersonation_logs ENABLE ROW LEVEL SECURITY;

COMMENT ON COLUMN public.impersonation_logs.expires_at
  IS 'Mandatory hard expiry of the support elevation (feature 82 FR-011); never NULL.';

COMMIT;
