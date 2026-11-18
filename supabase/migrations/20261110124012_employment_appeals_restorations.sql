-- BP-EMPLOYMENT-APPEAL-001 / BP-EMPLOYMENT-RESTORE-001 (feature-16 US-16.4, FR-002, FR-014).
--
-- 1. employment_appeals: an appeal against one attributable employment transition.
--    The deciding actor (snapshot of employment_transitions.recorded_by) and the
--    opener can never be the independent reviewer: enforced by CHECK here and by
--    the service at effect time (FR-020). intent_id dedupes replays per tenant.
--    An appeal is resolved exactly once; its identity columns never change.
-- 2. employment_restorations: a restoration remedy is a NEW linked row, one per
--    upheld appeal. It never rewrites the original transition and never recreates
--    revoked security grants (access, custody and payroll remedies are separate).
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

-- Target for a composite foreign key from appeals.
ALTER TABLE public.employment_transitions
  DROP CONSTRAINT IF EXISTS employment_transitions_id_tenant_key;
ALTER TABLE public.employment_transitions
  ADD CONSTRAINT employment_transitions_id_tenant_key UNIQUE (id, tenant_id);

CREATE TABLE IF NOT EXISTS public.employment_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  appealed_transition_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  decided_by uuid NOT NULL,
  opened_by uuid NOT NULL,
  reviewer_user_id uuid NULL,
  outcome text NULL CHECK (outcome IN ('upheld', 'dismissed')),
  resolved_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_appeals_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_appeals_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT employment_appeals_transition_tenant_fk FOREIGN KEY (appealed_transition_id, tenant_id)
    REFERENCES public.employment_transitions (id, tenant_id) ON DELETE RESTRICT,
  -- The deciding actor and the opener never review their own appeal.
  CONSTRAINT employment_appeals_independent_reviewer CHECK (
    reviewer_user_id IS NULL OR (reviewer_user_id <> decided_by AND reviewer_user_id <> opened_by)
  ),
  -- Outcome, reviewer and resolution time are set together, exactly once.
  CONSTRAINT employment_appeals_resolution_complete CHECK (
    (outcome IS NULL AND reviewer_user_id IS NULL AND resolved_at IS NULL)
    OR (outcome IS NOT NULL AND reviewer_user_id IS NOT NULL AND resolved_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_employment_appeals_staff
  ON public.employment_appeals (tenant_id, staff_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_employment_appeals_transition_fk
  ON public.employment_appeals (appealed_transition_id, tenant_id);

CREATE TABLE IF NOT EXISTS public.employment_restorations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  appeal_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  restored_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_restorations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_restorations_appeal_key UNIQUE (appeal_id),
  CONSTRAINT employment_restorations_appeal_tenant_fk FOREIGN KEY (appeal_id, tenant_id)
    REFERENCES public.employment_appeals (id, tenant_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_employment_restorations_staff
  ON public.employment_restorations (tenant_id, staff_id, created_at DESC);

-- Restoration rows are append-only. Appeals may change only once: from unresolved
-- to resolved, with identity columns untouched. Deletes are refused.
CREATE OR REPLACE FUNCTION public.employment_appeal_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'employment_appeals rows are append-only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.outcome IS NOT NULL
     OR NEW.outcome IS NULL
     OR NEW.id IS DISTINCT FROM OLD.id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.staff_id IS DISTINCT FROM OLD.staff_id
     OR NEW.appealed_transition_id IS DISTINCT FROM OLD.appealed_transition_id
     OR NEW.intent_id IS DISTINCT FROM OLD.intent_id
     OR NEW.decided_by IS DISTINCT FROM OLD.decided_by
     OR NEW.opened_by IS DISTINCT FROM OLD.opened_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'employment appeal identity is immutable and resolves once'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS employment_appeals_guard ON public.employment_appeals;
CREATE TRIGGER employment_appeals_guard
  BEFORE UPDATE OR DELETE ON public.employment_appeals
  FOR EACH ROW EXECUTE FUNCTION public.employment_appeal_guard();

DROP TRIGGER IF EXISTS employment_restorations_append_only ON public.employment_restorations;
CREATE TRIGGER employment_restorations_append_only
  BEFORE UPDATE OR DELETE ON public.employment_restorations
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

ALTER TABLE public.employment_appeals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employment_restorations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_appeals_deny_direct ON public.employment_appeals;
CREATE POLICY employment_appeals_deny_direct ON public.employment_appeals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS employment_restorations_deny_direct ON public.employment_restorations;
CREATE POLICY employment_restorations_deny_direct ON public.employment_restorations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
