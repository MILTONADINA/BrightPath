import {
  ExecutionContext,
  ForbiddenException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { MfaPolicyGuard } from './mfa-policy.guard';
import { RecentReauthGuard } from './recent-reauth.guard';
import { SupabaseStrategy } from './supabase.strategy';
import { recordReauth } from './auth-identity.helpers';
import { findRecentSessionReauthProof } from './session-reauth-proof.helper';
import {
  isMissingColumnError,
  isMissingRelationError,
} from './applied-schema-fallback.helper';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';

/**
 * INV-CONTRACT-008 — shipped code may depend only on the APPLIED schema.
 *
 * These cases run against a Prisma double that behaves like the LIVE database:
 * `session_reauth_proofs` does not exist (42P01 / P2021), `user_mfa.version`
 * does not exist (42703 / P2022) and `profiles.school_id` does not exist, so an
 * unprojected `profiles.update` fails on its RETURNING clause. Each assertion
 * is about the user-visible outcome, not about which SQL was chosen.
 *
 * PENDING-MIGRATION-COVERAGE: session_reauth_proofs @ 20260817012200_session_bound_reauth_proofs.sql
 */

/** What Prisma raises for `relation "x" does not exist`. */
class MissingRelation extends Error {
  code = 'P2021';
  constructor(relation: string) {
    super(
      `The table \`public.${relation}\` does not exist in the current database.`,
    );
  }
}

/** What Prisma raises for `column "x" does not exist`. */
class MissingColumn extends Error {
  code = 'P2022';
  constructor(column: string) {
    super(`The column \`${column}\` does not exist in the current database.`);
  }
}

describe('applied-schema error predicates', () => {
  it('recognises a missing relation from the Prisma code, the SQLSTATE and the text', () => {
    expect(
      isMissingRelationError(new MissingRelation('session_reauth_proofs')),
    ).toBe(true);
    expect(
      isMissingRelationError({ code: 'P2010', meta: { code: '42P01' } }),
    ).toBe(true);
    expect(
      isMissingRelationError(
        new Error('relation "public.session_reauth_proofs" does not exist'),
      ),
    ).toBe(true);
  });

  it('does NOT swallow an unrelated failure', () => {
    expect(isMissingRelationError(new Error('connection refused'))).toBe(false);
    expect(isMissingColumnError(new Error('permission denied for table'))).toBe(
      false,
    );
    expect(isMissingRelationError(new MissingColumn('version'))).toBe(false);
    expect(isMissingColumnError(new MissingRelation('user_mfa'))).toBe(false);
  });
});

describe('session-bound re-auth proof survives the unapplied migration [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', () => {
  const TENANT = 'tenant-1';
  const USER = 'user-1';
  const SESSION = 'session-token-1';

  /** device_info of the one live user_sessions row, as the DB would hold it. */
  let deviceInfo: Record<string, unknown> | null;

  const executeRaw = (sql: string, values: unknown[]): number => {
    if (sql.includes('session_reauth_proofs')) {
      throw new MissingRelation('session_reauth_proofs');
    }
    if (sql.includes('user_sessions')) {
      const at = values.find((value) => value instanceof Date) as Date;
      const previous = deviceInfo?.reauth_authenticated_at;
      const previousMs =
        typeof previous === 'string' ? Date.parse(previous) : -Infinity;
      if (!(previousMs < at.getTime())) return 0;
      deviceInfo = {
        ...(deviceInfo ?? {}),
        reauth_authenticated_at: at.toISOString(),
        reauth_method: 'password',
      };
      return 1;
    }
    return 1; // user_identity display stamp
  };

  const prisma = {
    $transaction: jest.fn(),
    session_reauth_proofs: { findFirst: jest.fn() },
    user_sessions: { findFirst: jest.fn() },
  } as unknown as PrismaService & {
    $transaction: jest.Mock;
    session_reauth_proofs: { findFirst: jest.Mock };
    user_sessions: { findFirst: jest.Mock };
  };

  beforeEach(() => {
    deviceInfo = { mfa_verified_at: '2026-01-01T00:00:00.000Z' };
    prisma.$transaction.mockImplementation(
      (callback: (tx: unknown) => unknown) =>
        Promise.resolve(
          callback({
            $executeRaw: (
              strings: TemplateStringsArray,
              ...values: unknown[]
            ) =>
              Promise.resolve(
                executeRaw(Array.from(strings).join(' '), values),
              ),
          }),
        ),
    );
    prisma.session_reauth_proofs.findFirst.mockRejectedValue(
      new MissingRelation('session_reauth_proofs'),
    );
    prisma.user_sessions.findFirst.mockImplementation(() =>
      Promise.resolve(deviceInfo ? { device_info: deviceInfo } : null),
    );
  });

  it('records the proof against the live session instead of dying on 42P01', async () => {
    const authenticatedAt = new Date();

    await expect(
      recordReauth(prisma, TENANT, USER, SESSION, authenticatedAt),
    ).resolves.toBe(1);
    expect(deviceInfo?.reauth_authenticated_at).toBe(
      authenticatedAt.toISOString(),
    );
    // The MFA proof living in the same document is preserved, not clobbered.
    expect(deviceInfo?.mfa_verified_at).toBe('2026-01-01T00:00:00.000Z');
  });

  it('keeps the proof single-use: replaying the same password event claims nothing', async () => {
    const authenticatedAt = new Date();

    await expect(
      recordReauth(prisma, TENANT, USER, SESSION, authenticatedAt),
    ).resolves.toBe(1);
    await expect(
      recordReauth(prisma, TENANT, USER, SESSION, authenticatedAt),
    ).resolves.toBe(0);
  });

  it('propagates a genuine database failure instead of silently falling back', async () => {
    prisma.$transaction.mockRejectedValueOnce(new Error('connection refused'));

    await expect(
      recordReauth(prisma, TENANT, USER, SESSION, new Date()),
    ).rejects.toThrow('connection refused');
  });

  it('reads the recorded proof back through the applied store', async () => {
    const authenticatedAt = new Date();
    await recordReauth(prisma, TENANT, USER, SESSION, authenticatedAt);

    await expect(
      findRecentSessionReauthProof(prisma, {
        tenantId: TENANT,
        userId: USER,
        sessionId: SESSION,
      }),
    ).resolves.toEqual({
      authenticated_at: authenticatedAt,
      method: 'password',
    });
  });

  it('still expires a proof older than the freshness window', async () => {
    const authenticatedAt = new Date();
    await recordReauth(prisma, TENANT, USER, SESSION, authenticatedAt);

    await expect(
      findRecentSessionReauthProof(
        prisma,
        { tenantId: TENANT, userId: USER, sessionId: SESSION },
        authenticatedAt.getTime() + 16 * 60 * 1000,
      ),
    ).resolves.toBeNull();
  });

  it('RecentReauthGuard admits a fresh proof and refuses the rest with the typed 403 step-up, never 500', async () => {
    const guard = new RecentReauthGuard(prisma);
    const context = {
      // Nest always names the controller and handler; the guard routes on both.
      getClass: () => ({ name: 'ReauthProbeController' }),
      getHandler: () => ({ name: 'probe' }),
      switchToHttp: () => ({
        getRequest: () => ({
          user: { sub: USER, tenant_id: TENANT, sessionId: SESSION },
        }),
      }),
    } as unknown as ExecutionContext;

    // No proof yet — the typed 403 step-up (feature 82 FR-007), not the P2021
    // that used to escape the guard.
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      status: 403,
      response: { code: 'AUTH.REAUTH.REQUIRED' },
    });

    await recordReauth(prisma, TENANT, USER, SESSION, new Date());
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
});

describe('MfaPolicyGuard authorises without user_mfa.version', () => {
  // FR-004 / US-05.4: the guard no longer reads user_mfa at all (no parallel
  // BrightPath factor store); the proof is the provider elevation of the
  // current session in auth_mfa_elevations. The applied-schema concern this
  // block pins is the same: a not-yet-applied elevation migration answers
  // "no elevation" (403 MFA_REQUIRED), never a 503 policy outage.
  let guard: MfaPolicyGuard;
  let prisma: ReturnType<typeof requestSnapshotReads> & {
    user_mfa: { findFirst: jest.Mock };
  };

  const context = {
    switchToHttp: () => ({
      getRequest: () => ({
        user: { sub: 'user-1', tenant_id: 'tenant-1', sessionId: 'session-1' },
        headers: {},
      }),
    }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;

  const ELEVATED_AT = new Date('2026-02-01T00:00:01.000Z');

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    prisma = {
      ...requestSnapshotReads({ requireMfa: true }),
      // The live user_mfa has no `version` column: any select naming it is 42703.
      user_mfa: {
        findFirst: jest.fn((args: { select?: Record<string, unknown> }) =>
          args.select?.version
            ? Promise.reject(new MissingColumn('version'))
            : Promise.resolve(null),
        ),
      },
    };
    // The elevation table is not applied yet on this database.
    prisma.$queryRaw.mockRejectedValue(
      new MissingRelation('auth_mfa_elevations'),
    );
    guard = new MfaPolicyGuard(
      {
        getAllAndOverride: jest.fn().mockReturnValue(false),
      } as unknown as Reflector,
      prisma as unknown as PrismaService,
    );
  });

  afterEach(() => {
    expect(prisma.user_mfa.findFirst).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  it('denies an unproven session with 403 MFA_REQUIRED, not 503 MFA_POLICY_UNAVAILABLE', async () => {
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      response: { code: 'MFA_REQUIRED' },
    });
  });

  it('admits a session whose recorded proof matches the factor', async () => {
    prisma.$queryRaw.mockResolvedValue([
      { factor_id: 'factor-1', elevated_at: ELEVATED_AT, principal_epoch: 1 },
    ]);

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('still fails CLOSED with 503 on a genuine settings-lookup outage', async () => {
    prisma.tenant_security_settings.findUnique.mockRejectedValue(
      new Error('connection refused'),
    );

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});

describe('SupabaseStrategy auto-unlock survives the dropped profiles.school_id', () => {
  let strategy: SupabaseStrategy;
  const updated: Array<Record<string, unknown>> = [];

  const prisma = {
    profiles: {
      findUnique: jest.fn(),
      // updateMany does not emit an all-column RETURNING projection, so it is
      // compatible with the applied table while also providing CAS semantics.
      updateMany: jest.fn((args: Record<string, unknown>) => {
        updated.push(args as Record<string, unknown>);
        return Promise.resolve({ count: 1 });
      }),
    },
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ status: 'active', is_active: true }),
    },
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_security_settings: { findUnique: jest.fn().mockResolvedValue(null) },
    // SEC-005 / F5: the provider factor-existence read; no verified factor.
    $queryRaw: jest.fn().mockResolvedValue([{ has_verified_factor: false }]),
    user_sessions: {
      findMany: jest.fn().mockResolvedValue([]),
      upsert: jest.fn().mockResolvedValue({}),
    },
    // FR-014: the request snapshot also reads live role rows, leaf school and
    // the public user.
    user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    organizations: { findFirst: jest.fn().mockResolvedValue(null) },
    public_users: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ status: 'active', deleted_at: null }),
    },
  };

  beforeEach(async () => {
    updated.length = 0;
    process.env.SUPABASE_JWT_SECRET = 'test-secret';
    process.env.SUPABASE_URL = 'https://test-project.supabase.co';
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      status: 'locked',
      // Locked long enough ago that the auto-unlock window has elapsed.
      updated_at: new Date(Date.now() - 24 * 60 * 60 * 1000),
      must_change_password: false,
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupabaseStrategy,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    strategy = module.get(SupabaseStrategy);
  });

  it('unlocks the account instead of failing closed forever', async () => {
    await expect(
      strategy.validate({
        sub: 'user-1',
        email: 'locked@example.com',
        role: 'authenticated',
      }),
    ).resolves.toMatchObject({ sub: 'user-1', tenant_id: 'tenant-1' });

    expect(updated).toHaveLength(1);
    expect(updated[0]).toMatchObject({ data: { status: 'active' } });
  });
});

// ------------------------------------------------- BPA-SESSION-CUSTODY D3
import { readFileSync as read34, readdirSync as list34 } from 'node:fs';
import { join as join34 } from 'node:path';
import { scanSourcesForRetiredFields as scan34 } from '../common/session-custody/legacy-credential-scan.helper';
import { buildLegacyInventoryReceipt as inventory34 } from '../common/session-custody/legacy-credential.helper';

describe('BPA-SESSION-CUSTODY D3 retired credential columns on the schema-fallback paths', () => {
  it('BPA-SESSION-CUSTODY D3 BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001: redacted inventory, rehearsed removal and restore, no secret in receipts', () => {
    const files = list34(__dirname)
      .filter((f) => f.endsWith('.ts'))
      .map((f) => ({
        path: `backend/src/auth/${f}`,
        content: read34(join34(__dirname, f), 'utf8'),
      }));
    files.push({
      path: 'backend/src/common/applied-schema-selects.ts',
      content: read34(
        join34(__dirname, '..', 'common', 'applied-schema-selects.ts'),
        'utf8',
      ),
    });
    expect(scan34(files)).toEqual([]);
    const canary = 'd3-canary-JBSWY3DPEHPK3PXP';
    const { receipt } = inventory34({
      runId: '00000000-0000-4000-8000-0000000000d3',
      now: new Date('2026-11-10T00:00:00Z'),
      tableRlsEnabled: true,
      canaries: [canary],
      facts: [
        {
          column: 'password_hash',
          present: false,
          nonNullCount: null,
          privileges: [],
        },
        {
          column: 'two_factor_secret',
          present: false,
          nonNullCount: null,
          privileges: [],
        },
      ],
    });
    expect(receipt.threat.assessment).toBe('ABSENT');
    expect(JSON.stringify(receipt)).not.toContain(canary);
  });
});
