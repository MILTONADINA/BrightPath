import type { PrismaService } from '../prisma/prisma.service';
import {
  buildRequestAuthorizationSnapshot,
  carrySnapshot,
  carriedSnapshotOf,
  requestAuthorizationSnapshot,
  SnapshotUnavailableError,
} from './request-authorization-snapshot.helper';
import { decideMfaPolicy, mfaStillRequired } from './mfa-policy.guard';
import {
  principalSummary,
  type BffPrincipal,
} from './bff-web-session.response';
import { BffSubjectReference } from './bff-subject-reference.helper';

// FR-014 (INV-TENANCY-001, ADR-006, INV-AUTHZ-022) with FR-004: the ONE
// immutable per-request snapshot derives assurance only from the
// provider-owned elevation of the CURRENT provider session. user_mfa and the
// legacy device_info proof are never read; a revoked session, another session
// or a dropped elevation is aal1; the BFF login/status projection carries the
// same derived assurance and mfaRequired. Written for the integrator; not run.

const SUBJECT = '30000000-0000-4000-8000-0000000000e4';
const TENANT = '10000000-0000-4000-8000-0000000000e4';
const SESSION = 'provider-session-1';

interface Opts {
  requireMfa?: boolean;
  elevated?: boolean;
  revoked?: boolean;
  elevationError?: unknown;
}

function rawQuery(x: unknown): { sql: string; values: unknown[] } {
  if (
    typeof x !== 'object' ||
    x === null ||
    !('sql' in x) ||
    typeof x.sql !== 'string' ||
    !('values' in x) ||
    !Array.isArray(x.values)
  ) {
    throw new Error('the raw read was not a tagged query');
  }
  return { sql: x.sql, values: x.values };
}

function prismaDouble(opts: Opts = {}) {
  const raw = jest.fn(async (..._args: unknown[]) => {
    if (opts.elevationError) throw opts.elevationError;
    return opts.elevated
      ? [
          {
            factor_id: 'factor-1',
            elevated_at: new Date('2026-11-12T08:00:00Z'),
            principal_epoch: 3,
          },
        ]
      : [];
  });
  const db = {
    profiles: {
      findUnique: async () => ({
        tenant_id: TENANT,
        organization_id: null,
        status: 'active',
        updated_at: new Date(0),
        must_change_password: false,
      }),
    },
    tenants: {
      findUnique: async () => ({
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      }),
      findFirst: async () => ({
        status: 'active',
        subscription_status: 'active',
      }),
    },
    user_roles: { findMany: async () => [] },
    organizations: { findFirst: async () => null },
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_security_settings: {
      findUnique: async () => ({ require_mfa: opts.requireMfa === true }),
    },
    user_sessions: {
      findMany: async () =>
        opts.revoked
          ? [{ session_token: SESSION, is_active: false, ended_at: new Date() }]
          : [],
      findFirst: async () => {
        throw new Error('the legacy device_info proof must never be read');
      },
    },
    public_users: {
      findFirst: async () => ({
        status: 'active',
        deleted_at: null,
        tenant_id: TENANT,
      }),
    },
    get user_mfa(): never {
      throw new Error('user_mfa must never be read');
    },
    $queryRaw: raw,
  };
  return { db: db as unknown as PrismaService, raw };
}

const principal = (sessionId: string | null = SESSION) => ({
  subjectId: SUBJECT,
  sessionId,
});

describe('FR-014 assurance comes from the provider-owned elevation only', () => {
  it('is aal2 for the elevated session and records the elevating factor', async () => {
    const { db } = prismaDouble({ elevated: true });
    const s = await buildRequestAuthorizationSnapshot(db, principal());
    expect(s.assurance).toBe('aal2');
    expect(s.mfa).toMatchObject({
      sessionProven: true,
      factor: { id: 'factor-1', version: 3 },
    });
  });

  it('is aal1 when this session holds no live elevation (other session, dropped or revoked-all)', async () => {
    const { db } = prismaDouble({ elevated: false });
    const s = await buildRequestAuthorizationSnapshot(db, principal());
    expect(s.assurance).toBe('aal1');
    expect(s.mfa).toMatchObject({ sessionProven: false, factor: null });
  });

  it('is aal1 for a revoked session even if an elevation row exists', async () => {
    const { db } = prismaDouble({ elevated: true, revoked: true });
    const s = await buildRequestAuthorizationSnapshot(db, principal());
    expect(s.sessionRevoked).toBe(true);
    expect(s.assurance).toBe('aal1');
  });

  it('does not query elevation at all without a provider session id', async () => {
    const { db, raw } = prismaDouble({ elevated: true });
    const s = await buildRequestAuthorizationSnapshot(db, principal(null));
    // Only the provider factor-existence read (SEC-005 / F5) may run; the
    // elevation table is never queried without a provider session id.
    for (const call of raw.mock.calls) {
      expect(rawQuery(call[0]).sql).not.toMatch(/auth_mfa_elevations/);
    }
    expect(s.assurance).toBe('aal1');
  });

  it('binds the read to exactly this subject and this provider session', async () => {
    const { db, raw } = prismaDouble({ elevated: true });
    await buildRequestAuthorizationSnapshot(db, principal());
    const sql = rawQuery(raw.mock.calls[0]?.[0]);
    expect(sql.values).toEqual([SUBJECT, SESSION]);
    expect(sql.sql).toMatch(/revoked_at IS NULL/);
    expect(sql.sql).toMatch(/p\.epoch = e\.principal_epoch/);
  });

  it('an unapplied elevation migration degrades to aal1, never aal2', async () => {
    const { db } = prismaDouble({
      elevationError: Object.assign(new Error('relation does not exist'), {
        code: '42P01',
      }),
    });
    const s = await buildRequestAuthorizationSnapshot(db, principal());
    expect(s.assurance).toBe('aal1');
  });

  it('any other elevation read failure fails the snapshot closed', async () => {
    const { db } = prismaDouble({
      elevationError: new Error('connection reset'),
    });
    await expect(
      buildRequestAuthorizationSnapshot(db, principal()),
    ).rejects.toBeInstanceOf(SnapshotUnavailableError);
  });

  it('is immutable and taken once per request', async () => {
    const { db, raw } = prismaDouble({ elevated: true });
    const req = { user: { sub: SUBJECT, sessionId: SESSION } };
    const first = await requestAuthorizationSnapshot(db, req, principal());
    const second = await requestAuthorizationSnapshot(db, req, principal());
    expect(second).toBe(first);
    expect(raw).toHaveBeenCalledTimes(1);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.mfa)).toBe(true);
    expect(() => {
      (first as unknown as { assurance: string }).assurance = 'aal1';
    }).toThrow();
  });
});

describe('FR-014 MFA policy verdict over the provider assurance', () => {
  it('require_mfa denies an unelevated session and allows the elevated one', async () => {
    const plain = await buildRequestAuthorizationSnapshot(
      prismaDouble({ requireMfa: true }).db,
      principal(),
    );
    const elevated = await buildRequestAuthorizationSnapshot(
      prismaDouble({ requireMfa: true, elevated: true }).db,
      principal(),
    );
    expect(decideMfaPolicy(plain, undefined, undefined)).toBe('deny');
    expect(mfaStillRequired(plain)).toBe(true);
    expect(decideMfaPolicy(elevated, undefined, undefined)).toBe('allow');
    expect(mfaStillRequired(elevated)).toBe(false);
  });

  it('first-enrollment proof mode no longer bypasses without a provider elevation', async () => {
    const plain = await buildRequestAuthorizationSnapshot(
      prismaDouble().db,
      principal(),
    );
    expect(decideMfaPolicy(plain, 'first-enrollment', undefined)).toBe('deny');
    expect(decideMfaPolicy(plain, 'required', undefined)).toBe('deny');
  });
});

// ADR-007 §7 (TRUST-R4): sign-in and refresh no longer carry this projection;
// only the stage-two status read does, with the subject reference.
describe('FR-014 BFF status projection carries the derived assurance', () => {
  const subjects = BffSubjectReference.fromEnv({
    BFF_SUBJECT_REFERENCE_KEY: Buffer.alloc(32, 9).toString('base64url'),
  });
  const bffPrincipal = () =>
    ({
      userId: SUBJECT,
      tenant_id: TENANT,
      role: 'school_admin',
      mustChangePassword: false,
    }) as unknown as BffPrincipal;

  it('status in a require_mfa tenant answers aal1 + mfaRequired', async () => {
    const p = bffPrincipal();
    carrySnapshot(
      p,
      await buildRequestAuthorizationSnapshot(
        prismaDouble({ requireMfa: true }).db,
        principal(),
      ),
    );
    expect(carriedSnapshotOf(p)).toBeDefined();
    expect(principalSummary(p, subjects)).toMatchObject({
      assurance: 'aal1',
      mfaRequired: true,
    });
  });

  it('status after a provider-verified challenge answers aal2 and no further step', async () => {
    const p = bffPrincipal();
    carrySnapshot(
      p,
      await buildRequestAuthorizationSnapshot(
        prismaDouble({ requireMfa: true, elevated: true }).db,
        principal(),
      ),
    );
    expect(principalSummary(p, subjects)).toMatchObject({
      assurance: 'aal2',
      mfaRequired: false,
    });
  });

  it('without a carried snapshot it claims nothing (aal1, no client prompt)', () => {
    expect(principalSummary(bffPrincipal(), subjects)).toMatchObject({
      assurance: 'aal1',
      mfaRequired: false,
    });
  });

  it('never serializes a token, session id or factor id', async () => {
    const p = bffPrincipal();
    carrySnapshot(
      p,
      await buildRequestAuthorizationSnapshot(
        prismaDouble({ elevated: true }).db,
        principal(),
      ),
    );
    const body = JSON.stringify(principalSummary(p, subjects));
    expect(body).not.toContain(SESSION);
    expect(body).not.toContain('factor-1');
    expect(Object.keys(principalSummary(p, subjects)).sort()).toEqual([
      'assurance',
      'mfaRequired',
      'mustChangePassword',
      'role',
      'subjectReference',
      'tenantId',
      'userId',
    ]);
  });
});
