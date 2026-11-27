-- FR-010 (INV-TENANCY-001, ADR-006): every clinic visit carries the learner's
-- school leaf organization_id, so clinical queries and writes can predicate
-- tenant_id + organization_id directly instead of resolving students first.
-- Expand step: add the column, backfill it from the learner's school through
-- the same tenant, then fail closed if any row cannot be resolved.
BEGIN;

ALTER TABLE public.clinic_visits ADD COLUMN IF NOT EXISTS organization_id uuid;

UPDATE public.clinic_visits cv
   SET organization_id = s.organization_id
  FROM public.students s
 WHERE s.id = cv.student_id
   AND s.tenant_id = cv.tenant_id
   AND cv.organization_id IS NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.clinic_visits WHERE organization_id IS NULL) THEN
    RAISE EXCEPTION 'clinic_visits organization backfill is unresolved; refusing to continue'
      USING ERRCODE = 'check_violation';
  END IF;
END
$$;

ALTER TABLE public.clinic_visits ALTER COLUMN organization_id SET NOT NULL;

-- The school must belong to the same tenant as the visit (composite key).
ALTER TABLE public.clinic_visits DROP CONSTRAINT IF EXISTS clinic_visits_organization_tenant_fk;
ALTER TABLE public.clinic_visits ADD CONSTRAINT clinic_visits_organization_tenant_fk
  FOREIGN KEY (organization_id, tenant_id)
  REFERENCES public.organizations (id, tenant_id);

CREATE INDEX IF NOT EXISTS idx_clinic_visits_scope_learner
  ON public.clinic_visits (tenant_id, organization_id, student_id, created_at);

COMMIT;
