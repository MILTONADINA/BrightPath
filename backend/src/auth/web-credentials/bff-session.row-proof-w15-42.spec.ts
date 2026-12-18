import { Prisma } from '@prisma/client';
import { UnauthorizedException } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import {
  BffSessionCrypto,
  type BffCredentialBinding,
} from '../bff-session-crypto.helper';
import { BffSessionStore } from '../bff-session.store';
import { BffSessionAuthenticator } from '../bff-session-authenticator';
import { BffHttpPolicy } from '../bff-http-policy.helper';
import { issueSession } from '../bff-web-session.response';
import { BffSubjectReference } from '../bff-subject-reference.helper';
import { isPastSessionBoundary } from './bff-session-policy';
import { assertBearerSessionLiveBeforeScope } from './bearer-pre-scope-revocation.helper';
import { buildWebCredentialsInventory } from './web-credentials-inventory';
import {
  BffRevocationError,
  revokeAllBffSessionsInTransaction,
  revokeTenantBffSessionsInTransaction,
} from './bff-revocation.helper';
import {
  ALL_SESSIONS_REVOKED_TOKEN,
  isSessionRevoked,
  revokeAllUserSessions,
} from '../session-tracking.helper';

const USER = '11111111-1111-4111-8111-111111111111';
const TENANT = '44444444-4444-4444-8444-444444444444';
const SESSION_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ORIGIN = 'https://bright-path-ten.vercel.app';
const NOW_MS = 1_800_000_000_000;

describe('BP-BLUEPRINT-0112-001 FR-002 NOT_PROVEN (the portal still persists a provider session and calls provider Auth directly; see the inner title) browser credential custody', () => {
  it('BP-BLUEPRINT-0112-001 FR-002 NOT_PROVEN (the portal still persists a provider session and calls provider Auth directly; removing apps/portal/src/integrations/supabase/client.ts and the Google SSO signInWithOAuth is outside the backend mount)', () => {
    const keys = [
      { id: 'k1', handleKey: randomBytes(32), encryptionKey: randomBytes(32) },
    ];
    const crypto = new BffSessionCrypto('k1', keys);
    const policy = new BffHttpPolicy(ORIGIN, 43_200, crypto);
    const { handle } = crypto.createHandle();
    const headers: Record<string, string> = {};
    const res = {
      set: (value: Record<string, string>) => Object.assign(headers, value),
      setHeader: (name: string, value: string) => {
        headers[name] = value;
      },
    };
    const runtime = {
      idleMs: 3_600_000,
      policy,
      subjectReference: BffSubjectReference.fromEnv({
        BFF_SUBJECT_REFERENCE_KEY: randomBytes(32).toString('base64url'),
      }),
    };
    const status = issueSession(
      runtime as never,
      {
        handle,
        absoluteExpiresAt: new Date(NOW_MS + 7_200_000),
        principal: {
          userId: USER,
          tenant_id: TENANT,
          role: 'teacher',
          mustChangePassword: false,
        },
      } as never,
      res as never,
      NOW_MS,
    );

    // ADR-007 §7: the browser receives only the subject reference and a
    // CSRF value (the principal summary moved to the stage-two status read).
    expect(Object.keys(status).sort()).toEqual([
      'csrfToken',
      'subjectReference',
    ]);
    expect(JSON.stringify(status)).not.toContain(USER);
    expect(JSON.stringify(status)).not.toContain(TENANT);
    expect(JSON.stringify(status)).not.toMatch(
      /access_token|refresh_token|provider_token|eyJ[A-Za-z0-9_-]+\./,
    );
    // Its cookie is the opaque handle only: HttpOnly, host-scoped, no provider
    // credential anywhere in the response.
    expect(headers['Set-Cookie']).toContain(`__Host-bp_session=${handle}`);
    expect(headers['Set-Cookie']).toContain('HttpOnly');
    expect(headers['Set-Cookie']).toContain('SameSite=Lax');
    expect(headers['Set-Cookie']).not.toMatch(/access_token|eyJ/);
    expect(headers['Cache-Control']).toBe('private, no-store');

    // The inventory keeps the browser non-conformance explicit and refuses
    // activation until it is removed; it never reports the boundary as finished.
    const report = buildWebCredentialsInventory((path) =>
      [
        'backend/src/auth/bff-session.store.ts',
        'backend/src/auth/bff-session-crypto.helper.ts',
        'backend/src/auth/bff-provider-exchange.helper.ts',
        'backend/src/auth/bff-request-intake.guard.ts',
        'backend/src/auth/bff-intake.gate.ts',
        'backend/src/auth/bff-http-policy.helper.ts',
        'backend/src/auth/bff-session-lifecycle.helper.ts',
        'backend/src/auth/bff-session-authenticator.ts',
        'backend/src/auth/bff-config.helper.ts',
        'backend/src/auth/bff-web-session.controller.ts',
        'supabase/migrations/20260906020000_durable_bff_sessions.sql',
      ].includes(path),
    );
    expect(report.activationAllowed).toBe(false);
    expect(
      report.nonConformances
        .filter((row) =>
          [
            'browser.persisted-supabase-session',
            'browser.direct-provider-auth',
          ].includes(row.id),
        )
        .map((row) => row.status),
    ).toEqual(['OPEN_BLOCKER', 'OPEN_BLOCKER']);
  });
});

describe('durable browser-session revocation observed on two instances (supporting evidence for the feature-42 session-revocation row)', () => {
  it('a durable revoke-all on instance A denies instance B at its next boundary, a lost epoch acknowledgement refuses rather than succeeding, and a tenant revocation is terminal', async () => {
    // One durable store shared by two disposable instances; revocation on A is
    // observed by B at its next protected boundary.
    const keys = [
      { id: 'k1', handleKey: randomBytes(32), encryptionKey: randomBytes(32) },
    ];
    const crypto = new BffSessionCrypto('k1', keys);
    const binding: BffCredentialBinding = {
      sessionId: '10000000-0000-4000-8000-000000000001',
      userId: USER,
      scope: 'tenant',
      tenantId: TENANT,
      generation: 0,
    };
    const { handle, digest } = crypto.createHandle();
    const envelope = crypto.encrypt(
      { accessToken: 'provider-access', refreshToken: 'provider-refresh' },
      binding,
    );
    const state = { epoch: 1, row: { state: 'ACTIVE' as string } };
    const $queryRaw = jest.fn(async (query: Prisma.Sql) => {
      const sql = query.sql;
      if (sql.includes('to_regprocedure')) return [{ installed: true }];
      if (sql.includes('bff_read_session')) {
        if (
          query.values[0] !== digest ||
          state.row.state !== 'ACTIVE' ||
          state.epoch !== 1
        )
          return [];
        return [
          {
            id: binding.sessionId,
            user_id: binding.userId,
            scope: binding.scope,
            tenant_id: binding.tenantId,
            generation: binding.generation,
            handle_hash: digest,
            state: 'ACTIVE',
            credential_envelope: envelope,
            idle_expires_at: new Date(Date.now() + 60_000),
            absolute_expires_at: new Date(Date.now() + 120_000),
          },
        ];
      }
      if (sql.includes('bff_revoke_all')) {
        state.epoch += 1;
        state.row.state = 'REVOKED';
        return [{ epoch: state.epoch }];
      }
      throw new Error(`unexpected sql: ${sql}`);
    });
    const instanceB = new BffSessionAuthenticator(
      new BffSessionStore({ $queryRaw } as never, crypto),
      {
        validateProviderAccessToken: jest.fn(async () => ({
          userId: USER,
          tenant_id: TENANT,
        })),
      } as never,
    );
    await expect(instanceB.authenticate(handle)).resolves.toMatchObject({
      userId: USER,
    });

    const tx = { $queryRaw };
    await expect(
      revokeAllBffSessionsInTransaction(tx as never, USER),
    ).resolves.toBe('REVOKED');
    expect(state.epoch).toBe(2);
    await expect(instanceB.authenticate(handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    // A revocation that loses its epoch acknowledgement is an explicit error,
    // so the caller rolls back rather than reporting success.
    const lost = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ installed: true }])
        .mockResolvedValueOnce([{ epoch: 0 }]),
    };
    await expect(
      revokeAllBffSessionsInTransaction(lost as never, USER),
    ).rejects.toBeInstanceOf(BffRevocationError);

    // Tenant-scoped revocation is terminal and erases the credential envelope.
    const tenantTx = {
      $queryRaw: jest.fn().mockResolvedValueOnce([{ installed: true }]),
      $executeRaw: jest.fn().mockResolvedValue(2),
    };
    await expect(
      revokeTenantBffSessionsInTransaction(tenantTx as never, USER, TENANT),
    ).resolves.toBe('REVOKED');
    const terminalSql = (tenantTx.$executeRaw.mock.calls[0][0] as Prisma.Sql)
      .sql;
    expect(terminalSql).toContain("state = 'REVOKED'");
    expect(terminalSql).toContain('credential_envelope = NULL');
    expect(terminalSql).toContain("scope = 'tenant' AND tenant_id =");

    // The same revocation path is written for bearer/device sessions and is
    // read before any business scope on the replay/sync boundary.
    const deviceTx = {
      user_sessions: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw,
    };
    await revokeAllUserSessions(deviceTx as never, USER, {
      transactionClient: true,
    });
    expect(deviceTx.user_sessions.updateMany.mock.calls[0][0].where).toEqual({
      user_id: USER,
      session_token: { not: ALL_SESSIONS_REVOKED_TOKEN },
      is_active: true,
    });

    const revokedRows = [
      { session_token: SESSION_ID, is_active: false, ended_at: new Date() },
    ];
    const liveRows = [
      { session_token: SESSION_ID, is_active: true, ended_at: null },
    ];
    expect(
      await isSessionRevoked(
        {
          user_sessions: { findMany: jest.fn().mockResolvedValue(revokedRows) },
        } as never,
        USER,
        SESSION_ID,
      ),
    ).toBe(true);
    const revokedPrisma = {
      user_sessions: { findMany: jest.fn().mockResolvedValue(revokedRows) },
    };
    await expect(
      assertBearerSessionLiveBeforeScope(revokedPrisma as never, {
        sub: USER,
        session_id: SESSION_ID,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    const livePrisma = {
      user_sessions: { findMany: jest.fn().mockResolvedValue(liveRows) },
    };
    await expect(
      assertBearerSessionLiveBeforeScope(livePrisma as never, {
        sub: USER,
        session_id: SESSION_ID,
      }),
    ).resolves.toBeUndefined();

    // Expiry is exact at the configured skew, never the device clock.
    expect(isPastSessionBoundary(NOW_MS, NOW_MS - 1, 0)).toBe(false);
    expect(isPastSessionBoundary(NOW_MS, NOW_MS, 0)).toBe(true);
    expect(isPastSessionBoundary(NOW_MS, NOW_MS + 999, 1_000)).toBe(false);
    expect(isPastSessionBoundary(NOW_MS, NOW_MS + 1_000, 1_000)).toBe(true);

    // No protected route can be reached with a stale handle: the handle is a
    // keyed digest, so a stolen/forged value is not even a lookup key.
    const policy = new BffHttpPolicy(ORIGIN, 43_200, crypto);
    const forgedRequest = {
      headers: { cookie: '__Host-bp_session=forged-handle' },
      rawHeaders: ['cookie', '__Host-bp_session=forged-handle'],
      method: 'GET',
    };
    expect(() => policy.sessionHandle(forgedRequest as never)).toThrow(
      ForbiddenException,
    );
  });
});
