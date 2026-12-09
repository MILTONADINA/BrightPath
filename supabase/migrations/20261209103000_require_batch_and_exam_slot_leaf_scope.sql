-- Feature 14 FR-014 / ADR-006: a NULL school leaf is never a wildcard.
-- Only the row's own scoped invigilator or its tenant's single school may
-- resolve legacy slots. Batch runs have no immutable school parent other
-- than their tenant; a mutable starter profile cannot resolve an ambiguity.
-- Unresolved rows abort the whole transaction with counts, never get deleted.
-- RLS, policies and grants are unchanged.
-- Restore: forward recovery only, after repairing the counted legacy rows;
-- retain the NOT NULL leaf boundary in every recovery migration.
BEGIN;

LOCK TABLE public.batch_operations, public.exam_timetable_slots IN ACCESS EXCLUSIVE MODE;

UPDATE public.exam_timetable_slots s
   SET organization_id = st.organization_id
  FROM public.staff st
  JOIN public.organizations o
    ON o.id = st.organization_id AND o.tenant_id = st.tenant_id
 WHERE s.organization_id IS NULL
   AND st.id = s.invigilator_id
   AND st.tenant_id = s.tenant_id
   AND o.type = 'school';

UPDATE public.exam_timetable_slots s
   SET organization_id = o.id
  FROM public.organizations o
 WHERE s.organization_id IS NULL
   AND o.tenant_id = s.tenant_id
   AND o.type = 'school'
   AND NOT EXISTS (
     SELECT 1 FROM public.organizations sibling
      WHERE sibling.tenant_id = s.tenant_id AND sibling.type = 'school'
        AND sibling.id <> o.id
   );

UPDATE public.batch_operations b
   SET organization_id = o.id
  FROM public.organizations o
 WHERE b.organization_id IS NULL
   AND o.tenant_id = b.tenant_id
   AND o.type = 'school'
   AND NOT EXISTS (
     SELECT 1 FROM public.organizations sibling
      WHERE sibling.tenant_id = b.tenant_id AND sibling.type = 'school'
        AND sibling.id <> o.id
   );

DO $$
DECLARE
  unresolved_batches bigint;
  unresolved_slots bigint;
BEGIN
  SELECT count(*) INTO unresolved_batches FROM public.batch_operations WHERE organization_id IS NULL;
  SELECT count(*) INTO unresolved_slots FROM public.exam_timetable_slots WHERE organization_id IS NULL;
  IF unresolved_batches > 0 OR unresolved_slots > 0 THEN
    RAISE EXCEPTION 'Unresolved leaf scope: batch_operations=%, exam_timetable_slots=%',
      unresolved_batches, unresolved_slots;
  END IF;
END;
$$;

ALTER TABLE public.batch_operations ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.exam_timetable_slots ALTER COLUMN organization_id SET NOT NULL;

COMMIT;
