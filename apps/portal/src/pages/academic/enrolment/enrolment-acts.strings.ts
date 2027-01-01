/** Words of the enrolment acts (feature 31 FR-048/FR-040). Server text is never shown. */
export const ENROLMENT_CREATE_OPERATION = 'BP-ENROLMENT-CREATE-001';
/** The operation of the withdrawal page a member row links to. */
export const WITHDRAW_OPERATION = 'BP-PROGRESSION-WITHDRAW-001';

export const LOAD_FAILED = 'Could not load. Try again.';
export const RELEASE_UNAVAILABLE = "This is not available in your school's release.";
export const OUTCOME_UNKNOWN =
  'We could not confirm whether this was saved. Press the same button again: the same request is sent, so it is not done twice.';

export const PREREQUISITE_UNUSABLE = 'That prerequisite cannot be used for this learner. Authorize it again.';

const REFUSALS: Record<string, string> = {
  ENROLMENT_SECTION_LINK_APPROVER_NOT_NAMED:
    'The school has not named you to approve class links. A school administrator names approvers under School access.',
  ENROLMENT_SECTION_LINK_SECOND_PERSON_REQUIRED: 'A different person must publish the link.',
  ENROLMENT_SECTION_LINK_NOT_PUBLISHED: 'This link is not published, so there is nothing to end.',
  ENROLMENT_SECTION_LINK_NOT_DRAFT: 'This link is no longer a draft.',
  ENROLMENT_SECTION_LINK_SUPERSEDED: 'A newer link of this class exists. Review that one.',
  ENROLMENT_SECTION_LINK_TARGET_INVALID: 'That section cannot take this cohort. Choose another section.',
  'RELEASE.OPERATION.DISABLED': RELEASE_UNAVAILABLE,
  ENROLMENT_POLICY_INTENT_REUSED: 'This draft was already saved with different kinds. Refresh and try again.',
  ENROLMENT_POLICY_NOT_DRAFT: 'This version is already published. Draft a new version to change the policy.',
  ENROLMENT_POLICY_NOT_PUBLISHABLE: 'This draft cannot be published as configured. Check the kinds and try again.',
  ENROLMENT_POLICY_PUBLISH_INTENT_REUSED:
    'This publication request was already used for another version. Refresh and try again.',
  ENROLMENT_PREREQUISITE_NOT_CONFIGURED: 'Publish a prerequisite policy first.',
  ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED: 'The published policy does not name that kind.',
  ENROLMENT_PREREQUISITE_NOT_AUTHORIZED: PREREQUISITE_UNUSABLE,
  ENROLMENT_DUPLICATE_ACTIVE: 'This learner is already enrolled in this class or cohort.',
  ENROLMENT_COHORT_NOT_CURRENT: 'That class or cohort is no longer current.',
  ENROLMENT_SECTION_FULL: 'This class section is full.',
  ENROLMENT_COHORT_FULL: 'This class or cohort is full.',
  ENROLMENT_APPLICATION_DECISION_REQUIRED: 'An admission decision is needed before this learner can be enrolled.',
  ENROLMENT_INTENT_REUSED: 'Another change used this request. Check the learner and try again.',
  ENROLMENT_CONFLICT: 'Another change got there first. Check the learner and try again.',
};

/** A refusal the server answered, in plain words. Nothing was saved. */
export function enrolmentRefusal(error: unknown): string {
  const response = (
    error as { response?: { status?: number; data?: { code?: string; error?: { code?: string } } } }
  )?.response;
  const code = response?.data?.error?.code ?? response?.data?.code;
  if (code && REFUSALS[code]) return REFUSALS[code];
  if (response?.status === 403) return 'You do not have permission to do this.';
  if (response?.status === 404) return 'That record was not found at this school.';
  return 'The request was refused. Nothing changed.';
}

/** A failed read: never shown as an empty result. */
export function readProblem(error: unknown): string {
  return enrolmentRefusal(error) === RELEASE_UNAVAILABLE ? RELEASE_UNAVAILABLE : LOAD_FAILED;
}
