import { ErrorCode } from '../common/errors/error-codes';
import { policyPublishRefusal } from './attendance-policy.helper';

describe('policyPublishRefusal', () => {
  it('maps each publish-function refusal to its code', () => {
    expect(
      policyPublishRefusal(new Error('attendance.policy_not_configured'))?.code,
    ).toBe(ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED);
    expect(
      policyPublishRefusal(new Error('attendance.policy_not_draft'))?.code,
    ).toBe(ErrorCode.ATTENDANCE_POLICY_NOT_DRAFT);
    expect(
      policyPublishRefusal(new Error('attendance.policy_not_found'))?.code,
    ).toBe(ErrorCode.ATTENDANCE_POLICY_NOT_FOUND);
    expect(
      policyPublishRefusal(new Error('attendance.policy_status_invalid'))?.code,
    ).toBe(ErrorCode.ATTENDANCE_POLICY_INVALID);
    expect(
      policyPublishRefusal(new Error('attendance.policy_session_duplicate'))
        ?.code,
    ).toBe(ErrorCode.ATTENDANCE_POLICY_INVALID);
    expect(policyPublishRefusal('nope')).toBeNull();
  });
});
