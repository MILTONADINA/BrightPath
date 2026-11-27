import { ErrorCode } from '../common/errors/error-codes';
import {
  commitDbRefusal,
  sameCommitRequest,
} from './attendance-configured-commit.helper';

const commit = {
  id: 'commit-1',
  organization_id: 'org-1',
  session_id: 'session-1',
  intent_id: 'idem-test-1',
  effect_id: 'effect-1',
  base_roster_version: 2,
  policy_version_id: 'policy-1',
  entry_count: 1,
  committed_at: new Date('2026-11-10T00:00:00Z'),
};

describe('configured commit comparison and db refusals', () => {
  it('returns false without reading marks when the aggregate identity differs', async () => {
    const findMany = jest.fn();
    const same = await sameCommitRequest(
      { attendance_commit_marks: { findMany } } as never,
      'tenant-1',
      'org-1',
      commit,
      'session-1',
      {
        base_roster_version: 1,
        policy_version_id: 'policy-1',
        marks: [{ learner_id: 'l', status: 'PRESENT' }],
      },
    );
    expect(same).toBe(false);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('maps roster, policy, incomplete and already-committed database refusals', () => {
    expect(commitDbRefusal(new Error('attendance.roster_conflict'))?.code).toBe(
      ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
    );
    expect(commitDbRefusal(new Error('attendance.policy_conflict'))?.code).toBe(
      ErrorCode.ATTENDANCE_POLICY_CONFLICT,
    );
    expect(
      commitDbRefusal(new Error('attendance.commit_incomplete'))?.code,
    ).toBe(ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE);
    expect(
      commitDbRefusal(new Error('attendance.session_committed'))?.code,
    ).toBe(ErrorCode.ATTENDANCE_SESSION_COMMITTED);
    expect(commitDbRefusal(new Error('other'))).toBeNull();
    expect(commitDbRefusal('not-an-error')).toBeNull();
  });
});
