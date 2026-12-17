import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  RecentReauthGuard,
  REAUTH_FRESHNESS_WINDOW_MS,
} from './recent-reauth.guard';

/**
 * PENDING-MIGRATION-COVERAGE: session_reauth_proofs @ 20260817012200_session_bound_reauth_proofs.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: this Prisma delegate models the desired
 * post-migration contract; it does not prove the guard can query production.
 */
describe('RecentReauthGuard', () => {
  const now = new Date('2026-08-14T18:00:00.000Z');
  const findFirst = jest.fn();
  const prisma = { session_reauth_proofs: { findFirst } };
  const guard = new RecentReauthGuard(prisma as unknown as PrismaService);

  const context = (user?: {
    sub?: string;
    tenant_id?: string;
    sessionId?: string | null;
  }) =>
    ({
      // Nest always names the controller and handler; the guard routes on both.
      getClass: () => ({ name: 'ReauthProbeController' }),
      getHandler: () => ({ name: 'probe' }),
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as unknown as ExecutionContext;

  const actor = {
    sub: 'user-freshness',
    tenant_id: 'tenant-freshness',
    sessionId: 'session-freshness',
  };

  beforeAll(() => jest.useFakeTimers().setSystemTime(now));
  afterAll(() => jest.useRealTimers());
  beforeEach(() => jest.clearAllMocks());

  const REAUTH_REQUIRED = {
    status: 403,
    response: {
      code: 'AUTH.REAUTH.REQUIRED',
      details: { stepUp: 'REAUTH_REQUIRED' },
    },
  };

  it.each([
    ['missing user', undefined],
    ['missing subject', { tenant_id: 'tenant-freshness', sessionId: 's' }],
    ['missing tenant', { sub: 'user-freshness', sessionId: 's' }],
  ])('rejects %s without querying proof state', async (_label, user) => {
    await expect(guard.canActivate(context(user))).rejects.toEqual(
      new UnauthorizedException('Recent re-authentication required'),
    );
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('FR-007 rejects a missing session with the typed step-up code without querying proof state', async () => {
    await expect(
      guard.canActivate(
        context({ sub: 'user-freshness', tenant_id: 'tenant-freshness' }),
      ),
    ).rejects.toMatchObject(REAUTH_REQUIRED);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it.each([
    ['a missing proof', null],
    [
      'stale freshness',
      {
        authenticated_at: new Date(
          now.getTime() - REAUTH_FRESHNESS_WINDOW_MS - 1,
        ),
        method: 'password',
      },
    ],
    [
      'an implausibly future timestamp',
      {
        authenticated_at: new Date(now.getTime() + 31_000),
        method: 'password',
      },
    ],
  ])(
    'rejects %s [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]',
    async (_label, proof) => {
      findFirst.mockResolvedValue(proof);
      await expect(guard.canActivate(context(actor))).rejects.toMatchObject(
        REAUTH_REQUIRED,
      );
    },
  );

  it('accepts a recent proof and queries the exact session [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
    findFirst.mockResolvedValue({
      authenticated_at: new Date(now.getTime() - 60_000),
      method: 'password',
    });

    await expect(guard.canActivate(context(actor))).resolves.toBe(true);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: actor.tenant_id,
        user_id: actor.sub,
        session_id: actor.sessionId,
      },
      select: { authenticated_at: true, method: true },
    });
  });

  it('does not share session B freshness with a stolen session A token [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
    const stored = [
      {
        session_id: 'session-b-legitimate',
        authenticated_at: new Date(now.getTime() - 10_000),
        method: 'password',
      },
    ];
    findFirst.mockImplementation(
      ({ where }: { where: { session_id?: string } }) =>
        Promise.resolve(
          where.session_id === undefined
            ? stored[0]
            : (stored.find((proof) => proof.session_id === where.session_id) ??
                null),
        ),
    );

    await expect(
      guard.canActivate(context({ ...actor, sessionId: 'session-a-stolen' })),
    ).rejects.toMatchObject(REAUTH_REQUIRED);
    await expect(
      guard.canActivate(
        context({ ...actor, sessionId: 'session-b-legitimate' }),
      ),
    ).resolves.toBe(true);
    expect(stored).toHaveLength(1);
  });
});
