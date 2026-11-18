-- BP-EMPLOYMENT-SAFEGUARDING-REPORT-001 (feature-16 FR-016, FR-021, FR-023, US-16.1).
--
-- employment_safeguarding_reports: a safeguarding report is its own protected record,
-- separate from employment_complaints. One report per intake intent per reporter
-- and school. A report carries a short summary and an urgency the reporter chose; it
-- has no category that could trigger any automatic route, and nothing in the schema
-- links it to a complaint, finding, sanction or external contact.
--
-- employment_safeguarding_escalations: the explicit, separately authorized human
-- escalation of one report (route and reason references, the escalating person) and,
-- optionally, the lawful evidence custody it records (custody reference and the
-- custodian, both or neither). Recording an escalation contacts nobody: there is no
-- provider, outbox or notification column. The escalation must be by someone other
-- than the reporter.
--
-- Both tables: tenant_id + organization_id NOT NULL, composite same-scope FK,
-- append-only, RLS on, deny-direct for client roles (service_role only).
BEGIN;

CREATE TABLE IF NOT EXISTS public.employment_safeguarding_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  reporter_staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  reporter_user_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  summary_short text NOT NULL CHECK (char_length(btrim(summary_short)) BETWEEN 1 AND 280),
  urgency text NOT NULL CHECK (urgency IN ('routine', 'urgent')),
  received_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_safeguarding_reports_intent_key
    UNIQUE (tenant_id, organization_id, reporter_staff_id, intent_id),
  CONSTRAINT employment_safeguarding_reports_scope_key UNIQUE (id, tenant_id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_employment_safeguarding_reports_reporter
  ON public.employment_safeguarding_reports (tenant_id, organization_id, reporter_staff_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS public.employment_safeguarding_escalations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  report_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  route_ref text NOT NULL CHECK (char_length(btrim(route_ref)) BETWEEN 1 AND 200),
  reason_ref text NOT NULL CHECK (char_length(btrim(reason_ref)) BETWEEN 1 AND 200),
  escalated_by uuid NOT NULL,
  evidence_custody_ref text NULL CHECK (
    evidence_custody_ref IS NULL OR char_length(btrim(evidence_custody_ref)) BETWEEN 1 AND 200
  ),
  evidence_custodian_user_id uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_safeguarding_escalations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_safeguarding_escalations_custody_pair CHECK (
    num_nonnulls(evidence_custody_ref, evidence_custodian_user_id) IN (0, 2)
  ),
  CONSTRAINT employment_safeguarding_escalations_report_fk FOREIGN KEY (report_id, tenant_id, organization_id)
    REFERENCES public.employment_safeguarding_reports (id, tenant_id, organization_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_employment_safeguarding_escalations_report
  ON public.employment_safeguarding_escalations (tenant_id, organization_id, report_id, created_at);

DROP TRIGGER IF EXISTS employment_safeguarding_reports_append_only ON public.employment_safeguarding_reports;
CREATE TRIGGER employment_safeguarding_reports_append_only
  BEFORE UPDATE OR DELETE ON public.employment_safeguarding_reports
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

DROP TRIGGER IF EXISTS employment_safeguarding_escalations_append_only ON public.employment_safeguarding_escalations;
CREATE TRIGGER employment_safeguarding_escalations_append_only
  BEFORE UPDATE OR DELETE ON public.employment_safeguarding_escalations
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

ALTER TABLE public.employment_safeguarding_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employment_safeguarding_escalations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_safeguarding_reports_deny_direct ON public.employment_safeguarding_reports;
CREATE POLICY employment_safeguarding_reports_deny_direct ON public.employment_safeguarding_reports
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS employment_safeguarding_escalations_deny_direct ON public.employment_safeguarding_escalations;
CREATE POLICY employment_safeguarding_escalations_deny_direct ON public.employment_safeguarding_escalations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
