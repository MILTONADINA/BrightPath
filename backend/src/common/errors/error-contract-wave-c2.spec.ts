import { registryProblems } from '../graph-native-offline-journeys-policy-helper';
import { ERROR_REGISTRY, registryEntryFor } from './error-contract.registry';

/** Wire codes of the approver grants and university lifecycles, by the
 * registered class a client must land on.
 */
const CLASSES: Readonly<Record<string, readonly string[]>> = {
  'OPERATION.NOT_PERMITTED': [
    'APPROVER_FAMILY_UNKNOWN',
    'APPROVER_SELF_NAMING',
    'APPROVER_ISSUER_REQUIRED',
    'APPROVER_GRANT_NOT_FOUND',
    'APPROVER_PERSON_UNAVAILABLE',
    'APPROVER_PERSON_NOT_IN_SCHOOL',
    'APPROVER_NOT_NAMED',
    'APPROVER_WORK_AUTHOR_UNKNOWN',
    'APPROVER_OWN_WORK',
    'RESEARCH_GOVERNANCE_APPROVER_REQUIRED',
    'RESEARCH_GOVERNANCE_SELF_DECISION',
    'RESEARCH_GOVERNANCE_SCOPE_REQUIRED',
    'QUALIFICATION_NAMED_APPROVER_REQUIRED',
    'TERTIARY_POLICY_AUTHORITY_REFUSED',
    'UNIVERSITY_POLICY_PROPOSER_REQUIRED',
    'ASSIGNMENT_SELF_APPROVAL_REFUSED',
  ],
  'RESOURCE.NOT_FOUND': [
    'RESEARCH_GOVERNANCE_SUBJECT_NOT_FOUND',
    'RESEARCH_GOVERNANCE_NOT_FOUND',
    'QUALIFICATION_VERSION_NOT_FOUND',
    'HR_ASSIGNMENT_TARGET_NOT_AVAILABLE',
  ],
  'VALIDATION.FAILED': [
    'RESEARCH_GOVERNANCE_INPUT_INVALID',
    'QUALIFICATION_INPUT_INVALID',
    'QUALIFICATION_RESOURCE_NOT_AVAILABLE',
    'QUALIFICATION_SUBJECT_NOT_AVAILABLE',
    'QUALIFICATION_WINDOW_INVALID',
    'QUALIFICATION_PROVENANCE_REQUIRED',
    'QUALIFICATION_CONFLICT_SCOPE_REQUIRED',
    'QUALIFICATION_DECLARATION_REQUIRED',
    'QUALIFICATION_CONFLICT_NOT_CLEARED',
    'QUALIFICATION_FACT_STATE_INVALID',
    'QUALIFICATION_ACHIEVEMENT_PROVENANCE_REQUIRED',
    'QUALIFICATION_ACHIEVEMENT_NOT_CURRENT',
    'QUALIFICATION_WAIVER_EVIDENCE_REQUIRED',
    'QUALIFICATION_WAIVER_EVIDENCE_STALE',
    'QUALIFICATION_POLICY_INVALID',
    'QUALIFICATION_CURRENT_EVIDENCE_REQUIRED',
    'QUALIFICATION_CRITERION_INVALID',
    'QUALIFICATION_SELF_APPROVAL_REFUSED',
    'QUALIFICATION_DRAFT_REQUIRED',
    'QUALIFICATION_POLICY_NOT_PUBLISHED',
    'QUALIFICATION_CODE_NOT_PUBLISHED',
    'QUALIFICATION_EVIDENCE_NOT_CURRENT',
    'TERTIARY_POLICY_INVALID',
    'ASSIGNMENT_DECISION_INVALID',
    'HR_ASSIGNMENT_DATE_REQUIRED',
  ],
  'SYNC.CONFLICT': [
    'APPROVER_WINDOW_INVALID',
    'APPROVER_INTENT_CONFLICT',
    'APPROVER_BACKDATE_REFUSED',
    'APPROVER_CORRECTION_SUBJECT_MISMATCH',
    'APPROVER_ALREADY_NAMED',
    'APPROVER_ALREADY_REVOKED',
    'APPROVER_REASON_REQUIRED',
    'RESEARCH_GOVERNANCE_BASE_CONFLICT',
    'RESEARCH_GOVERNANCE_INTENT_CONFLICT',
    'RESEARCH_GOVERNANCE_BACKDATE_REFUSED',
    'RESEARCH_GOVERNANCE_RETRY',
    'QUALIFICATION_VERSION_OR_INTENT_CONFLICT',
    'TERTIARY_POLICY_CHANGED',
    'TERTIARY_POLICY_INTENT_REUSED',
  ],
  // Verifier F5, F6: the same request gets the same answer every time.
  'OPERATION.NOT_AVAILABLE': [
    'APPROVER_ISOLATION_UNSUPPORTED',
    'APPROVER_TRANSACTION_INVALID',
    'APPROVER_ENDING_INCOMPLETE',
    'APPROVER_GRANT_INVALID',
    'APPROVER_LOOKUP_INCOMPLETE',
    'TERTIARY_POLICY_NOT_AVAILABLE',
  ],
  // Verifier F2: these carry the invite-and-name prompt on the wire.
  'APPROVER.NOMINATION.REQUIRED': [
    'APPROVER_NOT_NAMED_YET',
    'ASSIGNMENT_NAMED_APPROVER_REQUIRED',
  ],
  // A clock that could not be read may answer the next time.
  'INTERNAL.ERROR': ['APPROVER_CLOCK_UNAVAILABLE'],
  'RELEASE.OPERATION.DISABLED': [
    'RESEARCH_PANEL_LIFECYCLE_NOT_AVAILABLE',
    'RESEARCH_CAPABILITY_LIFECYCLE_NOT_AVAILABLE',
  ],
};

const RESEARCH_POLICY: ReadonlyArray<readonly [string, string]> = [
  ['NOT_FOUND', 'RESOURCE.NOT_FOUND'],
  ['APPROVER_REQUIRED', 'OPERATION.NOT_PERMITTED'],
  ['SELF_APPROVAL', 'OPERATION.NOT_PERMITTED'],
  ['INVALID', 'VALIDATION.FAILED'],
  ['WINDOW_CONFLICT', 'VALIDATION.FAILED'],
  ['INTENT_CONFLICT', 'SYNC.CONFLICT'],
  ['NOT_AVAILABLE', 'OPERATION.NOT_AVAILABLE'],
  ['VERSION_CONFLICT', 'SYNC.CONFLICT'],
  ['DRAFT_REQUIRED', 'SYNC.CONFLICT'],
];

describe('wave c2 codes in the shared error registry (BP-ERROR-CONTRACT-001)', () => {
  it.each(
    Object.entries(CLASSES).flatMap(([name, codes]) =>
      codes.map((code) => [code, name]),
    ),
  )('%s is registered as %s', (code, name) => {
    const target = registryEntryFor(name);
    expect(target).not.toBeNull();
    expect(registryEntryFor(code)).toBe(target);
  });

  it.each(RESEARCH_POLICY)(
    'RESEARCH.POLICY.%s is registered as %s',
    (name, target) => {
      expect(registryEntryFor(`RESEARCH.POLICY.${name}`)).toBe(
        registryEntryFor(target),
      );
    },
  );

  it.each([
    'APPROVER_GRANT_INVALID',
    'APPROVER_LOOKUP_INCOMPLETE',
    'APPROVER_TRANSACTION_INVALID',
    'TERTIARY_POLICY_NOT_AVAILABLE',
    'RESEARCH.POLICY.NOT_AVAILABLE',
  ])('%s is never advertised as retryable or a conflict', (code) => {
    expect(registryEntryFor(code)).toMatchObject({
      retryability: 'never',
      reconciliation: 'none',
      client_transition: 'unavailable',
    });
  });

  it('keeps the invite-and-name prompt of the assignment refusal', () => {
    expect(
      registryEntryFor('ASSIGNMENT_NAMED_APPROVER_REQUIRED'),
    ).toMatchObject({
      code: 'APPROVER.NOMINATION.REQUIRED',
      status: 403,
      details: ['family', 'next_action'],
    });
  });

  it('keeps the registry valid', () => {
    expect(registryProblems(ERROR_REGISTRY)).toEqual([]);
  });
});
