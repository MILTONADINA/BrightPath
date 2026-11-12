import {
  ExecutionContext,
  ForbiddenException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MfaPolicyGuard } from './mfa-policy.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ALLOW_WITHOUT_MFA_KEY } from './allow-without-mfa.decorator';
import { IS_PUBLIC_KEY } from './public.decorator';
import { MFA_PROOF_MODE_KEY } from './mfa-proof.decorator';
import * as jwt from 'jsonwebtoken';
import { deriveAppliedMfaFactorVersion } from './user-mfa-version-fallback.helper';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { DomainException } from '../common/errors/domain.exception';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { ReleaseOperationGuard } from '../subscriptions/release/release-operation.guard';
import { SaasCancellationController } from '../subscriptions/lifecycle/saas-cancellation.controller';
import { SAAS_LIFECYCLE_GUARD_INVENTORY } from '../subscriptions/lifecycle/saas-lifecycle-guard-inventory';

/**
 * tenant_security_settings.require_mfa was persisted by POST /security/settings
 * and echoed back by GET, so a school's compliance screen showed "MFA required"
 * as an active control — while nothing in the backend read the column. Every
 * account in that tenant kept full API access with a password alone, from the
 * portal, the Flutter app and any direct Bearer caller.
 */
describe('MfaPolicyGuard', () => {
  let guard: MfaPolicyGuard;
  let reflector: { getAllAndOverride: jest.Mock };
  let prisma: {
    profiles: { findUnique: jest.Mock };
    tenant_security_settings: { findUnique: jest.Mock };
    user_mfa: { findFirst: jest.Mock };
    user_sessions: { findFirst: jest.Mock };
  };

  const ctx = (req: Record<string, unknown>): ExecutionContext =>
    ({
      switchToHttp: () => ({ getRequest: () => req }),
      getHandler: () => undefined,
      getClass: () => undefined,
    }) as unknown as ExecutionContext;

  /** An authenticated caller whose principal an upstream guard already set. */
  const authedReq = (over: Record<string, unknown> = {}) => ({
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    headers: {},
    ...over,
  });

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
    prisma = {
      profiles: { findUnique: jest.fn() },
      tenant_security_settings: {
        findUnique: jest.fn().mockResolvedValue({ require_mfa: true }),
      },
      user_mfa: { findFirst: jest.fn().mockResolvedValue(null) },
      user_sessions: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    guard = new MfaPolicyGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
    );
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('BLOCKS a caller in a require_mfa tenant with no enrolled factor', async () => {
    await expect(guard.canActivate(ctx(authedReq()))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('surfaces a machine-readable MFA_REQUIRED code the clients can branch on', async () => {
    await expect(guard.canActivate(ctx(authedReq()))).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'MFA_REQUIRED' }),
    });
  });

  it('allows a caller with a current proof for this exact session', async () => {
    const updatedAt = new Date('2026-01-01T00:00:00.000Z');
    const version = deriveAppliedMfaFactorVersion('f1', 'cipher-f1', updatedAt);
    prisma.user_mfa.findFirst.mockResolvedValue({
      id: 'f1',
      secret_encrypted: 'cipher-f1',
      verified_at: new Date('2026-01-01T00:00:00.000Z'),
      updated_at: updatedAt,
    });
    prisma.user_sessions.findFirst.mockResolvedValue({
      device_info: {
        mfa_verified_at: '2026-01-02T00:00:00.000Z',
        mfa_factor_id: 'f1',
        mfa_factor_version: version,
      },
    });
    await expect(
      guard.canActivate(
        ctx(
          authedReq({
            user: {
              sub: 'user-1',
              tenant_id: 'tenant-1',
              sessionId: 'verified-session',
            },
          }),
        ),
      ),
    ).resolves.toBe(true);
    expect(prisma.user_sessions.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'user-1',
        tenant_id: 'tenant-1',
        session_token: 'verified-session',
        is_active: true,
        ended_at: null,
      },
      select: { device_info: true },
    });
  });

  it('blocks a password-only bearer despite historical MFA enrollment', async () => {
    const oldSecret = process.env.SUPABASE_JWT_SECRET;
    const oldUrl = process.env.SUPABASE_URL;
    process.env.SUPABASE_JWT_SECRET = 'mfa-policy-test-secret';
    process.env.SUPABASE_URL = 'https://brightpath-test.supabase.co';
    const token = jwt.sign(
      {
        sub: 'user-1',
        role: 'authenticated',
        aud: 'authenticated',
        iss: 'https://brightpath-test.supabase.co/auth/v1',
        session_id: 'password-only-session',
      },
      process.env.SUPABASE_JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' },
    );
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.user_mfa.findFirst.mockResolvedValue({
      id: 'historical-factor',
      verified_at: new Date('2026-01-01T00:00:00.000Z'),
    });
    prisma.user_sessions.findFirst.mockResolvedValue(null);

    try {
      await expect(
        guard.canActivate(
          ctx({ headers: { authorization: `Bearer ${token}` } }),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    } finally {
      if (oldSecret === undefined) delete process.env.SUPABASE_JWT_SECRET;
      else process.env.SUPABASE_JWT_SECRET = oldSecret;
      if (oldUrl === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = oldUrl;
    }
  });

  // Enabling without completing the challenge is not compliance: the secret has
  // never been proven to reach the user's device.
  it('requires verified_at, not merely is_enabled', async () => {
    await guard.canActivate(ctx(authedReq())).catch(() => undefined);

    expect(prisma.user_mfa.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          user_id: 'user-1',
          is_enabled: true,
          verified_at: { not: null },
        }),
      }),
    );
  });

  it('allows every caller when the tenant does not require MFA', async () => {
    prisma.tenant_security_settings.findUnique.mockResolvedValue({
      require_mfa: false,
    });
    await expect(guard.canActivate(ctx(authedReq()))).resolves.toBe(true);
    expect(prisma.user_mfa.findFirst).not.toHaveBeenCalled();
  });

  it('allows when the tenant has no security-settings row at all', async () => {
    prisma.tenant_security_settings.findUnique.mockResolvedValue(null);
    await expect(guard.canActivate(ctx(authedReq()))).resolves.toBe(true);
  });

  // The allowlist is the ONLY reason a blocked user is not locked out of
  // becoming compliant — without it, require_mfa would 403 the very endpoints
  // needed to enrol a factor.
  it('exempts @AllowWithoutMfa routes so a blocked user can still enrol', async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === ALLOW_WITHOUT_MFA_KEY ? true : false,
    );
    await expect(guard.canActivate(ctx(authedReq()))).resolves.toBe(true);
    expect(prisma.tenant_security_settings.findUnique).not.toHaveBeenCalled();
  });

  it('allows a first enrollment without prior session proof', async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === MFA_PROOF_MODE_KEY ? 'first-enrollment' : false,
    );
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.user_mfa.findFirst.mockResolvedValue(null);

    await expect(
      guard.canActivate(
        ctx({
          ...authedReq(),
          user: {
            sub: 'user-1',
            tenant_id: 'tenant-1',
            sessionId: 'password-only-session',
          },
        }),
      ),
    ).resolves.toBe(true);
    expect(prisma.tenant_security_settings.findUnique).not.toHaveBeenCalled();
  });

  it('blocks factor rotation without session proof even when MFA is optional', async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === MFA_PROOF_MODE_KEY ? 'first-enrollment' : false,
    );
    prisma.tenant_security_settings.findUnique.mockResolvedValue({
      require_mfa: false,
    });
    prisma.user_mfa.findFirst.mockResolvedValue({
      id: 'factor-1',
      verified_at: new Date('2026-01-01T00:00:00.000Z'),
    });

    await expect(
      guard.canActivate(
        ctx({
          ...authedReq(),
          user: {
            sub: 'user-1',
            tenant_id: 'tenant-1',
            sessionId: 'password-only-session',
          },
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.tenant_security_settings.findUnique).not.toHaveBeenCalled();
  });

  it('accepts required mutations after proof in the exact current session', async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === MFA_PROOF_MODE_KEY ? 'required' : false,
    );
    prisma.tenant_security_settings.findUnique.mockResolvedValue({
      require_mfa: false,
    });
    const updatedAt = new Date('2026-01-01T00:00:00.000Z');
    const version = deriveAppliedMfaFactorVersion(
      'factor-1',
      'cipher-factor-1',
      updatedAt,
    );
    prisma.user_mfa.findFirst.mockResolvedValue({
      id: 'factor-1',
      secret_encrypted: 'cipher-factor-1',
      verified_at: new Date('2026-01-01T00:00:00.000Z'),
      updated_at: updatedAt,
    });
    prisma.user_sessions.findFirst.mockResolvedValue({
      device_info: {
        mfa_verified_at: '2026-01-02T00:00:00.000Z',
        mfa_factor_id: 'factor-1',
        mfa_factor_version: version,
      },
    });

    await expect(
      guard.canActivate(
        ctx({
          ...authedReq(),
          user: {
            sub: 'user-1',
            tenant_id: 'tenant-1',
            sessionId: 'verified-session',
          },
        }),
      ),
    ).resolves.toBe(true);
    expect(prisma.tenant_security_settings.findUnique).not.toHaveBeenCalled();
  });

  it('rejects a session proof bound to the factor version before rotation', async () => {
    prisma.user_mfa.findFirst.mockResolvedValue({
      id: 'factor-rotated',
      version: 8,
      verified_at: new Date('2026-01-03T00:00:00.000Z'),
    });
    prisma.user_sessions.findFirst.mockResolvedValue({
      device_info: {
        mfa_verified_at: '2026-01-04T00:00:00.000Z',
        mfa_factor_id: 'factor-rotated',
        mfa_factor_version: 7,
      },
    });

    await expect(
      guard.canActivate(
        ctx(
          authedReq({
            user: {
              sub: 'user-1',
              tenant_id: 'tenant-1',
              sessionId: 'stale-factor-session',
            },
          }),
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('checks the target factor before allowing a cross-user re-enrollment', async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === MFA_PROOF_MODE_KEY ? 'first-enrollment' : false,
    );
    prisma.user_mfa.findFirst
      .mockResolvedValueOnce({
        id: 'target-factor',
        verified_at: new Date('2026-01-01T00:00:00.000Z'),
      })
      .mockResolvedValueOnce(null);

    await expect(
      guard.canActivate(
        ctx({
          ...authedReq(),
          params: { userId: 'target-user' },
          user: {
            sub: 'admin-1',
            tenant_id: 'tenant-1',
            sessionId: 'password-only-session',
          },
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_mfa.findFirst).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({ user_id: 'target-user' }),
      }),
    );
    expect(prisma.user_mfa.findFirst).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({ user_id: 'admin-1' }),
      }),
    );
  });

  it('requires actor proof for cross-user first enrollment', async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === MFA_PROOF_MODE_KEY ? 'first-enrollment' : false,
    );
    prisma.user_mfa.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'admin-factor',
        verified_at: new Date('2026-01-01T00:00:00.000Z'),
      });

    await expect(
      guard.canActivate(
        ctx({
          ...authedReq(),
          params: { userId: 'target-user' },
          user: {
            sub: 'admin-1',
            tenant_id: 'tenant-1',
            sessionId: 'password-only-session',
          },
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_mfa.findFirst).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({ user_id: 'admin-1' }),
      }),
    );
  });

  it('exempts @Public routes', async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === IS_PUBLIC_KEY ? true : false,
    );
    await expect(guard.canActivate(ctx(authedReq()))).resolves.toBe(true);
  });

  // Answering 403 MFA_REQUIRED to an unauthenticated caller would disclose that
  // the tenant enforces MFA. Fall through to SupabaseGuard, which fails closed.
  it('defers to SupabaseGuard when there is no resolvable principal', async () => {
    await expect(guard.canActivate(ctx({ headers: {} }))).resolves.toBe(true);
    expect(prisma.tenant_security_settings.findUnique).not.toHaveBeenCalled();
  });

  it('allows a principal with no tenant (nothing to enforce against)', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(
      guard.canActivate(ctx({ user: { sub: 'user-1' }, headers: {} })),
    ).resolves.toBe(true);
  });

  it('falls back to the profile tenant when the request carries none', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-9' });

    await guard
      .canActivate(ctx({ user: { sub: 'user-1' }, headers: {} }))
      .catch(() => undefined);

    expect(prisma.tenant_security_settings.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 'tenant-9' } }),
    );
  });

  // A partial DB failure must not turn a mandatory control into allow-all.
  it('fails closed on a policy DB failure and logs ERROR', async () => {
    const errorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    prisma.tenant_security_settings.findUnique.mockRejectedValue(
      new Error('connection terminated'),
    );

    await expect(guard.canActivate(ctx(authedReq()))).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(guard.canActivate(ctx(authedReq()))).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'MFA_POLICY_UNAVAILABLE' }),
    });
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('MFA policy check could not be evaluated'),
    );
  });
});

/**
 * Feature 82 D4 anchor (BP-BLUEPRINT-0419-AC-001, US-82.3, FR-006): a client
 * reporting a successful local biometric unlock is still a password-only
 * bearer to the server; the MFA policy denies and the local result is never
 * accepted as MFA or elevation.
 */
describe('BPB-SECURITY-PRINCIPAL-THREAT surface', () => {
  it('BP-BLUEPRINT-0419-AC-001 Local biometric unlock with an expired server elevation still denies the elevated operation', async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      tenant_security_settings: {
        findUnique: jest.fn().mockResolvedValue({ require_mfa: true }),
      },
      user_mfa: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'factor-1',
          verified_at: new Date('2026-01-01T00:00:00.000Z'),
        }),
      },
      // No server-side MFA proof for this session (elevation absent/expired).
      user_sessions: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const guard = new MfaPolicyGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
    );
    const oldSecret = process.env.SUPABASE_JWT_SECRET;
    const oldUrl = process.env.SUPABASE_URL;
    process.env.SUPABASE_JWT_SECRET = 'feature-82-mfa-secret';
    process.env.SUPABASE_URL = 'https://brightpath-test.supabase.co';
    const token = jwt.sign(
      {
        sub: 'user-1',
        role: 'authenticated',
        aud: 'authenticated',
        iss: 'https://brightpath-test.supabase.co/auth/v1',
        session_id: 'session-A',
      },
      process.env.SUPABASE_JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' },
    );
    try {
      await expect(
        guard.canActivate({
          switchToHttp: () => ({
            getRequest: () => ({
              headers: {
                authorization: `Bearer ${token}`,
                'x-local-biometric': 'success',
                'x-mfa-verified': 'true',
              },
              body: { biometricVerified: true, mfaSatisfied: true },
            }),
          }),
          getHandler: () => undefined,
          getClass: () => undefined,
        } as unknown as ExecutionContext),
      ).rejects.toBeInstanceOf(ForbiddenException);
    } finally {
      if (oldSecret === undefined) delete process.env.SUPABASE_JWT_SECRET;
      else process.env.SUPABASE_JWT_SECRET = oldSecret;
      if (oldUrl === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = oldUrl;
    }
  });
});

/**
 * Feature 93 Test Coverage Map, task D4 (US-93.3). A mutation drill of the
 * composed guard chain on the feature-93 cancellation route: the global
 * MfaPolicyGuard followed by the controller's own @UseGuards list, read from
 * real Nest metadata. The acceptance is "a tenant administrator who passes
 * MFA still cannot cancel while no release profile admits
 * saas.subscription.cancel, and no effect occurs". Removing exactly the
 * controlling ReleaseOperationGuard must fail it (MFA is not release
 * authority); restoring it must pass it again.
 */
describe('MfaPolicyGuard', () => {
  type GuardClass = abstract new (...args: never[]) => unknown;

  const request = {
    user: { sub: 'admin-1', tenant_id: 'tenant-1', sessionId: 's-1' },
    headers: {},
    params: {},
    body: {},
  };
  const handler = SaasCancellationController.prototype.cancel;
  const context = {
    getHandler: () => handler,
    getClass: () => SaasCancellationController,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;

  function instances(): Map<GuardClass, { canActivate(c: ExecutionContext): unknown }> {
    const reflector = new Reflector();
    const prisma = {
      profiles: { findUnique: jest.fn() },
      // The tenant does not require MFA, so the MFA guard admits the caller.
      tenant_security_settings: {
        findUnique: jest.fn().mockResolvedValue({ require_mfa: false }),
      },
      user_mfa: { findFirst: jest.fn().mockResolvedValue(null) },
      user_sessions: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const allow = { canActivate: () => true };
    return new Map<GuardClass, { canActivate(c: ExecutionContext): unknown }>([
      [
        MfaPolicyGuard,
        new MfaPolicyGuard(reflector, prisma as unknown as PrismaService),
      ],
      // Authentication and the @Roles(ADMIN, OWNER) policy are satisfied by
      // this caller; their own drills live in their own anchors.
      [SupabaseGuard, allow],
      [RolesGuard, allow],
      [ReleaseOperationGuard, new ReleaseOperationGuard(reflector)],
    ]);
  }

  /** True when the chain denies the request and the handler has no effect. */
  async function acceptance(chain: readonly GuardClass[]): Promise<boolean> {
    const guards = instances();
    const service = { cancel: jest.fn().mockResolvedValue({ id: 'c-1' }) };
    try {
      for (const guardClass of chain) {
        const guard = guards.get(guardClass);
        if (!guard) throw new Error('unknown guard in chain');
        await guard.canActivate(context);
      }
      const controller = new SaasCancellationController(service as never);
      await controller.cancel(
        {
          intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
          base_version: 3,
          effective_at: '2027-02-15T00:00:00.000Z',
          reason: 'Moving to another provider',
        } as never,
        request as never,
      );
      return false;
    } catch (error) {
      return (
        error instanceof DomainException &&
        error.code === 'RELEASE.OPERATION.DISABLED' &&
        service.cancel.mock.calls.length === 0
      );
    }
  }

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('BP-BLUEPRINT-0491-AC-001 fails the acceptance when one controlling guard is removed and passes when restored', async () => {
    const controllerGuards = Reflect.getMetadata(
      GUARDS_METADATA,
      SaasCancellationController,
    ) as GuardClass[];
    expect(controllerGuards).toEqual([
      SupabaseGuard,
      RolesGuard,
      ReleaseOperationGuard,
    ]);
    // The release guard is inventoried as a controlling guard.
    expect(
      SAAS_LIFECYCLE_GUARD_INVENTORY.some((g) =>
        g.location.startsWith('subscriptions/release/release-operation.guard.ts'),
      ),
    ).toBe(true);

    const intact: GuardClass[] = [MfaPolicyGuard, ...controllerGuards];
    const removed = intact.filter((g) => g !== ReleaseOperationGuard);

    await expect(acceptance(intact)).resolves.toBe(true);
    await expect(acceptance(removed)).resolves.toBe(false);
    await expect(acceptance(intact)).resolves.toBe(true);

    // The MFA guard on its own admits this caller: it is not what denies.
    await expect(
      instances().get(MfaPolicyGuard)!.canActivate(context),
    ).resolves.toBe(true);
  });
});
