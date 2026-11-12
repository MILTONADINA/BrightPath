-- Target file: supabase/migrations/20261112081952_44_alumni_contribution_transitions.sql
-- (timestamp taken from `date -u +%Y%m%d%H%M%S` at authoring; the integrator
-- may re-stamp it to sort after every migration it applies in the same batch.)
--
-- BPB-ALUMNI-CONTRIBUTION-MODEL (features/feature-44-alumni-contribution-model.md)
-- FR-001 / FR-003 / FR-007 / US-44.1: engagement lifecycle columns and the
-- append-only, versioned contribution transition log.
--
-- 1. alumni_contribution_families gains the engagement columns engagement_kind
--    ('MENTORSHIP'/'GUEST_SERVICE'), scheduled_at and completion_evidence_ref,
--    with a CHECK that COMPLETED_EVIDENCED requires the evidence reference and
--    that non-engagement records never carry engagement columns.
-- 2. A unique key (id, tenant_id, leaf_organization_id) on the family table so
--    the transition log can reference it with a composite same-scope FK.
-- 3. alumni_contribution_transitions: one row per state change of any family,
--    written in the same transaction as the change. Unique per record on
--    intent_id and on version_no. UPDATE, DELETE and TRUNCATE are refused by
--    triggers. RLS enabled; direct client access denied (backend-only table).

-- ============================================================
-- 1. Engagement columns on alumni_contribution_families
-- ============================================================
ALTER TABLE public.alumni_contribution_families
  ADD COLUMN IF NOT EXISTS engagement_kind text,
  ADD COLUMN IF NOT EXISTS scheduled_at timestamptz,
  ADD COLUMN IF NOT EXISTS completion_evidence_ref text;

ALTER TABLE public.alumni_contribution_families
  DROP CONSTRAINT IF EXISTS alumni_contribution_families_engagement_shape;
ALTER TABLE public.alumni_contribution_families
  ADD CONSTRAINT alumni_contribution_families_engagement_shape CHECK (
    (engagement_kind IS NULL OR engagement_kind IN ('MENTORSHIP', 'GUEST_SERVICE'))
    AND (
      completion_evidence_ref IS NULL
      OR length(btrim(completion_evidence_ref)) BETWEEN 1 AND 255
    )
    -- Engagement columns belong to the engagement family only.
    AND (
      family = 'engagement'
      OR (engagement_kind IS NULL AND scheduled_at IS NULL AND completion_evidence_ref IS NULL)
    )
    -- A scheduled or completed engagement names its verified kind and time.
    AND (
      family <> 'engagement'
      OR state = 'OFFERED'
      OR (engagement_kind IS NOT NULL AND scheduled_at IS NOT NULL)
    )
    -- Completion requires independent evidence; evidence only on completion.
    AND (
      family <> 'engagement'
      OR (state = 'COMPLETED_EVIDENCED') = (completion_evidence_ref IS NOT NULL)
    )
  );

-- ============================================================
-- 2. Same-scope key for composite foreign keys
-- ============================================================
CREATE UNIQUE INDEX IF NOT EXISTS alumni_contribution_families_scope_key
  ON public.alumni_contribution_families (id, tenant_id, leaf_organization_id);

-- ============================================================
-- 3. alumni_contribution_transitions (append-only)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_contribution_transitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  contribution_family_id uuid NOT NULL,
  from_state text NOT NULL CHECK (length(from_state) BETWEEN 1 AND 64),
  to_state text NOT NULL CHECK (length(to_state) BETWEEN 1 AND 64),
  actor_id uuid NOT NULL,
  intent_id text NOT NULL CHECK (length(intent_id) BETWEEN 1 AND 128),
  request_digest text CHECK (request_digest IS NULL OR request_digest ~ '^[0-9a-f]{64}$'),
  reason text CHECK (reason IS NULL OR length(reason) BETWEEN 1 AND 500),
  version_no integer NOT NULL CHECK (version_no > 0),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  -- Only the in-kind CORRECTED -> CORRECTED re-correction keeps its state.
  CONSTRAINT alumni_contribution_transitions_moves CHECK (
    from_state <> to_state OR to_state = 'CORRECTED'
  ),
  CONSTRAINT alumni_contribution_transitions_family_scope_fk
    FOREIGN KEY (contribution_family_id, tenant_id, organization_id)
    REFERENCES public.alumni_contribution_families (id, tenant_id, leaf_organization_id)
    ON DELETE RESTRICT,
  CONSTRAINT alumni_contribution_transitions_intent UNIQUE (contribution_family_id, intent_id),
  CONSTRAINT alumni_contribution_transitions_version UNIQUE (contribution_family_id, version_no)
);

CREATE INDEX IF NOT EXISTS idx_alumni_contribution_transitions_scope
  ON public.alumni_contribution_transitions (tenant_id, organization_id);

-- Append-only: refuse UPDATE, DELETE and TRUNCATE.
CREATE OR REPLACE FUNCTION public.alumni_contribution_transitions_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'alumni_contribution_transitions is append-only'
    USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS alumni_contribution_transitions_no_update_delete
  ON public.alumni_contribution_transitions;
CREATE TRIGGER alumni_contribution_transitions_no_update_delete
  BEFORE UPDATE OR DELETE ON public.alumni_contribution_transitions
  FOR EACH ROW EXECUTE FUNCTION public.alumni_contribution_transitions_append_only();

DROP TRIGGER IF EXISTS alumni_contribution_transitions_no_truncate
  ON public.alumni_contribution_transitions;
CREATE TRIGGER alumni_contribution_transitions_no_truncate
  BEFORE TRUNCATE ON public.alumni_contribution_transitions
  FOR EACH STATEMENT EXECUTE FUNCTION public.alumni_contribution_transitions_append_only();

-- RLS: static statements. The table is written and read only by the NestJS
-- backend (service_role bypasses RLS); direct client access is denied.
ALTER TABLE public.alumni_contribution_transitions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.alumni_contribution_transitions FROM anon, authenticated;

DROP POLICY IF EXISTS "alumni_contribution_transitions_deny_direct" ON public.alumni_contribution_transitions;
CREATE POLICY "alumni_contribution_transitions_deny_direct" ON public.alumni_contribution_transitions
  AS RESTRICTIVE
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON FUNCTION public.alumni_contribution_transitions_append_only() FROM PUBLIC, anon, authenticated;

-- Down (manual, reversible while no transition row must be retained):
--   DROP TABLE public.alumni_contribution_transitions;
--   DROP FUNCTION public.alumni_contribution_transitions_append_only();
--   DROP INDEX public.alumni_contribution_families_scope_key;
--   ALTER TABLE public.alumni_contribution_families
--     DROP CONSTRAINT alumni_contribution_families_engagement_shape,
--     DROP COLUMN engagement_kind, DROP COLUMN scheduled_at,
--     DROP COLUMN completion_evidence_ref;
