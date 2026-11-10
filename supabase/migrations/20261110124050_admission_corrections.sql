-- BP-APPLICATION-CORRECT-001 / FR-008 (features/feature-04-admissions.md).
-- An append-only correction record. A correction never rewrites the
-- application: each one is a new versioned provenance row, and the service
-- moves the application version by compare-and-set in the same transaction.
-- A correction cannot change an accepted (ISSUED) offer or a capacity
-- reservation; the service refuses while such a dependent exists, so the
-- dependent is explicitly revalidated instead of changed silently.
--
-- Mutability: rows are retained. UPDATE and DELETE are refused by trigger.

CREATE TABLE IF NOT EXISTS public.admission_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  correction_version integer NOT NULL CHECK (correction_version >= 1),
  base_version integer NOT NULL CHECK (base_version >= 1),
  correction_kind varchar(40) NOT NULL
    CHECK (correction_kind IN ('EVIDENCE_CHANGED', 'IDENTITY_MISTAKEN')),
  reason varchar(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  corrected_by uuid NOT NULL,
  intent_id varchar(120) NOT NULL CHECK (length(intent_id) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, intent_id),
  UNIQUE (tenant_id, organization_id, application_id, correction_version),
  FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.admission_applications (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE OR REPLACE FUNCTION public.admission_corrections_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'admission corrections are append-only and cannot be updated or deleted';
END;
$$;

DROP TRIGGER IF EXISTS admission_corrections_append_only ON public.admission_corrections;
CREATE TRIGGER admission_corrections_append_only
  BEFORE UPDATE OR DELETE ON public.admission_corrections
  FOR EACH ROW EXECUTE FUNCTION public.admission_corrections_guard();

CREATE INDEX IF NOT EXISTS idx_admission_corrections_application
  ON public.admission_corrections (tenant_id, organization_id, application_id);

ALTER TABLE public.admission_corrections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_corrections_select_tenant" ON public.admission_corrections
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_corrections_insert_tenant" ON public.admission_corrections
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
