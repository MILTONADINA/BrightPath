import { UnauthorizedException } from '@nestjs/common';
import { BffSessionAuthenticator } from '../bff-session-authenticator';
import { revokeAllUserSessions } from '../session-tracking.helper';

const USER = '11111111-1111-4111-8111-111111111111';

/**
 * Two "instances" share one durable store; each has its own authenticator and
 * may hold a positive result from an earlier request. Revocation on instance A
 * must be observed by instance B at its next protected boundary.
 */
function sharedStore() {
  const state = { revoked: false };
  const binding = {
    sessionId: 's1',
    userId: USER,
    tenantId: 't1',
    scope: 'tenant',
    generation: 0,
  };
  const store = {
    load: jest.fn(async () => {
      if (state.revoked)
        throw new UnauthorizedException('BFF session is unavailable');
      return {
        binding,
        credentials: { accessToken: 'a', refreshToken: 'r' },
        idleExpiresAt: new Date(Date.now() + 60_000),
        absoluteExpiresAt: new Date(Date.now() + 120_000),
      };
    }),
  };
  return { state, store };
}

describe('US-42.7 revocation is observed at the next protected boundary on every instance', () => {
  it('instance B denies the next request after instance A revokes, despite an earlier success', async () => {
    const { state, store } = sharedStore();
    const strategy = {
      validateProviderAccessToken: jest.fn(async () => ({
        userId: USER,
        tenant_id: 't1',
      })),
    };
    const instanceB = new BffSessionAuthenticator(
      store as never,
      strategy as never,
    );
    await expect(instanceB.authenticate('handle')).resolves.toMatchObject({
      userId: USER,
    });
    // Instance A: durable revoke-all (device + BFF) in one transaction.
    const tx = {
      user_sessions: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ installed: true }])
        .mockImplementationOnce(async () => {
          state.revoked = true;
          return [{ epoch: 2 }];
        }),
    };
    await revokeAllUserSessions(tx as never, USER, { transactionClient: true });
    // Reads, polls and unsafe writes all cross the same authenticator boundary.
    for (let i = 0; i < 3; i += 1) {
      await expect(instanceB.authenticate('handle')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    }
  });

  it('revocation that lands during account validation is still observed (re-read after validation)', async () => {
    const { state, store } = sharedStore();
    const strategy = {
      validateProviderAccessToken: jest.fn(async () => {
        state.revoked = true;
        return { userId: USER, tenant_id: 't1' };
      }),
    };
    const authenticator = new BffSessionAuthenticator(
      store as never,
      strategy as never,
    );
    await expect(authenticator.authenticate('handle')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(store.load).toHaveBeenCalledTimes(2);
  });
});
