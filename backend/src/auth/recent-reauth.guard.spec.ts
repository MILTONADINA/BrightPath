import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  RecentReauthGuard,
  REAUTH_FRESHNESS_WINDOW_MS,
} from './recent-reauth.guard';

describe('RecentReauthGuard', () => {
  const now = new Date('2026-08-14T18:00:00.000Z');
  const prisma = { $queryRaw: jest.fn() };
  const guard = new RecentReauthGuard(prisma as unknown as PrismaService);

  const context = (user?: { sub?: string; tenant_id?: string }) =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as unknown as ExecutionContext;

  beforeAll(() => jest.useFakeTimers().setSystemTime(now));
  afterAll(() => jest.useRealTimers());
  beforeEach(() => jest.clearAllMocks());

  it.each([
    ['missing user', undefined],
    ['missing subject', { tenant_id: 'tenant-freshness' }],
    ['missing tenant', { sub: 'user-freshness' }],
  ])('rejects %s without querying identity state', async (_label, user) => {
    await expect(guard.canActivate(context(user))).rejects.toEqual(
      new UnauthorizedException('Recent re-authentication required'),
    );
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it.each([
    ['a missing identity', []],
    ['an identity with no recorded proof', [{ last_reauth_at: null }]],
    [
      'stale freshness',
      [
        {
          last_reauth_at: new Date(
            now.getTime() - REAUTH_FRESHNESS_WINDOW_MS - 1,
          ),
        },
      ],
    ],
    [
      'an implausibly future timestamp',
      [{ last_reauth_at: new Date(now.getTime() + 31_000) }],
    ],
  ])('rejects %s', async (_label, rows) => {
    prisma.$queryRaw.mockResolvedValue(rows);
    await expect(
      guard.canActivate(
        context({ sub: 'user-freshness', tenant_id: 'tenant-freshness' }),
      ),
    ).rejects.toEqual(
      new UnauthorizedException('Recent re-authentication required'),
    );
  });

  it('accepts recent consumed-proof freshness and scopes the lookup', async () => {
    prisma.$queryRaw.mockResolvedValue([
      {
        id: 'identity-freshness',
        username: 'freshness-user',
        last_reauth_at: new Date(now.getTime() - 60_000),
      },
    ]);

    await expect(
      guard.canActivate(
        context({ sub: 'user-freshness', tenant_id: 'tenant-freshness' }),
      ),
    ).resolves.toBe(true);

    const call = prisma.$queryRaw.mock.calls[0];
    expect(call.slice(1)).toContain('user-freshness');
    expect(call.slice(1)).toContain('tenant-freshness');
  });
});
