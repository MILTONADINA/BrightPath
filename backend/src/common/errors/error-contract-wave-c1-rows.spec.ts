/** BP-ERROR-CONTRACT-001: the wave c1 refusal codes are registered. */
import { BadRequestException } from '@nestjs/common';
import { registryProblems } from '../graph-native-offline-journeys-policy-helper';
import { filterException } from '../filters/error-envelope.fixture';
import { ERROR_REGISTRY, registryEntryFor } from './error-contract.registry';

const TVET_400S = [
  'COMPETENCY.INVALIDATION.REVIEW_EVIDENCE_REQUIRED',
  'COMPETENCY.INVALIDATION.SOURCE_REQUIRED',
  'COMPETENCY.INVALIDATION.WINDOW_UNSUPPORTED',
  'COMPETENCY.QUALIFICATION.SOURCE_REQUIRED',
  'COMPETENCY.RULE.AUTHOR_MISMATCH',
  'COMPETENCY.RULE.HISTORY_QUERY_INVALID',
  'COMPETENCY.RULE.NOT_EFFECTIVE',
  'COMPETENCY.RULE.SOURCE_REQUIRED',
  'PLACEMENT.RECORD.PARTNER_MISMATCH',
  'PLACEMENT.RECORD.SOURCE_REQUIRED',
  'PRODUCER.PROVENANCE.REQUIRED',
  'PRODUCER.REVIEW.PROVENANCE_REQUIRED',
  'PRODUCER.REVIEW.QUERY_INVALID',
  'PRODUCER.SUBMISSION.AUTHOR_MISMATCH',
  'PRODUCER.SUBMISSION.INVALID',
];
const EVIDENCE_503S = [
  'DEFINITION_REQUIRED',
  'JOURNEY_REQUIRED',
  'NOT_IN_FORCE',
  'POLICY_REQUIRED',
  'PRECISION_REFUSED',
  'PROJECTION_INVALID',
  'RELEASE_DISABLED',
  'RETRY_SAME_RECEIPT',
  'SOURCE_INVALID',
  'TOO_MANY_SUBJECTS',
  'UNAVAILABLE',
];
const POLICY_400S = [
  'ALUMNI_COST_APPROVAL_NOT_CURRENT',
  'ALUMNI_DIRECTORY_POLICY_LEGACY_RECONCILIATION_REQUIRED',
  'ALUMNI_FEEDBACK_AUDIENCE_REQUIRED',
  'ALUMNI_FEEDBACK_GRANT_MISSING',
  'ALUMNI_FEEDBACK_LEGACY_RECONCILIATION_REQUIRED',
  'ALUMNI_FEEDBACK_REGRANT_NOT_AVAILABLE',
  'ALUMNI_POLICY_EVIDENCE_REQUIRED',
  'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED',
  'ALUMNI_POLICY_PREPARER_REQUIRED',
  'ALUMNI_POLICY_SELF_APPROVAL',
  'ALUMNI_POLICY_TIMEZONE_INVALID',
  'ALUMNI_POLICY_VALUES_INVALID',
  'ALUMNI_POLICY_VERSION_CONFLICT',
  'ALUMNI_POLICY_VERSION_INVALID',
  'ALUMNI_POLICY_WINDOW_INVALID',
  'ALUMNI_POLICY_WINDOW_STALE',
  'ALUMNI_QUIET_HOURS_EXPIRED',
  'ALUMNI_QUIET_HOURS_NOT_PUBLISHED',
];

const EXPECTED: [string, number][] = [
  ...TVET_400S.map((code): [string, number] => [code, 422]),
  ['COMPETENCY.QUALIFICATION.SUBJECT_REFUSED', 403],
  ['PLACEMENT.RECORD.SUBJECT_REFUSED', 403],
  ['PRODUCER.NAMED_APPROVER.REQUIRED', 403],
  ['PRODUCER.SELF_APPROVAL.REFUSED', 403],
  ['PRODUCER.VERSION.CONFLICT', 409],
  ...EVIDENCE_503S.map((code): [string, number] => [
    `ALUMNI.EVIDENCE.${code}`,
    503,
  ]),
  ['ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED', 403],
  ['ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED', 403],
  ['ALUMNI.EVIDENCE.REPLAY_CONFLICT', 409],
  ['ALUMNI.EVIDENCE.SOURCE_CHANGED', 409],
  ['ALUMNI.EVIDENCE.STALE_SNAPSHOT', 409],
  ['ALUMNI.EVIDENCE.VERSION_CONFLICT', 409],
  ['ALUMNI.WIRE.PREREQUISITE_INVALID', 400],
  ...POLICY_400S.map((code): [string, number] => [code, 400]),
  ['ALUMNI_POLICY_SCHOOL_NOT_GRANTED', 403],
];

const SCHOOL = '20000000-0000-4000-8000-000000000001';

class ProvenRefusal extends BadRequestException {
  readonly provenNoEffect = true as const;
}

describe('BP-ERROR-CONTRACT-001 wave c1 codes', () => {
  it.each(EXPECTED)('AC4 %s is registered with status %i', (code, status) => {
    expect(registryEntryFor(code)).toMatchObject({ status });
  });

  it('AC4 the registry stays well formed with them', () => {
    expect(registryProblems(ERROR_REGISTRY)).toEqual([]);
  });

  it.each([
    'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED',
    'ALUMNI_POLICY_SELF_APPROVAL',
  ])(
    'AC4 %s keeps its prompt on the wire and drops every other detail',
    (code) => {
      const answer = filterException(
        new ProvenRefusal({
          code,
          message: 'This operation is not available',
          details: {
            prompt: 'INVITE_AND_NAME_APPROVER',
            family: 'alumni.quiet_hours',
            organizationId: SCHOOL,
            personId: SCHOOL,
          },
        }),
      );
      expect(answer.body.error.code).toBe(code);
      expect(answer.body.error.details).toEqual({
        prompt: 'INVITE_AND_NAME_APPROVER',
        family: 'alumni.quiet_hours',
        organizationId: SCHOOL,
      });
    },
  );

  it.each([
    'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED',
    'ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED',
  ])('AC4 %s keeps the invite prompt on the wire', (code) => {
    const answer = filterException(
      new ProvenRefusal({
        code,
        message: 'Another person must publish this.',
        details: {
          action: 'INVITE_AND_NAME_APPROVER',
          approver_family: 'JOURNEY',
          school_id: SCHOOL,
        },
      }),
    );
    expect(answer.body.error.details).toEqual({
      action: 'INVITE_AND_NAME_APPROVER',
      approver_family: 'JOURNEY',
      school_id: SCHOOL,
    });
  });

  it('AC4 only the wave c1 rows allowlist a school id', () => {
    const codes = ERROR_REGISTRY.filter((e) =>
      e.details.some((key) => ['organizationId', 'school_id'].includes(key)),
    ).map((e) => e.code);
    expect(codes.sort()).toEqual([
      'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED',
      'ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED',
      'ALUMNI.POLICY.NAMED_APPROVER_REQUIRED',
      'ALUMNI.POLICY.SELF_APPROVAL',
    ]);
  });
});
