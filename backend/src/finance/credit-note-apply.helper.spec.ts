import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertPlatformAdminCaller } from './credit-note-apply.helper';

describe('assertPlatformAdminCaller', () => {
  const prisma = {
    user_roles: { findFirst: jest.fn(), findMany: jest.fn() },
  };

  beforeEach(() => jest.clearAllMocks());

  it('INV-TRUTH-004: finds a platform grant beyond a 100-role prefix', async () => {
    prisma.user_roles.findMany.mockResolvedValue(
      Array.from({ length: 100 }, () => ({ role: 'teacher' })),
    );
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'late-platform' });

    await expect(
      assertPlatformAdminCaller(
        prisma as unknown as PrismaService,
        'platform-user',
      ),
    ).resolves.toBeUndefined();
    expect(prisma.user_roles.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'platform-user',
        role: {
          in: ['platform_admin', 'super_admin'],
          mode: 'insensitive',
        },
      },
      select: { id: true },
    });
  });

  it('preserves denial when no platform grant exists', async () => {
    prisma.user_roles.findFirst.mockResolvedValue(null);
    await expect(
      assertPlatformAdminCaller(
        prisma as unknown as PrismaService,
        'ordinary-user',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
