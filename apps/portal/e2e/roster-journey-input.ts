/**
 * Feature 96 FR-006 / FIRST_SCHOOL_PORTAL_V1 row 51: learner creation only.
 * The paste grammar still has a class slot, but it is optional and never saved.
 * Keep it even when empty so the explicit status cannot be parsed as a class.
 * Placement (row 21) needs a separate authorized enrolment prerequisite and
 * membership operation; neither a class hint nor status "enrolled" proves it.
 */
export const ROSTER_LEARNER_ONLY_NOTICE =
  'This step creates learner records only. Learners are placed in a class separately, through enrolment.';
export const ROSTER_CLASS_NOT_SAVED_NOTICE =
  'Row 1: the class is not saved in this step. It creates the learner record only; place the learner in a class through enrolment.';

export const ROSTER_CREATION_CASES = [
  { key: 'MIN', label: 'minimum input without a class', classText: '' },
  {
    key: 'HINT',
    label: 'a class hint that is explicitly not saved',
    // Synthetic text, not a seeded placement target (even an unresolved hint is advisory).
    classText: 'E2E class hint (not a placement)',
  },
] as const;

export function rosterJourneyInput(run: string, classText = '') {
  if (!/^[A-Z0-9]+$/.test(run)) {
    throw new Error('The synthetic run marker must contain uppercase letters and digits only.');
  }
  if (/[\t\r\n]/.test(classText)) {
    throw new Error('The optional class hint must occupy one paste cell.');
  }
  const learner = {
    learner_number: `E2E-${run}`,
    first_name: 'E2E',
    last_name: `Roster${run}`,
    status: 'enrolled' as const,
  };
  return {
    learner,
    paste: [
      learner.learner_number,
      learner.first_name,
      learner.last_name,
      classText,
      learner.status,
    ].join('\t'),
  };
}
