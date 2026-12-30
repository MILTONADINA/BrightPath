import 'reflect-metadata';
import { HttpException, Logger } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import {
  AUDIT_DISCLOSURE_ROUTE_KEY,
  AuditDisclosureGuard,
} from './audit-disclosure.guard';
import { deniedByDefaultSecurityAuditCapabilities } from '../common/capabilities/security-audit.capabilities';
import { SettingsAdminController } from '../settings/settings-admin.controller';
import { SecurityEventsController } from '../security/security-events.controller';
import { PlatformAdminController } from '../platform/platform-admin.controller';
import { PlatformInsightsController } from '../platform/platform-insights.controller';
import { PlatformRevenueController } from '../platform/platform-revenue.controller';
import type { PrismaService } from '../prisma/prisma.service';
import { readTenantAuditLogsPage } from '../settings/audit-logs-read.helper';
import {
  buildAuditLogWhere,
  searchAuditLogPage,
} from '../platform/platform-audit-pagination.helper';
import { PlatformRevenueService } from '../platform/platform-revenue.service';
import { PlatformAuditJobsService } from '../platform/platform-audit-jobs.service';
import { listSecurityAuditPage } from '../platform/platform-security-audit-pagination.helper';
import { fetchSecurityAuditLogPage } from '../security/security-audit-log-page.helper';
import {
  authoritativeAuditLogWhere,
  labelSecurityAuditRow,
  securityEvidenceLabel,
} from './audit-read-scope.helper';
import { Prisma } from '@prisma/client';
import type { SearchAuditLogsDto } from '../platform/dto/search-audit-logs.dto';

/**
 * FR-013: every existing audit-read path is a governed disclosure path:
 * settings, security and platform audit reads (including the vocabulary
 * routes) run the disclosure guard; platform reads need the distinct
 * platform audit capability, which is denied by default.
 */
const routes: Array<[string, object, string, 'tenant' | 'platform']> = [
  [
    'GET /settings/audit-logs',
    SettingsAdminController.prototype,
    'findAuditLogs',
    'tenant',
  ],
  [
    'GET /security/audit-logs',
    SecurityEventsController.prototype,
    'getAuditLogs',
    'tenant',
  ],
  [
    'GET /platform/audit-logs',
    PlatformAdminController.prototype,
    'getAuditLogs',
    'platform',
  ],
  [
    'GET /platform/audit-logs/security',
    PlatformAdminController.prototype,
    'getSecurityAuditLogs',
    'platform',
  ],
  [
    'GET /platform/audit-logs/search',
    PlatformInsightsController.prototype,
    'searchAuditLogs',
    'platform',
  ],
  [
    'GET /platform/audit-logs/actions',
    PlatformRevenueController.prototype,
    'getAuditActions',
    'platform',
  ],
  [
    'GET /platform/audit-logs/entity-types',
    PlatformRevenueController.prototype,
    'getAuditEntityTypes',
    'platform',
  ],
];

describe('FR-013 every audit-read path is a governed disclosure path', () => {
  it.each(routes)(
    '%s runs the disclosure guard',
    (route, proto, method, scope) => {
      const handler = (proto as Record<string, unknown>)[method] as object;
      const guards = Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
      expect(guards).toContain(AuditDisclosureGuard);
      expect(Reflect.getMetadata(AUDIT_DISCLOSURE_ROUTE_KEY, handler)).toEqual({
        route,
        scope,
      });
    },
  );

  it('denies a platform operator the platform audit reads by default, opaquely', async () => {
    const guard = new AuditDisclosureGuard(
      {
        getAllAndOverride: () => ({
          route: 'GET /platform/audit-logs',
          scope: 'platform',
        }),
      } as unknown as Reflector,
      {} as PrismaService,
      deniedByDefaultSecurityAuditCapabilities,
    );
    const ctx = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({
        getRequest: () => ({
          user: { sub: 'ops' },
          userRoles: ['platform_admin'],
        }),
      }),
    } as never;
    const err = await guard.canActivate(ctx).catch((e: unknown) => e);
    expect((err as HttpException).getStatus()).toBe(403);
    expect((err as HttpException).getResponse()).toMatchObject({
      code: 'AUDIT.EXPORT.NOT_AUTHORIZED',
    });
  });

  it('fails closed on a route that forgot its disclosure metadata', async () => {
    const guard = new AuditDisclosureGuard(
      { getAllAndOverride: () => undefined } as unknown as Reflector,
      {} as PrismaService,
      deniedByDefaultSecurityAuditCapabilities,
    );
    const ctx = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({}) }),
    } as never;
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(HttpException);
  });
});

/* ------------------------------------------------------------------------ */
/* FR-013: read only authoritative facts (or label telemetry) on every path. */
/* ------------------------------------------------------------------------ */
const TENANT_ID = '44444444-4444-4444-8444-444444444444';

function auditLogsPrisma(rows: unknown[] = []) {
  return {
    audit_logs: {
      findMany: jest.fn().mockResolvedValue(rows),
      count: jest.fn().mockResolvedValue(rows.length),
    },
    security_audit_events: {
      findMany: jest.fn().mockResolvedValue(rows),
      count: jest.fn().mockResolvedValue(rows.length),
    },
    $queryRaw: jest.fn().mockResolvedValue(rows),
  };
}

describe('FR-013 audit reads return authoritative facts only (audit_logs)', () => {
  it('the shared predicate cannot be widened by a caller filter', () => {
    expect(
      authoritativeAuditLogWhere({
        fact_class: 'CLIENT_TELEMETRY',
        action: 'LOGIN',
      } as never),
    ).toEqual({ fact_class: 'AUTHORITATIVE', action: 'LOGIN' });
  });

  it('GET /settings/audit-logs predicates tenant and AUTHORITATIVE, page <= 100', async () => {
    const prisma = auditLogsPrisma();
    await readTenantAuditLogsPage(
      prisma as unknown as PrismaService,
      TENANT_ID,
      { limit: 500 },
    );
    const args = prisma.audit_logs.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({
      tenant_id: TENANT_ID,
      fact_class: 'AUTHORITATIVE',
    });
    expect(args.take).toBe(101);
  });

  it('GET /platform/audit-logs/search excludes telemetry on page, cursor and count', async () => {
    expect(
      buildAuditLogWhere({ tenant_id: TENANT_ID } as SearchAuditLogsDto),
    ).toMatchObject({
      tenant_id: TENANT_ID,
      fact_class: 'AUTHORITATIVE',
    });
    for (const filters of [{ page: 1, limit: 500 }, { limit: 500 }]) {
      const prisma = auditLogsPrisma();
      await searchAuditLogPage(
        prisma as unknown as PrismaService,
        filters as SearchAuditLogsDto,
      );
      const find = prisma.audit_logs.findMany.mock.calls[0][0];
      expect(find.where.fact_class).toBe('AUTHORITATIVE');
      expect(find.take).toBeLessThanOrEqual(101);
      expect(prisma.audit_logs.count.mock.calls[0][0].where.fact_class).toBe(
        'AUTHORITATIVE',
      );
    }
  });

  it('vocabulary routes exclude telemetry, stay bounded and return no counts', async () => {
    const prisma = auditLogsPrisma([
      { action: 'LOGIN', resource_type: 'User' },
    ]);
    const service = new PlatformRevenueService(
      prisma as unknown as PrismaService,
      {} as never,
      {} as never,
    );
    expect(await service.getAuditActions()).toEqual(['LOGIN']);
    expect(await service.getAuditEntityTypes()).toEqual(['User']);
    for (const [args] of prisma.audit_logs.findMany.mock.calls) {
      expect(args.where).toEqual({ fact_class: 'AUTHORITATIVE' });
      expect(args.take).toBeLessThanOrEqual(100);
      expect(args._count).toBeUndefined();
    }
    expect(prisma.audit_logs.count).not.toHaveBeenCalled();
  });

  it('the platform live activity feed reads authoritative facts at <= 100 rows', async () => {
    const prisma = auditLogsPrisma();
    await new PlatformAuditJobsService(
      prisma as unknown as PrismaService,
    ).getLiveActivityFeed(500);
    const [strings, ...values] = prisma.$queryRaw.mock.calls[0];
    expect((strings as TemplateStringsArray).join('?')).toMatch(/WHERE \?/);
    // Prisma 7 exports the Sql type only; the runtime class is the constructor of a Prisma.sql value.
    const SqlClass = Prisma.sql`x`.constructor as abstract new (
      ...args: never[]
    ) => Prisma.Sql;
    const predicate = values.find(
      (v: unknown) => v instanceof SqlClass,
    ) as Prisma.Sql;
    expect(predicate.sql).toBe('fact_class = ?');
    expect(predicate.values).toEqual(['AUTHORITATIVE']);
    expect(values).toContain(100);
  });
});

describe('FR-013 security_audit_events reads visibly label CLIENT_ASSERTED rows', () => {
  it('labels fail safe: unknown or missing class is CLIENT_ASSERTED', () => {
    expect(securityEvidenceLabel('SERVER_AUTHORITATIVE')).toBe(
      'SERVER_AUTHORITATIVE',
    );
    expect(securityEvidenceLabel('CLIENT_ASSERTED')).toBe('CLIENT_ASSERTED');
    expect(securityEvidenceLabel(null)).toBe('CLIENT_ASSERTED');
    expect(securityEvidenceLabel('anything')).toBe('CLIENT_ASSERTED');
    expect(
      labelSecurityAuditRow({ id: 'x', assertion_class: undefined }),
    ).toMatchObject({
      assertion_class: 'CLIENT_ASSERTED',
      evidence_label: 'CLIENT_ASSERTED',
      client_asserted: true,
    });
  });

  it('GET /security/audit-logs predicates tenant and labels every row', async () => {
    const rows = [
      {
        id: 'a',
        created_at: new Date(),
        resolved: null,
        assertion_class: 'CLIENT_ASSERTED',
      },
      {
        id: 'b',
        created_at: new Date(),
        resolved: true,
        assertion_class: 'SERVER_AUTHORITATIVE',
      },
    ];
    const prisma = auditLogsPrisma(rows);
    const page = await fetchSecurityAuditLogPage(
      prisma as unknown as PrismaService,
      TENANT_ID,
      {
        limit: 500,
      } as never,
    );
    const args = prisma.security_audit_events.findMany.mock.calls[0][0];
    expect(args.where.tenant_id).toBe(TENANT_ID);
    expect(args.take).toBe(101);
    expect(args.select.assertion_class).toBe(true);
    expect(page.data.map((r) => [r.evidence_label, r.client_asserted])).toEqual(
      [
        ['CLIENT_ASSERTED', true],
        ['SERVER_AUTHORITATIVE', false],
      ],
    );
  });

  it('GET /platform/audit-logs/security selects assertion_class and labels every row', async () => {
    const prisma = auditLogsPrisma();
    prisma.$queryRaw
      .mockResolvedValueOnce([
        { id: 'a', created_at: new Date(), assertion_class: null },
      ])
      .mockResolvedValueOnce([{ total: BigInt(1) }]);
    const page = await listSecurityAuditPage(
      prisma as unknown as PrismaService,
      new Logger('test'),
      500,
    );
    expect((prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql).sql).toContain(
      'sae.assertion_class',
    );
    expect(page.data[0]).toMatchObject({
      evidence_label: 'CLIENT_ASSERTED',
      client_asserted: true,
    });
    expect(page.meta.limit).toBe(100);
  });
});
