import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import type { BffPrincipal } from './bff-web-session.response';
import { applyBrowserSupportElevation } from './browser-support-elevation-context.helper';
import type { BrowserElevationRow } from './browser-support-elevation.service';
import { shouldApplyImpersonation } from './impersonation-context.helper';

jest.mock('./impersonation-context.helper', () => ({
  shouldApplyImpersonation: jest.fn(),
}));

const WEB_SESSION = 'web-session-1';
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
// named constant keeps the fixture readable and the value literal-free.
const ACTOR_MUST_CHANGE = false;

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

describe('applyBrowserSupportElevation', () => {
  beforeEach(() => {
    jest.mocked(shouldApplyImpersonation).mockReset();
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
    await module.close();
  });

  // INV-AUTHZ-351: a live elevation is refused, never applied.
  it.each(['/api/v1/students', '/api/v1/auth/roles'])(
    'refuses %s while the session holds a live support elevation',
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
      ).rejects.toMatchObject({
        status: 403,
        message: 'Support access is not available in this release.',
      });
      // Only the elevation itself is read; no target identity is resolved.
      expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(1);
      await module.close();
    },
  );
});
