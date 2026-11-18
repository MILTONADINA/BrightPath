-- BP-EMPLOYMENT-INVESTIGATE-001 (feature-16 FR-011, US-16.2).
--
-- employment_investigations: one investigation per protected complaint, opened only by
-- a conflict-checked investigator (checked in the service at effect time). Append-only.
-- employment_evidence_items: each evidence item, employee response or accommodation
-- record is attributable: it names its provenance reference and the recorder, and it is
-- never edited. Opaque references only, no evidence or allegation text (FR-023). Nothing
-- here holds or records a finding, so an investigation cannot predetermine guilt (FR-009).
-- Backend-only: client roles are denied by default (service_role bypasses RLS).
BEGIN;

CREATE TABLE IF NOT EXISTS public.employment_investigations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  complaint_id uuid NOT NULL,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  investigator_staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  opened_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_investigations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_investigations_complaint_key UNIQUE (tenant_id, complaint_id),
  CONSTRAINT employment_investigations_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT employment_investigations_complaint_fk FOREIGN KEY (complaint_id, tenant_id)
    REFERENCES public.employment_complaints (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT employment_investigations_conflict_check CHECK (
    investigator_staff_id <> staff_id
  )
);

CREATE TABLE IF NOT EXISTS public.employment_evidence_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  investigation_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  item_kind text NOT NULL CHECK (item_kind IN ('evidence', 'employee_response', 'accommodation')),
  evidence_version_ref text NOT NULL
    CHECK (char_length(btrim(evidence_version_ref)) BETWEEN 1 AND 200),
  provenance_ref text NOT NULL
    CHECK (char_length(btrim(provenance_ref)) BETWEEN 1 AND 200),
  recorded_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_evidence_items_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_evidence_items_investigation_fk FOREIGN KEY (investigation_id, tenant_id)
    REFERENCES public.employment_investigations (id, tenant_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_employment_evidence_items_investigation
  ON public.employment_evidence_items (tenant_id, investigation_id, created_at);

DROP TRIGGER IF EXISTS employment_investigations_append_only ON public.employment_investigations;
CREATE TRIGGER employment_investigations_append_only
  BEFORE UPDATE OR DELETE ON public.employment_investigations
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

DROP TRIGGER IF EXISTS employment_evidence_items_append_only ON public.employment_evidence_items;
CREATE TRIGGER employment_evidence_items_append_only
  BEFORE UPDATE OR DELETE ON public.employment_evidence_items
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

ALTER TABLE public.employment_investigations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employment_evidence_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_investigations_deny_direct ON public.employment_investigations;
CREATE POLICY employment_investigations_deny_direct ON public.employment_investigations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS employment_evidence_items_deny_direct ON public.employment_evidence_items;
CREATE POLICY employment_evidence_items_deny_direct ON public.employment_evidence_items
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
