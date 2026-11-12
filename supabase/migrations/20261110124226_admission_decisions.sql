-- BP-ADMISSION-DECIDE-001 / FR-004 (features/feature-04-admissions.md).
-- One authorized, reasoned, source-linked admission decision per application.
-- The row is immutable: a trigger refuses any UPDATE or DELETE except a change
-- to notice_state, so a notification failure can be retried without issuing a
-- second decision (BP-BLUEPRINT-0199). Admission creates no enrolment here.
-- A transparent score is not a column: it can never be the decision basis.
-- The outcome set is closed to ADMIT and REJECT; waitlist and placement need
-- their own exact criteria (open question in the feature spec).

CREATE TABLE IF NOT EXISTS public.admission_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  decided_by uuid NOT NULL,
  outcome varchar(20) NOT NULL CHECK (outcome IN ('ADMIT', 'REJECT')),
  reasons jsonb NOT NULL
    CHECK (jsonb_typeof(reasons) = 'array' AND jsonb_array_length(reasons) > 0),
  base_versions jsonb NOT NULL CHECK (jsonb_typeof(base_versions) = 'object'),
  decision_version integer NOT NULL DEFAULT 1 CHECK (decision_version >= 1),
  notice_state varchar(20) NOT NULL DEFAULT 'PENDING'
    CHECK (notice_state IN ('PENDING', 'DELIVERED', 'FAILED')),
  intent_id varchar(120) NOT NULL CHECK (length(intent_id) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, intent_id),
  UNIQUE (tenant_id, organization_id, application_id),
  FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.admission_applications (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE OR REPLACE FUNCTION public.admission_decisions_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'admission decisions are immutable and cannot be deleted';
  END IF;
  IF (NEW.id, NEW.tenant_id, NEW.organization_id, NEW.application_id, NEW.decided_by,
      NEW.outcome, NEW.reasons, NEW.base_versions, NEW.decision_version,
      NEW.intent_id, NEW.created_at)
     IS DISTINCT FROM
     (OLD.id, OLD.tenant_id, OLD.organization_id, OLD.application_id, OLD.decided_by,
      OLD.outcome, OLD.reasons, OLD.base_versions, OLD.decision_version,
      OLD.intent_id, OLD.created_at) THEN
    RAISE EXCEPTION 'admission decisions are immutable; only notice_state may change';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS admission_decisions_immutable ON public.admission_decisions;
CREATE TRIGGER admission_decisions_immutable
  BEFORE UPDATE OR DELETE ON public.admission_decisions
  FOR EACH ROW EXECUTE FUNCTION public.admission_decisions_guard();

CREATE INDEX IF NOT EXISTS idx_admission_decisions_application
  ON public.admission_decisions (tenant_id, organization_id, application_id);

ALTER TABLE public.admission_decisions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_decisions_select_tenant" ON public.admission_decisions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_decisions_insert_tenant" ON public.admission_decisions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
