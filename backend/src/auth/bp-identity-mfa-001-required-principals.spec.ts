/**
 * BP-IDENTITY-MFA-001 / BP-SESSION-ELEVATE-001 under OWNER-IDENTITY-001
 * Option A (DECIDED 2026-11-17): TOTP MFA is REQUIRED for platform-operator
 * and school-administrator principals, defined by LIVE role rows; teacher and
 * finance principals stay password-only unless the tenant sets require_mfa.
 *
 * Drives the real global MfaPolicyGuard with the real Reflector over real
 * controller handlers, so the exemption metadata under test is the shipped
 * metadata, not a stub.
 */
import { ExecutionContext, ForbiddenException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PrismaService } from '../prisma/prisma.service';
import {
  MFA_REQUIRED_MESSAGE,
  MfaPolicyGuard,
  mfaStillRequired,
} from './mfa-policy.guard';
import { principalRequiresMfa } from './mfa-required-principal.helper';
import {
  requestSnapshotReads,
  type SnapshotWorld,
} from './request-snapshot-prisma.spec-helper';
import { buildRequestAuthorizationSnapshot } from './request-authorization-snapshot.helper';
import { MfaCeremonyController } from '../auth-ceremonies/mfa-ceremony.controller';
import { WebSessionMfaCeremonyController } from './web-ceremonies/mfa-ceremony.controller';
import { UserRolesController } from '../users/user-roles.controller';

const SUBJECT = '11111111-1111-4111-8111-111111111111';
const SESSION = 'provider-session-1';

type Handler = {
  cls: abstract new (...args: never[]) => unknown;
  method: string;
};
const GRANT_ISSUE: Handler = { cls: UserRolesController, method: 'assignRole' };
const ENROL_BFF: Handler = {
  cls: WebSessionMfaCeremonyController,
  method: 'enroll',
};
const VERIFY_BFF: Handler = {
  cls: WebSessionMfaCeremonyController,
  method: 'verify',
};
const ENROL_PROVIDER: Handler = { cls: MfaCeremonyController, method: 'enrol' };
const CHALLENGE: Handler = { cls: MfaCeremonyController, method: 'challenge' };

const ctx = (req: object, h: Handler): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => (h.cls.prototype as Record<string, unknown>)[h.method],
    getClass: () => h.cls,
  }) as unknown as ExecutionContext;

const elevation = [
  {
    factor_id: 'totp-1',
    elevated_at: new Date('2026-11-17T08:00:00Z'),
    principal_epoch: 1,
  },
];

const row = (role: string, tenant: string | null = 'tenant-1') => ({
  role,
  tenant_id: tenant,
  organization_id: null,
});

function setup(world: SnapshotWorld) {
  const prisma = requestSnapshotReads(world);
  const guard = new MfaPolicyGuard(
    new Reflector(),
    prisma as unknown as PrismaService,
  );
  /** A principal an upstream server guard authenticated (BFF intake or strategy). */
  const req = (extra: Record<string, unknown> = {}) => ({
    user: { sub: SUBJECT, sessionId: SESSION, ...extra },
    headers: {},
  });
  return { prisma, guard, req };
}

async function refusal(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ForbiddenException);
  return (error as ForbiddenException).getResponse() as Record<string, unknown>;
}

beforeEach(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('BP-IDENTITY-MFA-001 required population (OWNER-IDENTITY-001 Option A)', () => {
  it.each([
    ['school administrator', 'admin', 'tenant-1'],
    ['school administrator alias', 'school_admin', 'tenant-1'],
    ['platform operator (no tenant)', 'platform_admin', null],
  ])(
    'BP-IDENTITY-MFA-001 %s without a verified factor: privileged operation refused, only enrolment reachable',
    async (_label, role, tenant) => {
      // require_mfa is OFF: the principal rule alone must force MFA.
      const { guard, req } = setup({
        tenantId: tenant,
        requireMfa: false,
        roles: [row(role, tenant)],
      });
      const body = await refusal(guard.canActivate(ctx(req(), GRANT_ISSUE)));
      expect(body.code).toBe('MFA_REQUIRED');
      for (const exempt of [ENROL_BFF, VERIFY_BFF, ENROL_PROVIDER, CHALLENGE]) {
        await expect(guard.canActivate(ctx(req(), exempt))).resolves.toBe(true);
      }
    },
  );

  it('BP-SESSION-ELEVATE-001 school administrator with an enrolled factor but an AAL1 session is refused', async () => {
    // The provider holds a verified factor; this provider session was never
    // elevated (no auth_mfa_elevations row for it), so assurance is aal1.
    const { guard, req, prisma } = setup({
      requireMfa: false,
      roles: [row('admin')],
      elevations: [],
    });
    const body = await refusal(guard.canActivate(ctx(req(), GRANT_ISSUE)));
    expect(body.code).toBe('MFA_REQUIRED');
    expect(
      (prisma.$queryRaw.mock.calls[0][0] as { values: unknown[] }).values,
    ).toEqual([SUBJECT, SESSION]);
  });

  it('BP-SESSION-ELEVATE-001 a revoked session never counts as AAL2 even with an elevation row', async () => {
    const { guard, req } = setup({
      requireMfa: false,
      roles: [row('admin')],
      elevations: elevation,
      sessions: [
        {
          session_token: SESSION,
          is_active: false,
          ended_at: new Date('2026-11-17T09:00:00Z'),
        },
      ],
    });
    await refusal(guard.canActivate(ctx(req(), GRANT_ISSUE)));
  });

  it.each([
    ['school administrator', 'admin', 'tenant-1'],
    ['platform operator', 'platform_admin', null],
  ])(
    'BP-SESSION-ELEVATE-001 %s with an AAL2 (MFA-elevated) session is allowed',
    async (_l, role, tenant) => {
      const { guard, req } = setup({
        tenantId: tenant,
        roles: [row(role, tenant)],
        elevations: elevation,
      });
      await expect(guard.canActivate(ctx(req(), GRANT_ISSUE))).resolves.toBe(
        true,
      );
    },
  );

  it.each(['teacher', 'class_teacher', 'finance', 'bursar'])(
    'BP-IDENTITY-MFA-001 %s is unaffected: password-only access when the tenant does not require MFA',
    async (role) => {
      const { guard, req } = setup({ requireMfa: false, roles: [row(role)] });
      await expect(guard.canActivate(ctx(req(), GRANT_ISSUE))).resolves.toBe(
        true,
      );
    },
  );

  it('BP-IDENTITY-MFA-001 a teacher in a require_mfa tenant still follows the tenant rule', async () => {
    const { guard, req } = setup({ requireMfa: true, roles: [row('teacher')] });
    await refusal(guard.canActivate(ctx(req(), GRANT_ISSUE)));
  });

  it('BP-IDENTITY-MFA-001 a token or client role label never places a principal in the population', async () => {
    const { guard, req } = setup({
      requireMfa: false,
      roles: [row('teacher')],
    });
    const forged = req({
      role: 'platform_admin',
      app_metadata: { roles: ['admin'] },
      user_metadata: { role: 'school_admin' },
    });
    await expect(guard.canActivate(ctx(forged, GRANT_ISSUE))).resolves.toBe(
      true,
    );
  });

  it('BP-IDENTITY-MFA-001 the population is a closed set of exact live labels, case-insensitive, never a rank', () => {
    expect(principalRequiresMfa([{ role: 'ADMIN' }])).toBe(true);
    expect(principalRequiresMfa([{ role: ' Platform_Admin ' }])).toBe(true);
    expect(
      principalRequiresMfa([{ role: 'teacher' }, { role: 'school_admin' }]),
    ).toBe(true);
    // Leadership/finance labels that cannot issue grants are not widened in.
    for (const role of [
      'deputy_principal',
      'hod',
      'bursar',
      'finance',
      'teacher',
      'vendor',
    ]) {
      expect(principalRequiresMfa([{ role }])).toBe(false);
    }
    expect(principalRequiresMfa([])).toBe(false);
    expect(principalRequiresMfa(undefined)).toBe(false);
    expect(principalRequiresMfa([{ role: null as unknown as string }])).toBe(
      false,
    );
  });

  it('BP-IDENTITY-MFA-001 the refusal is uniform: same code and message as the tenant rule, no role named', async () => {
    const admin = setup({
      requireMfa: false,
      roles: [row('platform_admin', null)],
      tenantId: null,
    });
    const tenantRule = setup({ requireMfa: true, roles: [row('teacher')] });
    const a = await refusal(
      admin.guard.canActivate(ctx(admin.req(), GRANT_ISSUE)),
    );
    const t = await refusal(
      tenantRule.guard.canActivate(ctx(tenantRule.req(), GRANT_ISSUE)),
    );
    expect(a).toEqual(t);
    expect(a.message).toBe(MFA_REQUIRED_MESSAGE);
    expect(JSON.stringify(a)).not.toMatch(/admin|operator|role/i);
  });

  it('BP-IDENTITY-MFA-001 the BFF session projection tells the portal MFA is still required', async () => {
    const plain = await buildRequestAuthorizationSnapshot(
      requestSnapshotReads({
        requireMfa: false,
        roles: [row('admin')],
      }) as never,
      { subjectId: SUBJECT, sessionId: SESSION },
    );
    const elevated = await buildRequestAuthorizationSnapshot(
      requestSnapshotReads({
        requireMfa: false,
        roles: [row('admin')],
        elevations: elevation,
      }) as never,
      { subjectId: SUBJECT, sessionId: SESSION },
    );
    const teacher = await buildRequestAuthorizationSnapshot(
      requestSnapshotReads({
        requireMfa: false,
        roles: [row('teacher')],
      }) as never,
      { subjectId: SUBJECT, sessionId: SESSION },
    );
    expect(mfaStillRequired(plain)).toBe(true);
    expect(plain.assurance).toBe('aal1');
    expect(mfaStillRequired(elevated)).toBe(false);
    expect(elevated.assurance).toBe('aal2');
    expect(mfaStillRequired(teacher)).toBe(false);
  });
});
