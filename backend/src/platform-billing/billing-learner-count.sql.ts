/**
 * BOR-1. $1 tenant, $2 school, $3 the cutoff's UTC date. One statement, so the
 * count, its digest and the refusal flag describe the same rows.
 */
export const LEARNER_COUNT_SQL = `
WITH learners AS (
  SELECT s.id FROM public.students s
  WHERE s.tenant_id = $1 AND s.organization_id = $2
    AND s.deleted_at IS NULL AND s.current_status = 'active'
), held AS (
  SELECT e.student_id AS id, e.status FROM public.student_enrollments e
  JOIN learners l ON l.id = e.student_id
  WHERE e.tenant_id = $1 AND e.deleted_at IS NULL
    AND e.status IN ('enrolled', 'active')
    AND e.enrollment_date <= $3::date
    AND (e.completion_date IS NULL OR e.completion_date > $3::date)
), counted AS (
  SELECT DISTINCT id FROM held WHERE status = 'enrolled'
), elsewhere AS (
  SELECT id FROM held
  UNION
  SELECT m.learner_id FROM public.enrolment_memberships m
  WHERE m.tenant_id = $1 AND m.organization_id = $2
    AND m.status = 'active' AND m.effective_from <= $3::date
  UNION
  SELECT p.student_id FROM public.student_program_enrollments p
  WHERE p.tenant_id = $1 AND p.status = 'active'
    AND p.created_at < ($3::date + 1)
)
SELECT
  EXISTS (SELECT 1 FROM public.organizations o
    WHERE o.id = $2 AND o.tenant_id = $1 AND o.type = 'school') AS school,
  (SELECT count(*)::int FROM counted) AS counted,
  (SELECT md5(coalesce(string_agg(id::text, ',' ORDER BY id), ''))
    FROM counted) AS digest,
  EXISTS (SELECT 1 FROM elsewhere x JOIN learners l ON l.id = x.id
    WHERE x.id NOT IN (SELECT id FROM counted))
  OR EXISTS (SELECT 1 FROM public.tertiary_enrolments t
    WHERE t.tenant_id = $1 AND t.organization_id = $2) AS unsettled
`;
