-- BP-OFFLINE-CONFLICT-001 (FR-021) and BP-OFFLINE-SEND-001 (FR-012).
-- 1) sync_operation_intents learns its principal and the leaf school of the
--    resource it targets, both derived by the server when the intent is
--    accepted (never from the client). The status lookup predicates principal,
--    tenant and school; legacy rows with NULLs match nothing (fail closed).
-- 2) sync_conflicts keeps BOTH the authored and the server version of a
--    conflicted operation. sync_conflict_resolutions appends one row per
--    resolution; UNIQUE (conflict_id, conflict_version) is the compare-and-set
--    that lets exactly one of two concurrent resolutions win. Neither table is
--    ever updated in place (append-only).
-- Reads and writes go through NestJS (service_role bypasses RLS).
BEGIN;

ALTER TABLE public.sync_operation_intents
  ADD COLUMN IF NOT EXISTS principal_id uuid,
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_sync_operation_intents_status_lookup
  ON public.sync_operation_intents (tenant_id, principal_id, organization_id, intent_id);

CREATE TABLE IF NOT EXISTS public.sync_conflicts (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  principal_id     uuid NOT NULL,
  intent_id        uuid NOT NULL,
  operation_id     text NOT NULL CHECK (btrim(operation_id) <> '' AND char_length(operation_id) <= 80),
  record_id        uuid NOT NULL,
  conflict_class   text NOT NULL CHECK (btrim(conflict_class) <> '' AND char_length(conflict_class) <= 80),
  authored_version jsonb NOT NULL,
  server_version   jsonb,
  server_updated_at timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sync_conflicts_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT sync_conflicts_id_tenant_key UNIQUE (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_sync_conflicts_scope
  ON public.sync_conflicts (tenant_id, organization_id, record_id);

CREATE TABLE IF NOT EXISTS public.sync_conflict_resolutions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL,
  conflict_id      uuid NOT NULL,
  conflict_version integer NOT NULL CHECK (conflict_version >= 1),
  resolver_id      uuid NOT NULL,
  intent_id        uuid NOT NULL,
  idempotency_key  text NOT NULL CHECK (char_length(idempotency_key) BETWEEN 8 AND 128),
  action           text NOT NULL CHECK (action IN ('KEEP_SERVER', 'APPLY_AUTHORED')),
  authored_version jsonb NOT NULL,
  server_version   jsonb,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sync_conflict_resolutions_conflict_fk
    FOREIGN KEY (conflict_id, tenant_id) REFERENCES public.sync_conflicts (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT sync_conflict_resolutions_version_key UNIQUE (conflict_id, conflict_version),
  CONSTRAINT sync_conflict_resolutions_intent_key UNIQUE (tenant_id, intent_id)
);

-- Append-only: a stored conflict or resolution is never edited in place.
CREATE OR REPLACE FUNCTION public.sync_conflict_records_no_update() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  RAISE EXCEPTION 'sync conflict records are append-only' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS sync_conflicts_no_update ON public.sync_conflicts;
CREATE TRIGGER sync_conflicts_no_update BEFORE UPDATE ON public.sync_conflicts
  FOR EACH ROW EXECUTE FUNCTION public.sync_conflict_records_no_update();

DROP TRIGGER IF EXISTS sync_conflict_resolutions_no_update ON public.sync_conflict_resolutions;
CREATE TRIGGER sync_conflict_resolutions_no_update BEFORE UPDATE ON public.sync_conflict_resolutions
  FOR EACH ROW EXECUTE FUNCTION public.sync_conflict_records_no_update();

ALTER TABLE public.sync_conflicts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_conflict_resolutions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sync_conflicts_deny_direct ON public.sync_conflicts;
CREATE POLICY sync_conflicts_deny_direct ON public.sync_conflicts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS sync_conflict_resolutions_deny_direct ON public.sync_conflict_resolutions;
CREATE POLICY sync_conflict_resolutions_deny_direct ON public.sync_conflict_resolutions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
