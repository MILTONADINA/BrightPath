-- SEC-009 / INV-TENANCY-034 (ADR-006): exam_timetable_slots school scope.
--
-- The term-scoped exam slots carried tenant_id only. Their term
-- (public.terms) and course (public.courses) are tenant-wide, so no relation
-- reaches a school and no backend read or write could predicate the caller's
-- school: a school-A exam officer listed, edited and deleted school-B slots.
-- This migration adds the nullable school leaf, backfills it by a
-- deterministic rule and indexes the scope pair. New slots are filed
-- server-side from the caller's school (exam-slot-scope.helper.ts).
--
-- Backfill, in order, each pass touching only rows still NULL:
--   1. the slot's invigilator is staff of exactly one school
--      (staff.organization_id is required) -> that school;
--   2. the slot's tenant holds exactly one school (type = 'school') -> it.
-- Any other slot cannot be attributed unambiguously and stays NULL. NULL is
-- never a wildcard: the backend matches it only for a tenant-wide caller
-- (organization_id IN (<caller schools>) never matches NULL).
--
-- The composite FK pins the school to the slot's own tenant.
--
-- RLS is unchanged: public.exam_timetable_slots already has RLS enabled with
-- exam_timetable_slots_tenant_iso (20260610190200_wave_d_university.sql), and
-- this migration adds no policy or grant. Backend Prisma runs as service_role
-- and bypasses RLS, so the backend predicates are the school isolation.
--
-- ROLLBACK (manual):
--   DROP INDEX IF EXISTS public.idx_exam_timetable_slots_tenant_organization;
--   ALTER TABLE public.exam_timetable_slots
--     DROP CONSTRAINT IF EXISTS exam_timetable_slots_organization_tenant_fk;
--   ALTER TABLE public.exam_timetable_slots DROP COLUMN IF EXISTS organization_id;
BEGIN;

ALTER TABLE public.exam_timetable_slots ADD COLUMN IF NOT EXISTS organization_id uuid;

-- 1. The invigilator's school.
UPDATE public.exam_timetable_slots s
   SET organization_id = st.organization_id
  FROM public.staff st
 WHERE s.organization_id IS NULL
   AND st.id = s.invigilator_id
   AND st.tenant_id = s.tenant_id
   AND st.organization_id IS NOT NULL;

-- 2. The tenant's only school.
UPDATE public.exam_timetable_slots s
   SET organization_id = o.id
  FROM public.organizations o
 WHERE s.organization_id IS NULL
   AND o.tenant_id = s.tenant_id
   AND o.type = 'school'
   AND (
     SELECT count(*)
       FROM public.organizations o2
      WHERE o2.tenant_id = s.tenant_id
        AND o2.type = 'school'
   ) = 1;

ALTER TABLE public.exam_timetable_slots
  DROP CONSTRAINT IF EXISTS exam_timetable_slots_organization_tenant_fk;
ALTER TABLE public.exam_timetable_slots
  ADD CONSTRAINT exam_timetable_slots_organization_tenant_fk
  FOREIGN KEY (organization_id, tenant_id)
  REFERENCES public.organizations (id, tenant_id);

CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_tenant_organization
  ON public.exam_timetable_slots (tenant_id, organization_id);

COMMIT;
