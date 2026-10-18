import { backendApi } from './backendApi';

/**
 * Teacher-analytics batch reads: the assessments for one (class, subject) and
 * the grades behind them.
 *
 * Split out of teacher-portal.ts to keep that file under the 300-line portal
 * cap; the WHY of each function is on the function itself.
 */

/**
 * Assessments for ONE class-section + subject.
 *
 * Two things were wrong here. GET /assessments always runs through
 * findReadableAssessments (the controller passes a caller unconditionally),
 * which returns the cursor envelope `{ success, data, meta }` — NOT an array.
 * `assessments.length` was therefore `undefined`, `undefined > 0` is false,
 * and every analytics number stayed 0 while `totalAssessments` became NaN in
 * the overall card.
 *
 * And it took a tenantId it never sent, so it fetched the WHOLE tenant's
 * assessments and attributed them to whichever class the caller happened to
 * be looping over — identical figures on every row, and an overall total of
 * (classes x tenant-wide assessments).
 */
export async function fetchScopedAssessments(
  filters: { classId?: string; subjectId?: string } = {},
): Promise<{ id: string; max_marks: number }[]> {
  const { data } = await backendApi.get<
    | { id: string; max_marks: number }[]
    | { data?: { id: string; max_marks: number }[] }
  >('/assessments', {
    params: {
      ...(filters.classId ? { classId: filters.classId } : {}),
      ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
      limit: 100,
    },
  });
  // Tolerate both shapes: the envelope is what the server sends today, the
  // bare array is what the un-callered service branch would send.
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.data) ? data.data : [];
}

/**
 * Grades for a set of assessments.
 *
 * `score` is `marks_obtained` — RAW MARKS against that grade's own max_marks,
 * which varies per assessment. `percentage` is the DB's generated
 * `marks_obtained / max_marks * 100` and is the only field safe to average or
 * compare against a pass mark.
 */
export async function fetchGradesForAssessments(
  assessmentIds: string[],
): Promise<
  { score: number | null; percentage: number | null; assessment_id: string }[]
> {
  if (assessmentIds.length === 0) return [];
  const { data } = await backendApi.get<
    { score: number | null; percentage: number | null; assessment_id: string }[]
  >(
    '/grades/by-assessments',
    { params: { assessmentIds: assessmentIds.join(',') } }
  );
  return Array.isArray(data) ? data : [];
}
