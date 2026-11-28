/**
 * Feature 42 FR-016 (BP-SESSION-REVOKE-001): a revocation cutoff compares the
 * provider session's AUTHENTICATION time, not the token's issue time. A
 * refresh mints a fresh `iat` but keeps the session's original `amr`
 * timestamps, so a session older than the cutoff that refreshes after it
 * (a native session the backend never recorded, for example) must still be
 * refused, while a session that authenticated after the cutoff works.
 */
import { UnauthorizedException } from '@nestjs/common';
import {
  ALL_SESSIONS_REVOKED_TOKEN,
  sessionAuthenticatedAtSeconds,
} from './session-tracking.helper';
import { assertBearerSessionLiveBeforeScope } from './web-credentials/bearer-pre-scope-revocation.helper';
import * as snapshotHelper from './request-authorization-snapshot.helper';
import { SupabaseStrategy } from './supabase.strategy';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';

const USER = '11111111-1111-4111-8111-111111111111';
const SESSION = '22222222-2222-4222-8222-222222222222';
const CUTOFF_S = 1_700_000_000;

/** A token refreshed AFTER the cutoff by a session that authenticated before it. */
const refreshedOlder = {
  sub: USER,
  role: 'authenticated',
  session_id: SESSION,
  iat: CUTOFF_S + 60,
  amr: [{ method: 'password', timestamp: CUTOFF_S - 600 }],
};
const newer = {
  ...refreshedOlder,
  amr: [{ method: 'password', timestamp: CUTOFF_S + 30 }],
};

const cutoffRow = {
  session_token: ALL_SESSIONS_REVOKED_TOKEN,
  is_active: false,
  ended_at: new Date(CUTOFF_S * 1000),
};

function prismaWith(rows: unknown[]) {
  return {
    $queryRaw: jest.fn().mockResolvedValue([]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(),
    profiles: {
      findUnique: jest.fn().mockResolvedValue({
        tenant_id: null,
        organization_id: null,
        status: 'active',
        updated_at: null,
        must_change_password: false,
      }),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue(null) },
    user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    organizations: { findFirst: jest.fn().mockResolvedValue(null) },
    tenant_security_settings: { findUnique: jest.fn().mockResolvedValue(null) },
    public_users: { findFirst: jest.fn().mockResolvedValue(null) },
    user_sessions: { findMany: jest.fn().mockResolvedValue(rows) },
  };
}

describe('FR-016 the session cutoff compares the authentication time', () => {
  it('FR-016 the authentication time is the minimum of iat and every amr timestamp', () => {
    expect(sessionAuthenticatedAtSeconds(refreshedOlder)).toBe(CUTOFF_S - 600);
    expect(
      sessionAuthenticatedAtSeconds({
        iat: 50,
        amr: [
          { method: 'totp', timestamp: 40 },
          { method: 'password', timestamp: 30 },
          { method: 'otp', timestamp: 'x' },
          null,
        ],
      }),
    ).toBe(30);
    expect(sessionAuthenticatedAtSeconds({ iat: 50 })).toBe(50);
    expect(
      sessionAuthenticatedAtSeconds({ amr: 'not-a-list' }),
    ).toBeUndefined();
  });

  it('FR-016 the pre-scope gate refuses a token an older session refreshed after the cutoff', async () => {
    const prisma = prismaWith([cutoffRow]) as never;
    await expect(
      assertBearerSessionLiveBeforeScope(prisma, refreshedOlder),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      assertBearerSessionLiveBeforeScope(prisma, newer),
    ).resolves.toBeUndefined();
  });

  it('FR-016 the request snapshot refuses the refreshed older session and keeps a newer one', async () => {
    const prisma = requestSnapshotReads({ sessions: [cutoffRow] });
    const older = await snapshotHelper.buildRequestAuthorizationSnapshot(
      prisma as never,
      {
        subjectId: USER,
        sessionId: SESSION,
        iat: refreshedOlder.iat,
        authenticatedAt: CUTOFF_S - 600,
      },
    );
    expect(older.sessionRevoked).toBe(true);
    const fresh = await snapshotHelper.buildRequestAuthorizationSnapshot(
      prisma as never,
      {
        subjectId: USER,
        sessionId: SESSION,
        iat: newer.iat,
        authenticatedAt: CUTOFF_S + 30,
      },
    );
    expect(fresh.sessionRevoked).toBe(false);
  });

  it('FR-016 a principal resolved from an authenticated user carries its authentication time', async () => {
    await expect(
      snapshotHelper.resolveSnapshotPrincipal({
        user: {
          sub: USER,
          sessionId: SESSION,
          iat: refreshedOlder.iat,
          amr: refreshedOlder.amr,
        },
        headers: {},
      }),
    ).resolves.toEqual({
      subjectId: USER,
      sessionId: SESSION,
      iat: refreshedOlder.iat,
      authenticatedAt: CUTOFF_S - 600,
    });
  });

  it('FR-016 the strategy builds its snapshot with the authentication time of the verified payload', async () => {
    process.env.SUPABASE_URL ??= 'https://test-project.supabase.co';
    process.env.SUPABASE_JWT_SECRET ??= 'test-secret';
    const build = jest
      .spyOn(snapshotHelper, 'buildRequestAuthorizationSnapshot')
      .mockRejectedValue(new Error('stop after the principal is built'));
    try {
      const strategy = new SupabaseStrategy(prismaWith([]) as never);
      await expect(strategy.validate(refreshedOlder)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(build).toHaveBeenCalledWith(expect.anything(), {
        subjectId: USER,
        sessionId: SESSION,
        iat: refreshedOlder.iat,
        authenticatedAt: CUTOFF_S - 600,
      });
    } finally {
      build.mockRestore();
    }
  });
});
