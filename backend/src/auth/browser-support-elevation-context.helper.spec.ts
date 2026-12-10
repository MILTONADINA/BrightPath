import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import type { BffPrincipal } from './bff-web-session.response';
import { applyBrowserSupportElevation } from './browser-support-elevation-context.helper';
import type { BrowserElevationRow } from './browser-support-elevation.service';
import {
  resolveEffectiveImpersonation,
  shouldApplyImpersonation,
} from './impersonation-context.helper';
import {
  buildRequestAuthorizationSnapshot,
  carrySnapshot,
  principalLivenessFailure,
  type RequestAuthorizationSnapshot,
} from './request-authorization-snapshot.helper';

jest.mock('./impersonation-context.helper', () => ({
  resolveEffectiveImpersonation: jest.fn(),
  shouldApplyImpersonation: jest.fn(),
}));

jest.mock('./request-authorization-snapshot.helper', () => ({
  buildRequestAuthorizationSnapshot: jest.fn(),
  carrySnapshot: jest.fn(),
  principalLivenessFailure: jest.fn(),
}));

const WEB_SESSION = 'web-session-1';
// The opaque credential id must parse as the stored impersonation session.
const ELEVATION_SESSION = '123e4567-e89b-42d3-a456-426614174000';

const elevationRow: BrowserElevationRow = {
  id: ELEVATION_SESSION,
  admin_id: 'actor-1',
  target_user_id: 'target-1',
  tenant_id: 'tenant-1',
  reason: 'support',
  started_at: new Date(0),
  expires_at: new Date(3_600_000),
  ended_at: null,
};

// Literal booleans under a *Password* key are redacted in some tooling; the
// named constants keep the fixtures readable and the values literal-free.
const ACTOR_MUST_CHANGE = false;
const TARGET_MUST_CHANGE = true;

const actor: BffPrincipal = {
  sub: 'actor-1',
  userId: 'actor-1',
  email: 'actor@example.test',
  role: 'authenticated',
  tenant_id: 'tenant-1',
  tenant_lifecycle: 'active',
  mustChangePassword: ACTOR_MUST_CHANGE,
  sessionId: 'provider-session-1',
  iat: 1_700_000_000,
  exp: 1_700_000_300,
  amr: undefined,
  appMetadata: undefined,
  userMetadata: undefined,
  actorSub: undefined,
  impersonationSessionId: undefined,
};

const context = {
  actorUserId: 'actor-1',
  effectiveUserId: 'target-1',
  tenantId: 'tenant-1',
  sessionId: ELEVATION_SESSION,
  email: 'target@example.test',
};

function snapshot(
  overrides: Partial<RequestAuthorizationSnapshot> = {},
): RequestAuthorizationSnapshot {
  return {
    subjectId: 'target-1',
    tenantId: 'tenant-1',
    leafSchoolId: null,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal1',
    revoked: false,
    capabilities: new Set<string>(),
    takenAt: '1970-01-01T00:00:00.000Z',
    kind: 'request',
    sessionId: null,
    profile: {
      found: true,
      status: 'active',
      tenantId: 'tenant-1',
      organizationId: null,
      mustChangePassword: TARGET_MUST_CHANGE,
      updatedAtMs: 0,
    },
    principalTenantId: 'tenant-1',
    tenantState: {
      found: true,
      status: 'active',
      isActive: true,
      inactive: false,
    },
    roleRows: [],
    mfa: {
      requireMfa: false,
      factor: null,
      sessionProven: false,
      hasVerifiedFactor: false,
    },
    sessionRevoked: false,
    ...overrides,
  };
}

function browserRequest(
  originalUrl: string,
  headers: Record<string, string> = {},
): Request {
  const req: Request = Object.create(null);
  req.headers = headers;
  req.originalUrl = originalUrl;
  return req;
}

function fixture() {
  const prisma = { $queryRaw: jest.fn() };
  return {
    prisma,
    module: Test.createTestingModule({
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile(),
  };
}

/** Stages the live-elevation happy path up to the snapshot decision. */
async function elevatedFixture(
  snap: RequestAuthorizationSnapshot = snapshot(),
  liveness: ReturnType<typeof principalLivenessFailure> = null,
) {
  jest.mocked(shouldApplyImpersonation).mockReturnValue(true);
  const f = fixture();
  f.prisma.$queryRaw.mockResolvedValue([elevationRow]);
  jest.mocked(resolveEffectiveImpersonation).mockResolvedValue(context);
  jest.mocked(buildRequestAuthorizationSnapshot).mockResolvedValue(snap);
  jest.mocked(principalLivenessFailure).mockReturnValue(liveness);
  const module = await f.module;
  return {
    ...f,
    db: module.get(PrismaService),
    module,
    request: browserRequest('/api/v1/students'),
  };
}

describe('applyBrowserSupportElevation', () => {
  beforeEach(() => {
    jest.mocked(resolveEffectiveImpersonation).mockReset();
    jest.mocked(shouldApplyImpersonation).mockReset();
    jest.mocked(buildRequestAuthorizationSnapshot).mockReset();
    jest.mocked(carrySnapshot).mockReset();
    jest.mocked(principalLivenessFailure).mockReset();
  });

  it('returns the actor unchanged when the lifecycle carries no request', async () => {
    const f = fixture();
    const module = await f.module;
    await expect(
      applyBrowserSupportElevation(
        module.get(PrismaService),
        actor,
        WEB_SESSION,
      ),
    ).resolves.toBe(actor);
    expect(f.prisma.$queryRaw).not.toHaveBeenCalled();
    await module.close();
  });

  it('refuses a page-supplied impersonation credential on the cookie channel', async () => {
    const f = fixture();
    const module = await f.module;
    const applied = applyBrowserSupportElevation(
      module.get(PrismaService),
      actor,
      WEB_SESSION,
      browserRequest('/api/v1/students', {
        'x-impersonation-token': 'impersonation_client-selected',
      }),
    );
    await expect(applied).rejects.toBeInstanceOf(ForbiddenException);
    await expect(applied).rejects.toMatchObject({
      status: 403,
      message: 'Browser support credentials are not accepted',
    });
    expect(f.prisma.$queryRaw).not.toHaveBeenCalled();
    await module.close();
  });

  it('keeps the actor when the session holds no elevation row', async () => {
    jest.mocked(shouldApplyImpersonation).mockReturnValue(true);
    const f = fixture();
    f.prisma.$queryRaw.mockResolvedValue([]);
    const module = await f.module;
    await expect(
      applyBrowserSupportElevation(
        module.get(PrismaService),
        actor,
        WEB_SESSION,
        browserRequest('/api/v1/students'),
      ),
    ).resolves.toBe(actor);
    expect(jest.mocked(resolveEffectiveImpersonation)).not.toHaveBeenCalled();
    await module.close();
  });

  it.each([
    '/auth/web-session/support-elevation/status',
    '/auth/web-session?tab=security',
  ])(
    'keeps the actor on the web-session management route %s',
    async (originalUrl) => {
      jest.mocked(shouldApplyImpersonation).mockReturnValue(true);
      const f = fixture();
      f.prisma.$queryRaw.mockResolvedValue([elevationRow]);
      const module = await f.module;
      await expect(
        applyBrowserSupportElevation(
          module.get(PrismaService),
          actor,
          WEB_SESSION,
          browserRequest(originalUrl),
        ),
      ).resolves.toBe(actor);
      expect(jest.mocked(resolveEffectiveImpersonation)).not.toHaveBeenCalled();
      // The elevation read is bound to this session and actor before the route decision.
      expect(f.prisma.$queryRaw.mock.calls[0]).toContain(WEB_SESSION);
      expect(f.prisma.$queryRaw.mock.calls[0]).toContain('actor-1');
      await module.close();
    },
  );

  it('keeps the actor on the impersonation ceremony route', async () => {
    jest.mocked(shouldApplyImpersonation).mockReturnValue(false);
    const f = fixture();
    f.prisma.$queryRaw.mockResolvedValue([elevationRow]);
    const module = await f.module;
    await expect(
      applyBrowserSupportElevation(
        module.get(PrismaService),
        actor,
        WEB_SESSION,
        browserRequest('/api/v1/auth/impersonation/session-1/end'),
      ),
    ).resolves.toBe(actor);
    expect(jest.mocked(resolveEffectiveImpersonation)).not.toHaveBeenCalled();
    await module.close();
  });

  it('elevates a non-management request to the target identity and carries the target snapshot', async () => {
    const f = await elevatedFixture();
    const target = await applyBrowserSupportElevation(
      f.db,
      actor,
      WEB_SESSION,
      f.request,
    );
    expect(target).toMatchObject({
      sub: 'target-1',
      userId: 'target-1',
      email: 'target@example.test',
      tenant_id: 'tenant-1',
      tenant_lifecycle: 'active',
      actorSub: 'actor-1',
      impersonationSessionId: ELEVATION_SESSION,
      // The snapshot, never the actor, decides the forced-password flag.
      mustChangePassword: TARGET_MUST_CHANGE,
      // The actor's own claims survive as audit context.
      role: 'authenticated',
      sessionId: 'provider-session-1',
    });
    expect(jest.mocked(resolveEffectiveImpersonation)).toHaveBeenCalledWith(
      f.db,
      'actor-1',
      `impersonation_${elevationRow.id}`,
      f.request,
      WEB_SESSION,
    );
    expect(jest.mocked(buildRequestAuthorizationSnapshot)).toHaveBeenCalledWith(
      f.db,
      { subjectId: 'target-1', sessionId: null },
    );
    expect(jest.mocked(carrySnapshot)).toHaveBeenCalledWith(target, snapshot());
    await f.module.close();
  });

  it('keeps the actor email when the elevation row carries none', async () => {
    const f = await elevatedFixture();
    jest.mocked(resolveEffectiveImpersonation).mockResolvedValue({
      ...context,
      email: undefined,
    });
    const target = await applyBrowserSupportElevation(
      f.db,
      actor,
      WEB_SESSION,
      f.request,
    );
    expect(target.email).toBe('actor@example.test');
    await f.module.close();
  });

  it('carries a retained tenant lifecycle onto the target principal', async () => {
    const f = await elevatedFixture(
      snapshot({
        tenantState: {
          found: true,
          status: 'suspended',
          isActive: false,
          inactive: false,
        },
      }),
    );
    const target = await applyBrowserSupportElevation(
      f.db,
      actor,
      WEB_SESSION,
      f.request,
    );
    expect(target.tenant_lifecycle).toBe('suspended');
    await f.module.close();
  });

  it.each<[string, Partial<RequestAuthorizationSnapshot>]>([
    ['the target snapshot tenant differs', { principalTenantId: 'tenant-2' }],
    ['the target profile is disabled', {}],
  ])(
    'refuses %s with 401 and carries no snapshot',
    async (_label, snapOverrides) => {
      const liveness =
        snapOverrides.principalTenantId === undefined ? 'disabled' : null;
      const f = await elevatedFixture(snapshot(snapOverrides), liveness);
      await expect(
        applyBrowserSupportElevation(f.db, actor, WEB_SESSION, f.request),
      ).rejects.toMatchObject({
        status: 401,
        message: 'Support target unavailable',
      });
      expect(jest.mocked(carrySnapshot)).not.toHaveBeenCalled();
      await f.module.close();
    },
  );

  it('refuses a target whose session is revoked with 401', async () => {
    const f = await elevatedFixture(
      snapshot({ sessionRevoked: true }),
      'session_revoked',
    );
    await expect(
      applyBrowserSupportElevation(f.db, actor, WEB_SESSION, f.request),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jest.mocked(carrySnapshot)).not.toHaveBeenCalled();
    await f.module.close();
  });
});
