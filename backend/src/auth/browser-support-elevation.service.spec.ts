import { Test } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BrowserSupportElevationService } from './browser-support-elevation.service';

const target = {
  tenant_id: 'tenant-1',
  organization_id: 'school-a',
  status: 'active',
};
const data = { targetUserId: 'target', reason: 'support', intent_id: 'intent' };

function fixture(roles: string[]) {
  // A missing ceiling must admit the target, not fail on an incomplete double.
  const row = {
    id: 'elevation',
    admin_id: 'actor',
    target_user_id: 'target',
    tenant_id: 'tenant-1',
    reason: 'support',
    started_at: new Date(),
    expires_at: new Date(),
    ended_at: null,
  };
  const prisma = {
    profiles: { findFirst: jest.fn().mockResolvedValue(target) },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'school-a' }),
    },
    $queryRaw: jest
      .fn()
      .mockResolvedValueOnce([{ ok: true }])
      .mockResolvedValueOnce([
        { role: 'platform_admin', organization_id: null },
      ])
      .mockResolvedValueOnce(
        roles.map((role) => ({ role, organization_id: null })),
      )
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row]),
    $executeRaw: jest.fn(),
  };
  return {
    prisma,
    row,
    module: Test.createTestingModule({
      providers: [
        BrowserSupportElevationService,
        {
          provide: PrismaService,
          useValue: {
            $transaction: (run: (tx: typeof prisma) => Promise<unknown>) =>
              run(prisma),
          },
        },
      ],
    }).compile(),
  };
}

describe('browser support uses the native impersonation role ceiling', () => {
  it.each([
    ['equal', ['platform_admin']],
    ['higher', ['vendor']],
    ['multiple roles, equal', ['teacher', 'platform_admin']],
    ['multiple roles, higher', ['student', 'vendor']],
  ])(
    'refuses %s authority before any elevation write',
    async (_label, roles) => {
      const f = fixture(roles);
      const module = await f.module;
      await expect(
        module
          .get(BrowserSupportElevationService)
          .start('web-session', 1, 'actor', data),
      ).rejects.toThrow(ForbiddenException);
      expect(f.prisma.$executeRaw).not.toHaveBeenCalled();
      expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(3);
      await module.close();
    },
  );

  it('admits a lower-authority multi-role target after scoped authority checks', async () => {
    const f = fixture(['student', 'teacher']);
    const { row } = f;
    const module = await f.module;
    await expect(
      module
        .get(BrowserSupportElevationService)
        .start('web-session', 1, 'actor', data),
    ).resolves.toMatchObject({ elevated: true, session: { id: row.id } });
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(6);
    expect(f.prisma.$executeRaw).toHaveBeenCalledTimes(1);
    await module.close();
  });
});
