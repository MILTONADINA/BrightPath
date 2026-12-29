/**
 * BP-ERROR-CONTRACT-001 FR-001: every refusal code of wiring wave a2 (locale
 * settings, academic structure, institution analytics) is bound in the one
 * registry, so a client never receives the unregistered fallback for it.
 */
import { errorContractFields } from '../filters/error-envelope.helper';
import { ERROR_REGISTRY, registryEntryFor } from './error-contract.registry';
import { redactDetails } from './error-contract.redaction';
import { registryProblems } from '../graph-native-offline-journeys-policy-helper';

const programme = (suffix: string) => `ACADEMIC_PROGRAMME_${suffix}`;
const subject = (suffix: string) => `SUBJECT_CATALOGUE_${suffix}`;

/** status the throw site emits -> codes */
const CODES: Record<number, string[]> = {
  400: ['INDICATOR.DEFINITION.INVALID'],
  403: [
    'LOCALE.APPROVER.NOT_NAMED',
    'LOCALE.APPROVER.SELF',
    'LOCALE.HOLD.LIFT_BY_PLACER',
    'LOCALE.HOLD.SELF_SUBJECT',
    'LOCALE.CONTROL.NOT_AUTHORIZED',
    'LOCALE.CONTROL.SAME_OPERATOR',
    'INDICATOR.DEFINITION.APPROVER_REQUIRED',
    'INDICATOR.DEFINITION.APPROVER_NOT_NAMED',
    'INDICATOR.DEFINITION.SELF_APPROVAL',
    programme('SELF_PUBLISH_REFUSED'),
    programme('APPROVER_REQUIRED'),
    subject('SELF_PUBLISH_REFUSED'),
    subject('APPROVER_REQUIRED'),
    'APPROVER_FAMILY_UNKNOWN',
    'APPROVER_ISSUER_REQUIRED',
    'APPROVER_GRANT_NOT_FOUND',
    'APPROVER_SELF_NAMING',
    'APPROVER_PERSON_UNAVAILABLE',
    'APPROVER_PERSON_NOT_IN_SCHOOL',
    'APPROVER_NOT_NAMED',
    'APPROVER_NOT_NAMED_YET',
    'APPROVER_WORK_AUTHOR_UNKNOWN',
    'APPROVER_OWN_WORK',
  ],
  404: [
    'INDICATOR.DEFINITION.SCHOOL_NOT_FOUND',
    'INDICATOR.DEFINITION.NOT_FOUND',
    programme('NOT_FOUND'),
    programme('DEPARTMENT_NOT_FOUND'),
    programme('DRAFT_NOT_FOUND'),
    subject('SCHOOL_NOT_FOUND'),
    subject('DRAFT_NOT_FOUND'),
  ],
  409: [
    'LOCALE.HOLD.ACTIVE',
    'LOCALE.HOLD.NOT_ACTIVE',
    'LOCALE.LIFECYCLE.ALREADY_PUBLISHED',
    'LOCALE.LIFECYCLE.STALE_BASE',
    'LOCALE.LIFECYCLE.VERSION_EXISTS',
    'INDICATOR.DEFINITION.CONFLICT',
    programme('KEY_REUSED'),
    programme('IDENTITY_CHANGE_REFUSED'),
    programme('CODE_TAKEN'),
    programme('STALE_BASE'),
    programme('ALREADY_PUBLISHED'),
    programme('CHANGED_CONCURRENTLY'),
    subject('KEY_REUSED'),
    subject('STALE_BASE'),
    subject('ALREADY_PUBLISHED'),
    subject('CHANGED_CONCURRENTLY'),
    'ENROLMENT_ALREADY_ACTIVE',
    'APPROVER_INTENT_CONFLICT',
    'APPROVER_ALREADY_NAMED',
    'APPROVER_ALREADY_REVOKED',
    'APPROVER_CORRECTION_SUBJECT_MISMATCH',
  ],
  422: [
    'LOCALE.LIFECYCLE.EFFECTIVE_NOT_AFTER',
    'INDICATOR.DEFINITION.LATER_EVALUATIONS_ONLY',
    programme('FIRST_VERSION_NOT_EFFECTIVE'),
    programme('NOT_PUBLISHED'),
    programme('NOT_OFFERED'),
    subject('SUBJECT_UNKNOWN'),
  ],
};

const cases = Object.entries(CODES).flatMap(([status, codes]) =>
  codes.map((code) => [code, Number(status)] as const),
);

describe('BP-ERROR-CONTRACT-001 wiring wave a2 codes', () => {
  it.each(cases)('registers %s (%i)', (code, status) => {
    expect(errorContractFields(code, status, 'correlation-1')).toMatchObject({
      registered: true,
    });
  });

  it.each(cases)('documents for %s the status sent (%i)', (code, status) => {
    expect(registryEntryFor(code)?.status).toBe(status);
  });

  it('binds each namespaced code to its own row with the emitted status', () => {
    for (const [code, status] of cases.filter(([c]) => c.includes('.'))) {
      expect(registryEntryFor(code)).toMatchObject({ code, status });
    }
    expect(registryProblems(ERROR_REGISTRY)).toEqual([]);
  });

  it('keeps the invite-an-approver prompt of the legal-hold refusals', () => {
    for (const code of ['LOCALE.APPROVER.NOT_NAMED', 'LOCALE.APPROVER.SELF']) {
      expect(
        redactDetails(
          { next_step: 'invite_and_name_approver', other: 'x' },
          registryEntryFor(code),
        ),
      ).toEqual({ next_step: 'invite_and_name_approver' });
    }
  });
});
