-- BP-BLUEPRINT-0465-001 / BP-BLUEPRINT-0466-001 (feature 94, FR-004, FR-005, FR-007, US-94.3).
-- Durable per-aggregate transition fact: which contract transition moved which
-- aggregate from which authoritative base version to which resulting version, under
-- which intent and by which actor. It is never a bare status column. Append-only: a
-- correction is a new transition, never an edit. NestJS (service_role) is the only
-- writer; every write carries server-derived tenant_id and leaf organization_id.
-- Reversible: DROP TABLE public.transition_records; DROP FUNCTION
-- public.bp_transition_records_append_only_guard();
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_transition_records_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'workflow.transition_record_append_only'
    USING ERRCODE = 'check_violation';
END;
$$;

CREATE TABLE IF NOT EXISTS public.transition_records (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL,
  aggregate_type      text NOT NULL CHECK (btrim(aggregate_type) <> '' AND char_length(aggregate_type) <= 120),
  aggregate_id        uuid NOT NULL,
  transition_id       text NOT NULL CHECK (btrim(transition_id) <> '' AND char_length(transition_id) <= 120),
  contract_version    text NOT NULL CHECK (btrim(contract_version) <> '' AND char_length(contract_version) <= 40),
  base_version        bigint NOT NULL CHECK (base_version >= 0),
  result_version      bigint NOT NULL,
  intent_id           uuid NOT NULL,
  actor_principal_id  uuid NOT NULL,
  -- Optional bounded reason; never copied into logs.
  reason              text NULL CHECK (reason IS NULL OR char_length(reason) <= 500),
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transition_records_version_advances CHECK (result_version > base_version),
  CONSTRAINT transition_records_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT transition_records_result_version_key
    UNIQUE (tenant_id, aggregate_type, aggregate_id, result_version),
  CONSTRAINT transition_records_intent_key
    UNIQUE (tenant_id, intent_id, transition_id)
);

CREATE INDEX IF NOT EXISTS idx_transition_records_scope_aggregate
  ON public.transition_records (tenant_id, organization_id, aggregate_type, aggregate_id, created_at DESC);

DROP TRIGGER IF EXISTS transition_records_append_only ON public.transition_records;
CREATE TRIGGER transition_records_append_only
  BEFORE UPDATE OR DELETE ON public.transition_records
  FOR EACH ROW EXECUTE FUNCTION public.bp_transition_records_append_only_guard();

DROP TRIGGER IF EXISTS transition_records_no_truncate ON public.transition_records;
CREATE TRIGGER transition_records_no_truncate
  BEFORE TRUNCATE ON public.transition_records
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_transition_records_append_only_guard();

ALTER TABLE public.transition_records ENABLE ROW LEVEL SECURITY;

-- No client grant at all (read or write): browsers use NestJS only.
REVOKE ALL ON TABLE public.transition_records FROM anon, authenticated;
-- No browser grant: transition records are read through NestJS only (CLAUDE.md rule 3);
-- the RLS policies below stay as defence in depth for roles that do not bypass RLS.

-- Tenant predicate (restrictive): every read is bounded to the caller's tenant.
DROP POLICY IF EXISTS transition_records_tenant_scope ON public.transition_records;
CREATE POLICY transition_records_tenant_scope ON public.transition_records
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (tenant_id = (SELECT public.get_user_tenant_id()));

-- Leaf-school predicate (ADR-006): an active member of the record's school only.
DROP POLICY IF EXISTS transition_records_school_select ON public.transition_records;
CREATE POLICY transition_records_school_select ON public.transition_records
  FOR SELECT TO authenticated
  USING (app_private.is_active_org_member(organization_id));

-- Direct writes are denied for every client role (defence in depth beyond the grant).
DROP POLICY IF EXISTS transition_records_deny_direct_insert ON public.transition_records;
CREATE POLICY transition_records_deny_direct_insert ON public.transition_records
  FOR INSERT TO anon, authenticated WITH CHECK (false);
DROP POLICY IF EXISTS transition_records_deny_direct_update ON public.transition_records;
CREATE POLICY transition_records_deny_direct_update ON public.transition_records
  FOR UPDATE TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS transition_records_deny_direct_delete ON public.transition_records;
CREATE POLICY transition_records_deny_direct_delete ON public.transition_records
  FOR DELETE TO anon, authenticated USING (false);

COMMIT;
