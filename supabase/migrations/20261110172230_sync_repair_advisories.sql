-- BP-OFFLINE-REPAIR-001 (US-57.6, BP-OFFLINE-REPAIR-AC-001).
-- A client repair/reset (corruption, key loss, migration failure, logout reset,
-- custody change) is acknowledged by the server with the unsynced count and the
-- recovery point the client DISCLOSED to the user. One advisory per client
-- intent: a replay returns the first advisory (ZERO_OR_ONE); the server never
-- claims recovery of lost device bytes.
-- Principal and tenant come from the verified session, never the body. Reads and
-- writes go through NestJS (service_role bypasses RLS).
BEGIN;

CREATE TABLE IF NOT EXISTS public.sync_repair_advisories (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  principal_id    uuid NOT NULL,
  intent_id       uuid NOT NULL,
  idempotency_key text NOT NULL CHECK (char_length(idempotency_key) BETWEEN 8 AND 128),
  repair_kind     text NOT NULL CHECK (repair_kind IN
    ('CORRUPTION', 'KEY_LOSS', 'MIGRATION_FAILURE', 'LOGOUT_RESET', 'CUSTODY_CHANGE', 'USER_RESET')),
  unsynced_count  integer NOT NULL CHECK (unsynced_count >= 0),
  disclosed_rpo   text NOT NULL CHECK (btrim(disclosed_rpo) <> '' AND char_length(disclosed_rpo) <= 500),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sync_repair_advisories_tenant_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_sync_repair_advisories_principal
  ON public.sync_repair_advisories (tenant_id, principal_id, created_at DESC);

ALTER TABLE public.sync_repair_advisories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sync_repair_advisories_deny_direct ON public.sync_repair_advisories;
CREATE POLICY sync_repair_advisories_deny_direct ON public.sync_repair_advisories
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
