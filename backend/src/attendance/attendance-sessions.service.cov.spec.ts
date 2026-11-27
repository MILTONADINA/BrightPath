import { AttendanceSessionsService } from './attendance-sessions.service';
import { getAttendanceSession } from './attendance-session-read.helper';

jest.mock('./attendance-session-read.helper', () => ({
  getAttendanceSession: jest.fn().mockResolvedValue({ id: 'session-1' }),
  listAttendanceSessions: jest.fn(),
}));

describe('AttendanceSessionsService.getSession', () => {
  it('loads the session inside the caller tenant', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
    };
    const service = new AttendanceSessionsService(prisma as never);
    await expect(
      service.getSession('user-1', 'session-1', ['teacher']),
    ).resolves.toEqual({ id: 'session-1' });
    expect(getAttendanceSession).toHaveBeenCalledWith(
      prisma,
      'tenant-1',
      'user-1',
      'session-1',
      ['teacher'],
    );
  });
});
