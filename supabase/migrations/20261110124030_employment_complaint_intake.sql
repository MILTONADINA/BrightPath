-- BP-EMPLOYMENT-COMPLAINT-INTAKE-001 (feature-16 FR-003, US-16.1).
--
-- employment_complaints: a protected complaint recorded as exactly one case per intake
-- intent. Duplicate intake returns the stored case (one case identity). The row carries
-- an opaque allegation reference only, never allegation text (FR-023). Intake creates
-- no finding, sanction or external report: those tables are not written by this path.
-- Rows are an append-only receipt; later case states arrive as separate rows.
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.employment_complaints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  complainant_staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  category text NOT NULL CHECK (category IN ('workplace_grievance', 'conduct_concern')),
  allegation_ref text NOT NULL CHECK (char_length(btrim(allegation_ref)) BETWEEN 1 AND 200),
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received')),
  received_on date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_complaints_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_complaints_id_tenant_key UNIQUE (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_employment_complaints_scope
  ON public.employment_complaints (tenant_id, organization_id, received_on DESC);

DROP TRIGGER IF EXISTS employment_complaints_append_only ON public.employment_complaints;
CREATE TRIGGER employment_complaints_append_only
  BEFORE UPDATE OR DELETE ON public.employment_complaints
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

ALTER TABLE public.employment_complaints ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_complaints_deny_direct ON public.employment_complaints;
CREATE POLICY employment_complaints_deny_direct ON public.employment_complaints
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
