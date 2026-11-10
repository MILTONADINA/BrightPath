/**
 * Client-side checks for a cohort form. These shape the editor's feedback only;
 * the backend enforces the period, level and capacity rules (FR-005).
 */
export interface CohortForm {
  calendarVersionId: string;
  name: string;
  levelCode: string;
  capacity: string;
}

const LEVEL_CODE = /^[A-Za-z0-9_-]{1,32}$/;

/** The first problem with a cohort form, in plain words, or null when valid. */
export function cohortFormProblem(form: CohortForm): string | null {
  if (!form.calendarVersionId) return 'Choose the published calendar this cohort belongs to.';
  const name = form.name.trim();
  if (name === '') return 'Give the cohort a name.';
  if (name.length > 120) return 'The cohort name must be 120 characters or fewer.';
  if (!LEVEL_CODE.test(form.levelCode.trim())) {
    return 'The level code uses letters, digits, _ or - (up to 32 characters).';
  }
  const capacity = Number(form.capacity);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 5000) {
    return 'Capacity must be a whole number from 1 to 5000.';
  }
  return null;
}
