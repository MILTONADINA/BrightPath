-- BP-APPLICATION-APPEAL-001 / FR-011 (features/feature-04-admissions.md).
-- An admission appeal is a separate, versioned record filed against one decision.
-- Filing it changes neither the decision nor the application, and resolving it
-- writes no admission, rejection, offer or enrolment: the original decision stays
-- immutable. One PENDING appeal may exist per decision; a PENDING appeal holds the
-- application from expiry (FR-010). Only PENDING -> RESOLVED is permitted, once.
--
-- Mutability: rows are retained. DELETE is refused, and UPDATE may only resolve a
-- PENDING appeal (the filing fields are fixed).

CREATE TABLE IF NOT EXISTS public.admission_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  decision_id uuid NOT NULL REFERENCES public.admission_decisions(id) ON DELETE RESTRICT,
  appeal_state varchar(20) NOT NULL DEFAULT 'PENDING'
    CHECK (appeal_state IN ('PENDING', 'RESOLVED')),
  filed_by uuid NOT NULL,
  filed_reason varchar(500) NOT NULL CHECK (length(btrim(filed_reason)) > 0),
  resolution varchar(20)
    CHECK (resolution IS NULL OR resolution IN ('CONFIRMED', 'REFERRED')),
  resolution_reason varchar(500)
    CHECK (resolution_reason IS NULL OR length(btrim(resolution_reason)) > 0),
  resolved_by uuid,
  resolved_at timestamptz,
  intent_id varchar(120) NOT NULL CHECK (length(intent_id) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, intent_id),
  CHECK (
    (appeal_state = 'PENDING' AND resolution IS NULL AND resolution_reason IS NULL
      AND resolved_by IS NULL AND resolved_at IS NULL)
    OR
    (appeal_state = 'RESOLVED' AND resolution IS NOT NULL AND resolution_reason IS NOT NULL
      AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL)
  ),
  FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.admission_applications (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS admission_appeals_one_pending
  ON public.admission_appeals (tenant_id, decision_id)
  WHERE appeal_state = 'PENDING';

CREATE INDEX IF NOT EXISTS idx_admission_appeals_application
  ON public.admission_appeals (tenant_id, organization_id, application_id);

CREATE OR REPLACE FUNCTION public.admission_appeals_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'admission appeals cannot be deleted';
  END IF;
  IF OLD.appeal_state <> 'PENDING' OR NEW.appeal_state <> 'RESOLVED' THEN
    RAISE EXCEPTION 'an admission appeal may only move from PENDING to RESOLVED';
  END IF;
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
    OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
    OR NEW.application_id IS DISTINCT FROM OLD.application_id
    OR NEW.decision_id IS DISTINCT FROM OLD.decision_id
    OR NEW.filed_by IS DISTINCT FROM OLD.filed_by
    OR NEW.filed_reason IS DISTINCT FROM OLD.filed_reason
    OR NEW.intent_id IS DISTINCT FROM OLD.intent_id
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
  THEN
    RAISE EXCEPTION 'the filing fields of an admission appeal are immutable';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS admission_appeals_guard_trigger ON public.admission_appeals;
CREATE TRIGGER admission_appeals_guard_trigger
  BEFORE UPDATE OR DELETE ON public.admission_appeals
  FOR EACH ROW EXECUTE FUNCTION public.admission_appeals_guard();

ALTER TABLE public.admission_appeals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_appeals_select_tenant" ON public.admission_appeals
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_appeals_insert_tenant" ON public.admission_appeals
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_appeals_update_tenant" ON public.admission_appeals
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
