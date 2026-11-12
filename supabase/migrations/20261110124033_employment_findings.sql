-- BP-EMPLOYMENT-FINDING-001 (feature-16 FR-009, US-16.2).
--
-- employment_findings: a finding is a separate, append-only human act. It cites one
-- specific evidence version and one notice, and it is attributable to the finding
-- officer who recorded it. A correction supersedes an earlier finding for the same
-- staff member: the earlier row is never edited, so lineage stays intact. Nothing in
-- the schema lets an investigation or a model score create a row; only the backend
-- finding path writes here. Client roles are denied by default (service_role only).
BEGIN;

CREATE TABLE IF NOT EXISTS public.employment_findings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  complaint_id uuid NULL,
  intent_id uuid NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('upheld', 'not_upheld')),
  evidence_version_ref text NOT NULL
    CHECK (char_length(btrim(evidence_version_ref)) BETWEEN 1 AND 200),
  notice_ref text NOT NULL
    CHECK (char_length(btrim(notice_ref)) BETWEEN 1 AND 200),
  finding_officer_id uuid NOT NULL,
  supersedes_finding_id uuid NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_findings_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_findings_id_tenant_staff_key UNIQUE (id, tenant_id, staff_id),
  CONSTRAINT employment_findings_complaint_fk FOREIGN KEY (complaint_id, tenant_id)
    REFERENCES public.employment_complaints (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT employment_findings_supersedes_fk FOREIGN KEY
    (supersedes_finding_id, tenant_id, staff_id)
    REFERENCES public.employment_findings (id, tenant_id, staff_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_employment_findings_staff
  ON public.employment_findings (tenant_id, staff_id, recorded_at DESC);

DROP TRIGGER IF EXISTS employment_findings_append_only ON public.employment_findings;
CREATE TRIGGER employment_findings_append_only
  BEFORE UPDATE OR DELETE ON public.employment_findings
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

ALTER TABLE public.employment_findings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_findings_deny_direct ON public.employment_findings;
CREATE POLICY employment_findings_deny_direct ON public.employment_findings
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
