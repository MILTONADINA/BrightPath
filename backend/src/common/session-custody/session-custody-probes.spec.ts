import { ForbiddenException, Logger } from '@nestjs/common';
import { requestSnapshotPrisma } from '../testing/request-snapshot-prisma.spec-helper';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../../auth/roles.guard';
import { PlatformSystemController } from '../../platform/platform-system.controller';
import { HealthController } from '../health.controller';
import { cronAuthenticationHealth } from '../cron-authentication-health.helper';

/**
 * BPA-SESSION-CUSTODY US-34.1 / US-34.2 probes (spec API Requirements).
 *
 * The public probes GET /health and GET /health/detailed MUST NOT gain any
 * custody, parameter or legacy-column field; a non-operator call to
 * GET /platform/system/health is refused with 403 and writes ONE
 * authorization-denial log line carrying only the route template, the denial
 * reason code and a request id (INV-SEC-005, CLAUDE.md rule 8).
 */
const FORBIDDEN_KEY = /custody|parameter|legacy|security_profile|unbound/i;

function healthController() {
  const prisma = {
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
  };
  const cache = { isAvailable: jest.fn().mockReturnValue(true) };
  return new HealthController(
    prisma as never,
    cache as never,
    cronAuthenticationHealth,
  );
}

function allKeys(node: unknown, out: string[] = []): string[] {
  if (node && typeof node === 'object' && !Array.isArray(node)) {
    for (const [k, v] of Object.entries(node)) {
      out.push(k);
      allKeys(v, out);
    }
  }
  return out;
}

describe('BPA-SESSION-CUSTODY public health probes are unchanged', () => {
  it('US-34.2 GET /health keeps exactly its liveness keys', () => {
    const body = healthController().getHealth();
    expect(Object.keys(body).sort()).toEqual(['status', 'timestamp']);
  });

  it('US-34.2 GET /health/detailed keeps exactly its monitoring keys and gains no custody, parameter or legacy field', async () => {
    const res = { status: jest.fn() };
    const body = await healthController().getDetailedHealth(res as never);
    expect(Object.keys(body).sort()).toEqual([
      'checks',
      'provider',
      'status',
      'uptime',
      'version',
    ]);
    expect(Object.keys(body.checks).sort()).toEqual([
      'artifact',
      'cache',
      'cron',
      'database',
      'releaseAuthority',
    ]);
    for (const key of allKeys(body)) expect(key).not.toMatch(FORBIDDEN_KEY);
  });
});

describe('BPA-SESSION-CUSTODY operator readiness denial', () => {
  const USER = 'aaaaaaaa-1111-4111-8111-111111111111';
  const TENANT = 'bbbbbbbb-2222-4222-8222-222222222222';
  const SCHOOL = 'cccccccc-3333-4333-8333-333333333333';

  afterEach(() => jest.restoreAllMocks());

  it('US-34.1 a non-operator call to GET /platform/system/health gets 403 and one redacted denial line', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    const error = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    // FR-014: RolesGuard reads one per-request snapshot of the live rows.
    const prisma = requestSnapshotPrisma(TENANT, {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'teacher', tenant_id: TENANT, organization_id: SCHOOL },
          ]),
        findFirst: jest.fn(),
      },
    });
    const guard = new RolesGuard(new Reflector(), prisma as never);
    const request = {
      method: 'GET',
      baseUrl: '/api/v1',
      route: { path: '/platform/system/health' },
      url: `/api/v1/platform/system/health?probe=${USER}`,
      headers: { 'x-request-id': 'req-34-probe' },
      user: { sub: USER, tenant_id: TENANT },
      params: {},
      query: {},
      body: {},
    };
    const context = {
      getHandler: () => PlatformSystemController.prototype.getSystemHealth,
      getClass: () => PlatformSystemController,
      switchToHttp: () => ({ getRequest: () => request }),
    };

    const err = await guard
      .canActivate(context as never)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect((err as ForbiddenException).getStatus()).toBe(403);

    const lines = [
      ...warn.mock.calls,
      ...log.mock.calls,
      ...error.mock.calls,
    ].map((c) => String(c[0]));
    expect(lines).toHaveLength(1);
    const parsed = JSON.parse(lines[0]) as Record<string, unknown>;
    expect(parsed).toEqual({
      event: 'authz_denied',
      route: 'GET /api/v1/platform/system/health',
      reason: 'ROLE_INSUFFICIENT',
      request_id: 'req-34-probe',
    });
    for (const id of [USER, TENANT, SCHOOL, 'teacher', 'platform_admin']) {
      expect(lines[0]).not.toContain(id);
    }
  });
});
