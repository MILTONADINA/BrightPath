/**
 * The seeded, NON-SECRET values the list A journeys need (ids, names, numbers).
 *
 * On the self-hosted staging stack deploy/selfhost/seed/e2e-principals.mjs
 * reads them back from the synthetic seed rows and writes them to the
 * gitignored deploy/selfhost/e2e-fixtures.local.env. A process environment
 * value of the same name still wins. The file never holds a credential: only
 * the keys below are ever taken from it.
 *
 * A seeded value describes the seeded principal that consumes it. When that
 * principal comes from E2E_* instead (another account, possibly another
 * school), the file value no longer applies and is dropped, so the journey
 * reports the value as missing instead of acting on the wrong account.
 */
export const LIST_A_FIXTURE_KEYS = [
  'E2E_GRADE_ASSESSMENT_ID',
  'E2E_GRADE_ASSESSMENT_NAME',
  'E2E_GRADE_CORRECT_LEARNER_ID',
  'E2E_GRADE_WITHDRAW_LEARNER_ID',
  'E2E_ROSTER_PERIOD',
  'E2E_ROSTER_CLASS',
  'E2E_WITHDRAW_ENROLMENT_ID',
  'E2E_OPS_SIGNAL_JOURNEY',
  'E2E_PLATFORM_GRANTEE_ID',
  'E2E_SESSION_TARGET_NAME',
  'E2E_STATEMENT_ADMISSION_NUMBER',
  'E2E_TEACHER_GRADE_ASSESSMENT_ID',
  'E2E_GUARDIAN_LEARNER_ID',
  'E2E_PAYER_LEARNER_ID',
  'E2E_SIBLING_LEAF_LEARNER_ID',
  'E2E_CROSS_TENANT_LEARNER_ID',
  // P3 (seed step 8, ff89dcaf3d): the learner record the seeded student principal is bound to by students.profile_id.
  'E2E_STUDENT_LEARNER_ID',
  // P3 G-10 (BP-GUARDIAN-INVITE, OWNER-INVITE-001 amendment 2026-11-24): ONE live `guardian` learner_relationships
  // row whose party is a guardian RECORD not yet bound to any subject (guardians.user_id IS NULL), its learner and
  // its leaf school. Not written by the seed today: seed/e2e-principals.mjs binds its only guardian record to
  // synthetic.guardian@example.org, so the G-10 journey reports these as missing. Acceptance CONSUMES the row.
  'E2E_INVITE_GUARDIAN_RELATIONSHIP_ID',
  'E2E_INVITE_GUARDIAN_LEARNER_ID',
  'E2E_INVITE_GUARDIAN_SCHOOL_ID',
  // BP-LEARNER-ONBOARD-001: the name of a published class (academic_cohort_versions) offered on
  // /students/onboard whose school also has a published enrolment policy admitting existing learners.
  // Not written by the seed today (list-a-people.spec.ts names the gap).
  'E2E_ONBOARD_COHORT',
  // P7 full-platform journeys (seed/e2e-principals-p7.mjs): a SUBMITTED admissions application of leaf school A, the
  // seeded learner and current term for the report-card attempt, a dormitory of leaf school A, and a message authored
  // by the seeded teacher in a two-participant conversation.
  'E2E_ADMISSIONS_APPLICATION_ID',
  'E2E_REPORT_CARD_LEARNER_ID',
  'E2E_REPORT_CARD_TERM_ID',
  'E2E_BOARDING_DORMITORY_ID',
  'E2E_COMM_MESSAGE_ID',
] as const;

export type ListAFixtureKey = (typeof LIST_A_FIXTURE_KEYS)[number];

type Values = Record<string, string | undefined>;

/**
 * Seeded values bound to one seeded principal: dropped when E2E_* names that principal instead. The seeded
 * E2E_GRADE_* values name the assessment the seeded teacher submits in the teacher journey (the review consumes
 * that submission), so they belong to the teacher principal too.
 */
const BOUND_TO_PRINCIPAL: Partial<Record<ListAFixtureKey, string>> = {
  E2E_SESSION_TARGET_NAME: 'E2E_TEACHER_EMAIL',
  E2E_TEACHER_GRADE_ASSESSMENT_ID: 'E2E_TEACHER_EMAIL',
  E2E_GRADE_ASSESSMENT_ID: 'E2E_TEACHER_EMAIL',
  E2E_GRADE_ASSESSMENT_NAME: 'E2E_TEACHER_EMAIL',
  E2E_GRADE_CORRECT_LEARNER_ID: 'E2E_TEACHER_EMAIL',
  E2E_GRADE_WITHDRAW_LEARNER_ID: 'E2E_TEACHER_EMAIL',
  E2E_STATEMENT_ADMISSION_NUMBER: 'E2E_FINANCE_EMAIL',
  // P3: the learners a relationship names belong to the seeded principals that hold it, and the two unlinked
  // learners only mean something next to that same seed (a sibling leaf and a second tenant of ITS tenant).
  E2E_GUARDIAN_LEARNER_ID: 'E2E_GUARDIAN_EMAIL',
  E2E_PAYER_LEARNER_ID: 'E2E_PAYER_EMAIL',
  E2E_SIBLING_LEAF_LEARNER_ID: 'E2E_GUARDIAN_EMAIL',
  E2E_CROSS_TENANT_LEARNER_ID: 'E2E_GUARDIAN_EMAIL',
  E2E_STUDENT_LEARNER_ID: 'E2E_STUDENT_EMAIL',
  // The seeded message was authored by the seeded teacher.
  E2E_COMM_MESSAGE_ID: 'E2E_TEACHER_EMAIL',
};

export function resolveListAFixtures(environment: Values, seeded: Values = {}): Record<ListAFixtureKey, string> {
  const resolved = {} as Record<ListAFixtureKey, string>;
  for (const key of LIST_A_FIXTURE_KEYS) {
    const bound = BOUND_TO_PRINCIPAL[key];
    const fromSeed = bound && environment[bound] ? '' : (seeded[key] ?? '');
    resolved[key] = environment[key] || fromSeed;
  }
  return resolved;
}

export const FIXTURES_FILE_LABEL =
  'deploy/selfhost/e2e-fixtures.local.env (written by seed/e2e-principals.mjs)';

/**
 * The grade review journey consumes the teacher journey's submission when both name the same assessment: the
 * submitted versions exist only after the teacher journey ran. Then the review also needs the teacher principal
 * and the teacher assessment, so it is never declared on its own against an assessment nobody submitted.
 */
export function gradeReviewConsumesTeacherSubmission(
  fixtures: Pick<Record<ListAFixtureKey, string>, 'E2E_GRADE_ASSESSMENT_ID' | 'E2E_TEACHER_GRADE_ASSESSMENT_ID'>
): boolean {
  return fixtures.E2E_GRADE_ASSESSMENT_ID !== '' && fixtures.E2E_GRADE_ASSESSMENT_ID === fixtures.E2E_TEACHER_GRADE_ASSESSMENT_ID;
}
