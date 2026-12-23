import { ForbiddenException, Logger } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import type { Prisma } from '@prisma/client';
import { asPrisma } from '../common/testing/in-memory-where';
import { DomainException } from '../common/errors/domain.exception';
import { SecurityLockoutsController } from './security-lockouts.controller';
import { SecurityLockoutsGuard } from './security-lockouts.guard';
import { SecurityLockoutsService } from './security-lockouts.service';

// SEC-092 / INV-SEC-253: permanent behaviour coverage of the refusal and
// projection branches, complementary to the real-role HTTP isolation proof.
describe('SEC-092 lockout read defensive branches', () => {
  const occurred = new Date('2026-12-09T00:00:00Z');
  let rows: Array<{ created_at: Date; details: Prisma.JsonValue }>;
  const findMany = jest.fn(async () => rows);
  const service = new SecurityLockoutsService(
    asPrisma({ control_plane_audit_facts: { findMany } }),
  );

  beforeEach(() => {
    rows = [];
    findMany.mockClear();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  const malformed: Prisma.JsonValue[] = [
    null,
    'owner@school.test',
    1,
    [],
    { route_class: 'other', ceiling: 'pair', window_seconds: 900 },
    { route_class: 'login', ceiling: 'other', window_seconds: 900 },
    { route_class: 'login', ceiling: 'pair' },
    { route_class: 'login', ceiling: 'pair', window_seconds: '900' },
    { route_class: 'login', ceiling: 'pair', window_seconds: 0 },
    { route_class: 'login', ceiling: 'pair', window_seconds: -1 },
    { route_class: 'login', ceiling: 'pair', window_seconds: 0.5 },
    {
      route_class: 'login',
      ceiling: 'pair',
      window_seconds: Number.MAX_SAFE_INTEGER + 1,
    },
  ];
  it.each(malformed.map((details) => ({ details })))(
    'omits malformed audit metadata rather than disclosing it (%j)',
    async ({ details }) => {
      rows = [{ created_at: occurred, details }];
      expect(await service.list('tenant-a', {})).toEqual({
        data: [],
        pagination: 'LIVE_KEYSET',
        next_cursor: null,
        page: 1,
        limit: 20,
        has_more: false,
      });
    },
  );

  it.each(['pair', 'address', 'ceiling', 'global'])(
    'projects only the four approved fields for the %s ceiling',
    async (ceiling) => {
      rows = ['login', 'ceremony'].map((route) => ({
        created_at: occurred,
        details: {
          tenant_id: 'tenant-a',
          route_class: route,
          ceiling,
          window_seconds: 900,
          identifier: 'owner@school.test',
          identifier_hash: 'private-hash',
          address: '203.0.113.7',
        },
      }));
      const result = await service.list('tenant-a', {});
      expect(result.data).toEqual(
        ['login', 'ceremony'].map((route) => ({
          occurred_at: occurred,
          route_class: route,
          ceiling,
          window_seconds: 900,
        })),
      );
      expect(findMany).toHaveBeenCalledWith({
        where: {
          action: 'auth.budget_ceiling_tripped',
          resource_type: 'login_budget',
          details: { path: ['tenant_id'], equals: 'tenant-a' },
        },
        select: { id: true, created_at: true, details: true },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 21,
      });
    },
  );

  it.each([
    { query: { limit: -1 }, page: 1, limit: 1 },
    { query: { limit: 101 }, page: 1, limit: 100 },
  ])(
    'bounds internal pagination as well as HTTP DTOs (%j)',
    async (scenario) => {
      const result = await service.list('tenant-a', scenario.query);
      expect(result).toMatchObject({
        page: scenario.page,
        limit: scenario.limit,
      });
      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: scenario.limit + 1 }),
      );
      // INV-VERIFY-203: a page number never becomes an offset over live rows.
      expect(findMany.mock.calls[0][0]).not.toHaveProperty('skip');
      expect(findMany.mock.calls[0][0]).not.toHaveProperty('cursor');
    },
  );

  it('requires a tenant before the service queries or the controller delegates', async () => {
    await expect(service.list('', {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    const controller = new SecurityLockoutsController(service);
    expect(() => controller.list({ user: { sub: 'actor-1' } }, {})).toThrow(
      ForbiddenException,
    );
    expect(findMany).not.toHaveBeenCalled();
  });

  it('admits a non-impersonating tenant-wide security principal', () => {
    const context = new ExecutionContextHost([
      {
        user: { sub: 'actor-1', tenant_id: 'tenant-a' },
        organizationScope: { tenantWide: true, organizationIds: [] },
        authorizedRoleRows: [{ role: 'security', organization_id: null }],
      },
    ]);
    const guard = new SecurityLockoutsGuard();
    expect(guard.canActivate(context)).toBe(true);
    expect(Logger.prototype.warn).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { user: { sub: 'actor-1' } },
    { user: { sub: 'actor-1', tenant_id: 'tenant-a' } },
    {
      user: { sub: 'actor-1', tenant_id: 'tenant-a' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    },
    {
      user: { sub: 'actor-1', tenant_id: 'tenant-a' },
      organizationScope: { tenantWide: true, organizationIds: [] },
      authorizedRoleRows: [{ role: 'security' }],
    },
  ])(
    'fails closed with incomplete authority and logs no identifiers (%j)',
    (req) => {
      const context = new ExecutionContextHost([req]);
      const guard = new SecurityLockoutsGuard();
      expect(() => guard.canActivate(context)).toThrow(DomainException);
      expect(Logger.prototype.warn).toHaveBeenCalledWith(
        'lockout read denied: tenant-wide security authority required',
      );
    },
  );
});
