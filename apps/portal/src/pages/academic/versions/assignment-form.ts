/**
 * Client-side checks for a staff assignment form (BP-ACADEMIC-ASSIGNMENT-001,
 * FR-001). The backend re-checks the staff member's current employment, the
 * cohort version and every overlap with an existing assignment.
 */
export interface AssignmentForm {
  staffId: string;
  cohortVersionId: string;
  subjectCode: string;
  effectiveFrom: string;
  effectiveTo: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The first problem with an assignment form, in plain words, or null when valid. */
export function assignmentFormProblem(form: AssignmentForm): string | null {
  if (!UUID.test(form.staffId.trim())) return 'Enter the staff member’s ID.';
  if (!UUID.test(form.cohortVersionId.trim())) return 'Enter the published cohort version ID.';
  const subject = form.subjectCode.trim();
  if (subject === '' || subject.length > 32) return 'The subject code is 1 to 32 characters.';
  if (!LOCAL_DATE.test(form.effectiveFrom)) return 'Choose the first day of the assignment.';
  if (form.effectiveTo !== '') {
    if (!LOCAL_DATE.test(form.effectiveTo)) return 'The last day must be a valid date.';
    if (form.effectiveTo < form.effectiveFrom) return 'The last day is before the first day.';
  }
  return null;
}
