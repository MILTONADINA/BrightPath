import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveUniqueUserEmail } from './username-resolution.helper';

describe('resolveUniqueUserEmail', () => {
  it('normalizes the username and binds the unauthenticated lookup to one tenant', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ email: 'learner@example.com' }]);
    const logger = { error: jest.fn() };

    await expect(
      resolveUniqueUserEmail(
        { $queryRaw: queryRaw } as unknown as PrismaService,
        logger as unknown as Logger,
        'Learner.One',
        'login username resolution',
        'tenant-1',
      ),
    ).resolves.toBe('learner@example.com');

    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(queryRaw.mock.calls[0].slice(1)).toEqual([
      'learner.one',
      'tenant-1',
    ]);
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('returns null when no unique account email exists', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{}]);
    const prisma = { $queryRaw: queryRaw } as unknown as PrismaService;
    const logger = { error: jest.fn() } as unknown as Logger;

    await expect(
      resolveUniqueUserEmail(prisma, logger, 'unknown', 'login', 'tenant-1'),
    ).resolves.toBeNull();
    await expect(
      resolveUniqueUserEmail(
        prisma,
        logger,
        'missing-email',
        'login',
        'tenant-1',
      ),
    ).resolves.toBeNull();
  });

  it('reports infrastructure failure without exposing the database error', async () => {
    const queryRaw = jest.fn().mockRejectedValue(new Error('database offline'));
    const logger = { error: jest.fn() };

    await expect(
      resolveUniqueUserEmail(
        { $queryRaw: queryRaw } as unknown as PrismaService,
        logger as unknown as Logger,
        'learner',
        'login username resolution',
        'tenant-1',
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(logger.error).toHaveBeenCalledWith(
      'login username resolution failed',
      'database offline',
    );
  });
});
