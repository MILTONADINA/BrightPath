import { UnauthorizedException } from '@nestjs/common';
import {
  consumeFreshReauthProof,
  freshPasswordAuthenticationAt,
  REAUTH_PROOF_MAX_AGE_SECONDS,
} from './auth-reauth-proof.helper';

describe('auth re-authentication proof helper', () => {
  const now = 1_786_729_200;
  const validUser = {
    sub: 'proof-helper-valid-user',
    sessionId: 'proof-helper-session',
    iat: now,
    amr: [{ method: 'password', timestamp: now }],
  };

  it('extracts the timestamp from a signed, recent password AMR entry', () => {
    expect(freshPasswordAuthenticationAt(validUser, now)).toEqual(
      new Date(now * 1000),
    );
  });

  it.each([
    ['missing AMR', { sub: 'proof-helper-missing-amr', iat: now }],
    [
      'string-only AMR without a timestamp',
      { sub: 'proof-helper-string-amr', iat: now, amr: ['password'] },
    ],
    [
      'non-object AMR entries',
      { sub: 'proof-helper-null-amr', iat: now, amr: [null, 'password'] },
    ],
    [
      'non-password AMR',
      {
        sub: 'proof-helper-oauth-amr',
        iat: now,
        amr: [{ method: 'oauth', timestamp: now }],
      },
    ],
    [
      'non-integer password timestamp',
      {
        sub: 'proof-helper-float-amr',
        iat: now,
        amr: [{ method: 'password', timestamp: now + 0.5 }],
      },
    ],
    [
      'missing token issued-at claim',
      {
        sub: 'proof-helper-missing-iat',
        amr: [{ method: 'password', timestamp: now }],
      },
    ],
    [
      'token issued before its claimed password event',
      {
        sub: 'proof-helper-impossible-order',
        iat: now - 1,
        amr: [{ method: 'password', timestamp: now }],
      },
    ],
  ])('rejects %s as absent proof', (_label, user) => {
    expect(() => freshPasswordAuthenticationAt(user, now)).toThrow(
      new UnauthorizedException(
        'Fresh password re-authentication proof required',
      ),
    );
  });

  it.each([
    ['expired proof', now - REAUTH_PROOF_MAX_AGE_SECONDS - 1, now],
    ['implausibly future-dated proof', now + 31, now + 31],
  ])('rejects %s', (_label, authenticatedAt, issuedAt) => {
    expect(() =>
      freshPasswordAuthenticationAt(
        {
          sub: 'proof-helper-stale-user',
          iat: issuedAt,
          amr: [{ method: 'password', timestamp: authenticatedAt }],
        },
        now,
      ),
    ).toThrow(new UnauthorizedException('Re-authentication proof is stale'));
  });

  it('consumes the proof with a tenant-scoped atomic update', async () => {
    const execute = jest.fn().mockResolvedValue(1);
    const prisma = {
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback({ $executeRaw: execute }),
      ),
    };

    await expect(
      consumeFreshReauthProof(
        prisma as never,
        {
          ...validUser,
          iat: Math.floor(Date.now() / 1000),
          amr: [
            { method: 'password', timestamp: Math.floor(Date.now() / 1000) },
          ],
        },
        'proof-helper-tenant',
      ),
    ).resolves.toBeUndefined();

    expect(execute).toHaveBeenCalledTimes(2);
    expect(execute.mock.calls[0].slice(1)).toContain('proof-helper-session');
  });

  it('rejects a consumed proof when the atomic update changes no row', async () => {
    const current = Math.floor(Date.now() / 1000);
    const execute = jest.fn().mockResolvedValue(0);
    const prisma = {
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback({ $executeRaw: execute }),
      ),
    };

    await expect(
      consumeFreshReauthProof(
        prisma as never,
        {
          sub: 'proof-helper-replay-user',
          sessionId: 'proof-helper-replay-session',
          iat: current,
          amr: [{ method: 'password', timestamp: current }],
        },
        'proof-helper-replay-tenant',
      ),
    ).rejects.toThrow('Re-authentication proof already used');
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('rejects otherwise-fresh proof without a Supabase session id', async () => {
    const current = Math.floor(Date.now() / 1000);
    const prisma = { $transaction: jest.fn() };
    await expect(
      consumeFreshReauthProof(
        prisma as never,
        {
          sub: 'no-session',
          iat: current,
          amr: [{ method: 'password', timestamp: current }],
        },
        'proof-helper-tenant',
      ),
    ).rejects.toThrow('Session-bound re-authentication required');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
