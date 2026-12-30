import { ErrorCode } from '../common/errors/error-codes';
import {
  assertExceptionRequestWithinPolicy,
  exceptionRefusal,
} from './tertiary-exception-rules.helper';

const policy = {
  policyVersionId: 'p',
  minimumEvidenceItems: 2,
  maxValidityDays: 10,
};
const now = new Date('2026-11-10T00:00:00Z');

describe('exception rule edges', () => {
  it('requires the policy minimum evidence', () => {
    expect(() =>
      assertExceptionRequestWithinPolicy(
        { evidence_refs: ['one'], expires_at: '2026-11-12T00:00:00Z' } as never,
        policy,
        now,
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.VALIDATION_FIELD_INVALID }),
    );
  });

  it('maps wrong-scope and incomplete-request refusals', () => {
    expect(exceptionRefusal('wrong_scope').code).toBe(
      'TERTIARY_ATTENDANCE.STATE.CONFLICT',
    );
    expect(exceptionRefusal('evidence_required').code).toBe(
      ErrorCode.VALIDATION_FIELD_INVALID,
    );
  });
});
