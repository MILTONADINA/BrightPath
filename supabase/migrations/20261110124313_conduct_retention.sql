-- FR-014 / US-60.8 (feature 60, conduct and due process).
-- Retention: a legal hold is a record of its own, and a reviewed retention plan
-- is executed by a separately authorized operator across evidence, projection,
-- export and backup copies with one explicit state per copy. A run is an
-- append-only official record: a held item is reported as retained_held, never
-- destroyed. No legal retention period is invented; the plan cites its own
-- legal basis. The aggregate threshold is a school-policy value with no
-- default: with none configured an aggregate read refuses.
BEGIN;

CREATE TABLE IF NOT EXISTS public.conduct_legal_holds (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  item_id         uuid NOT NULL,
  intent_id       uuid NOT NULL,
  request_digest  text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  reason          text NOT NULL,
  placed_by       uuid NOT NULL,
  placed_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_legal_holds_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_conduct_legal_holds_item
  ON public.conduct_legal_holds (tenant_id, organization_id, item_id);

CREATE TABLE IF NOT EXISTS public.conduct_retention_runs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  intent_id       uuid NOT NULL,
  request_digest  text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  legal_basis_ref text NOT NULL,
  reviewed_by     uuid NOT NULL,
  executed_by     uuid NOT NULL,
  outcomes        jsonb NOT NULL,
  partial         boolean NOT NULL,
  executed_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_retention_runs_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT conduct_retention_runs_reviewer_separate CHECK (reviewed_by <> executed_by)
);

CREATE INDEX IF NOT EXISTS idx_conduct_retention_runs_school
  ON public.conduct_retention_runs (tenant_id, organization_id, executed_at DESC);

-- Append-only: holds and runs are official records. Corrections are new rows.
DROP TRIGGER IF EXISTS conduct_legal_holds_append_only ON public.conduct_legal_holds;
CREATE TRIGGER conduct_legal_holds_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_legal_holds
  FOR EACH ROW EXECUTE FUNCTION public.conduct_appeal_records_append_only();

DROP TRIGGER IF EXISTS conduct_retention_runs_append_only ON public.conduct_retention_runs;
CREATE TRIGGER conduct_retention_runs_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_retention_runs
  FOR EACH ROW EXECUTE FUNCTION public.conduct_appeal_records_append_only();

-- The retention operator is a school-scoped capability assignment, like the
-- safety authority: never a role label. OWNER-GRANT-001: no route issues it.
ALTER TABLE public.conduct_safety_assignments
  DROP CONSTRAINT IF EXISTS conduct_safety_assignments_capability_check;
ALTER TABLE public.conduct_safety_assignments
  ADD CONSTRAINT conduct_safety_assignments_capability_check
  CHECK (capability IN ('conduct_safety_authority', 'conduct_retention_operator'));

-- School-policy value with no default (LB-07): the minimum aggregate cell size.
ALTER TABLE public.conduct_policy_versions
  ADD COLUMN IF NOT EXISTS aggregate_min_cell_size integer
  CHECK (aggregate_min_cell_size IS NULL OR aggregate_min_cell_size >= 1);

ALTER TABLE public.conduct_legal_holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conduct_retention_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_legal_holds_deny_direct ON public.conduct_legal_holds;
CREATE POLICY conduct_legal_holds_deny_direct ON public.conduct_legal_holds
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS conduct_retention_runs_deny_direct ON public.conduct_retention_runs;
CREATE POLICY conduct_retention_runs_deny_direct ON public.conduct_retention_runs
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
