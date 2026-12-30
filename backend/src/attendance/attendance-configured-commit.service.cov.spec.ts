import { ErrorCode } from '../common/errors/error-codes';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';

describe('AttendanceConfiguredCommitService', () => {
  it('answers not-found when the session is outside the tenant', async () => {
    const prisma = {
      attendance_sessions: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const service = new AttendanceConfiguredCommitService(prisma as never);
    await expect(
      service.commit('user-1', 'tenant-1', [], 'session-1', {
        intent_id: 'idem-test-1',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_SESSION_NOT_FOUND });
  });
});
