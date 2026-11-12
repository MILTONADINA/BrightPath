-- ADR-006 school scope for transcript requests. A request had no school, so a staff
-- member of one school could reach a sibling school's request in the same tenant.
-- organization_id is backfilled from the student's school (students.organization_id,
-- NOT NULL), then required. Every request read and write predicates it in NestJS.
BEGIN;

ALTER TABLE public.transcript_requests
  ADD COLUMN IF NOT EXISTS organization_id uuid
  REFERENCES public.organizations(id) ON DELETE NO ACTION;

UPDATE public.transcript_requests tr
   SET organization_id = s.organization_id
  FROM public.students s
 WHERE s.id = tr.student_id
   AND s.tenant_id = tr.tenant_id
   AND tr.organization_id IS NULL;

ALTER TABLE public.transcript_requests
  ALTER COLUMN organization_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_transcript_requests_tenant_school
  ON public.transcript_requests (tenant_id, organization_id);

COMMIT;
