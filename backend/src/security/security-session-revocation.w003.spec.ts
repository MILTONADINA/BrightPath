import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SecuritySessionsService } from './security-sessions.service';

describe('SecuritySessionsService per-token revocation', () => {
  let prisma: {
    user_sessions: {
      findFirst: jest.Mock;
      updateMany: jest.Mock;
    };
  };
  let service: SecuritySessionsService;

  beforeEach(() => {
    prisma = {
      user_sessions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({
            id: 'selected-row-tag',
            user_id: 'session-user-tag',
            session_token: 'shared-token-tag',
          })
          .mockResolvedValueOnce({
            id: 'selected-row-tag',
            user_id: 'session-user-tag',
            is_active: false,
          }),
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    };
    service = new SecuritySessionsService(prisma as unknown as PrismaService);
  });

  it('terminates every historical duplicate for the selected session token', async () => {
    const result = await service.executeTerminateSession(
      'selected-row-tag',
      'session-user-tag',
    );

    expect(result).toEqual(
      expect.objectContaining({
        id: 'selected-row-tag',
        is_active: false,
      }),
    );
    expect(prisma.user_sessions.updateMany).toHaveBeenCalledWith({
      where: {
        user_id: 'session-user-tag',
        session_token: 'shared-token-tag',
      },
      data: {
        is_active: false,
        ended_at: expect.any(Date),
      },
    });
  });

  it('preserves ownership denial without mutating any session', async () => {
    prisma.user_sessions.findFirst.mockReset().mockResolvedValue(null);

    await expect(
      service.executeTerminateSession('foreign-row-tag', 'session-user-tag'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.user_sessions.updateMany).not.toHaveBeenCalled();
  });
});
