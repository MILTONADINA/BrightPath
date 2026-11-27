import { AttendanceConfiguredSessionService } from './attendance-configured-session.service';
import { listSessionRoster } from './attendance-configured-session-read.helper';

jest.mock('./attendance-configured-session-read.helper', () => ({
  listSessionRoster: jest
    .fn()
    .mockResolvedValue({
      data: [],
      meta: { limit: 50, hasMore: false, nextCursor: null },
    }),
  readScopedSession: jest.fn(),
  listConfiguredSessions: jest.fn(),
}));

describe('AttendanceConfiguredSessionService.roster', () => {
  it('delegates the roster page to the scoped reader', async () => {
    const service = new AttendanceConfiguredSessionService({} as never);
    const page = await service.roster(
      'user-1',
      'tenant-1',
      { grants: [] },
      'session-1',
      { limit: 10 },
    );
    expect(page.data).toEqual([]);
    expect(listSessionRoster).toHaveBeenCalledWith(
      expect.anything(),
      'user-1',
      'tenant-1',
      { grants: [] },
      'session-1',
      { limit: 10 },
    );
  });
});
