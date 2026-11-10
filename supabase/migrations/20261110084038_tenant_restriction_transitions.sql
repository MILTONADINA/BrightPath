-- feature-36 FR-022 (BP-TENANT-RESTRICT-001; LB-06-F10).
--
-- tenant_restriction_transitions is the append-only ledger of operator-only
-- restrict and lift transitions. Each transition is its own catalogued
-- operation (tenant.restrict, tenant.restrict.lift), carries an explicit
-- effective time, a reason, the acting operator and a stable intent_id, and
-- deletes nothing. The current state is the highest-version transition whose
-- effective_at has passed; compare-and-set is enforced by UNIQUE (tenant_id,
-- version): two writers that read the same base version cannot both insert.
BEGIN;

CREATE TABLE IF NOT EXISTS public.tenant_restriction_transitions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  version         integer NOT NULL CHECK (version >= 1),
  operation       text NOT NULL CHECK (operation IN ('tenant.restrict', 'tenant.restrict.lift')),
  restriction_id  uuid,
  effective_at    timestamptz NOT NULL,
  reason          text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  actor_id        uuid NOT NULL,
  intent_id       uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_restriction_transitions_version_key UNIQUE (tenant_id, version),
  CONSTRAINT tenant_restriction_transitions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tenant_restriction_transitions_id_tenant_key UNIQUE (id, tenant_id),
  -- A lift names the restriction it lifts, in the same tenant. A restrict names none.
  CONSTRAINT tenant_restriction_transitions_lift_fk FOREIGN KEY (restriction_id, tenant_id)
    REFERENCES public.tenant_restriction_transitions(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tenant_restriction_transitions_shape_ck CHECK (
    (operation = 'tenant.restrict' AND restriction_id IS NULL)
    OR (operation = 'tenant.restrict.lift' AND restriction_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS tenant_restriction_transitions_tenant_effective_idx
  ON public.tenant_restriction_transitions (tenant_id, effective_at);

-- Append-only: no transition may be updated or deleted, including by a
-- service role. Retention of the ledger is a LB-08 matter, not a delete path.
CREATE OR REPLACE FUNCTION public.tenant_restriction_transitions_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'tenant restriction transitions are append-only';
END;
$$;

DROP TRIGGER IF EXISTS tenant_restriction_transitions_append_only_trg
  ON public.tenant_restriction_transitions;
CREATE TRIGGER tenant_restriction_transitions_append_only_trg
  BEFORE UPDATE OR DELETE ON public.tenant_restriction_transitions
  FOR EACH ROW EXECUTE FUNCTION public.tenant_restriction_transitions_append_only();

ALTER TABLE public.tenant_restriction_transitions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.tenant_restriction_transitions FROM anon, authenticated;

DROP POLICY IF EXISTS tenant_restriction_transitions_deny_direct
  ON public.tenant_restriction_transitions;
CREATE POLICY tenant_restriction_transitions_deny_direct ON public.tenant_restriction_transitions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
