-- US-07.1 / FR-001 (BP-CLINICAL-CARE-BOUNDARY-001): diagnosis, treatment and
-- prescription are separate clinical records instead of three columns on the
-- general clinic visit row. Expand/contract in one transaction:
--   1. create the restricted item table (tenant + leaf school scoped, RLS on);
--   2. copy every non-null legacy value into an item (no loss, no length cap);
--   3. clear the legacy columns and forbid them from being written again.
-- Items are read only through the clinical read capability (service layer).
-- Items are erased with their visit; GDPR erasure is the only hard delete.
BEGIN;

-- Composite key so an item can only reference a visit of its own tenant AND
-- its own leaf school.
CREATE UNIQUE INDEX IF NOT EXISTS clinic_visits_id_tenant_org_key
  ON public.clinic_visits (id, tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.clinic_visit_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  visit_id         uuid NOT NULL,
  kind             text NOT NULL CHECK (kind IN ('diagnosis', 'treatment', 'prescription')),
  content          text NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinic_visit_items_visit_scope_fk
    FOREIGN KEY (visit_id, tenant_id, organization_id)
    REFERENCES public.clinic_visits (id, tenant_id, organization_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT clinic_visit_items_visit_kind_key UNIQUE (visit_id, kind)
);

CREATE INDEX IF NOT EXISTS idx_clinic_visit_items_scope
  ON public.clinic_visit_items (tenant_id, organization_id, visit_id);

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer and predicates every query on tenant and school.
ALTER TABLE public.clinic_visit_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinic_visit_items_deny_direct ON public.clinic_visit_items;
CREATE POLICY clinic_visit_items_deny_direct ON public.clinic_visit_items
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Backfill: every non-null legacy value is copied, including empty strings.
INSERT INTO public.clinic_visit_items (tenant_id, organization_id, visit_id, kind, content)
SELECT cv.tenant_id, cv.organization_id, cv.id, 'diagnosis', cv.diagnosis
  FROM public.clinic_visits cv
 WHERE cv.diagnosis IS NOT NULL
UNION ALL
SELECT cv.tenant_id, cv.organization_id, cv.id, 'treatment', cv.treatment
  FROM public.clinic_visits cv
 WHERE cv.treatment IS NOT NULL
UNION ALL
SELECT cv.tenant_id, cv.organization_id, cv.id, 'prescription', cv.prescription
  FROM public.clinic_visits cv
 WHERE cv.prescription IS NOT NULL
ON CONFLICT (visit_id, kind) DO NOTHING;

-- Refuse the backfill if any copy is missing: the legacy columns are cleared
-- only once every value is provably stored.
DO $$
BEGIN
  IF (SELECT count(*) FROM public.clinic_visits WHERE diagnosis IS NOT NULL)
       + (SELECT count(*) FROM public.clinic_visits WHERE treatment IS NOT NULL)
       + (SELECT count(*) FROM public.clinic_visits WHERE prescription IS NOT NULL)
     <> (SELECT count(*) FROM public.clinic_visit_items) THEN
    RAISE EXCEPTION 'clinic visit item backfill is incomplete; refusing to clear legacy clinical columns'
      USING ERRCODE = 'check_violation';
  END IF;
END;
$$;

UPDATE public.clinic_visits
   SET diagnosis = NULL, treatment = NULL, prescription = NULL
 WHERE diagnosis IS NOT NULL OR treatment IS NOT NULL OR prescription IS NOT NULL;

-- The legacy columns may not be written again; clinical content goes through
-- clinic_visit_items.
ALTER TABLE public.clinic_visits
  ADD CONSTRAINT clinic_visits_clinical_columns_moved
  CHECK (diagnosis IS NULL AND treatment IS NULL AND prescription IS NULL);

COMMIT;
