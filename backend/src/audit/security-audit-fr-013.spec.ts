import 'reflect-metadata';
import { HttpException } from '@nestjs/common';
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

/**
 * FR-013: every existing audit-read path is a governed disclosure path:
 * settings, security and platform audit reads (including the vocabulary
 * routes) run the disclosure guard; platform reads need the distinct
 * platform audit capability, which is denied by default.
 */
const routes: Array<[string, object, string, 'tenant' | 'platform']> = [
  ['GET /settings/audit-logs', SettingsAdminController.prototype, 'findAuditLogs', 'tenant'],
  ['GET /security/audit-logs', SecurityEventsController.prototype, 'getAuditLogs', 'tenant'],
  ['GET /platform/audit-logs', PlatformAdminController.prototype, 'getAuditLogs', 'platform'],
  ['GET /platform/audit-logs/security', PlatformAdminController.prototype, 'getSecurityAuditLogs', 'platform'],
  ['GET /platform/audit-logs/search', PlatformInsightsController.prototype, 'searchAuditLogs', 'platform'],
  ['GET /platform/audit-logs/actions', PlatformRevenueController.prototype, 'getAuditActions', 'platform'],
  ['GET /platform/audit-logs/entity-types', PlatformRevenueController.prototype, 'getAuditEntityTypes', 'platform'],
];

describe('FR-013 every audit-read path is a governed disclosure path', () => {
  it.each(routes)('%s runs the disclosure guard', (route, proto, method, scope) => {
    const handler = (proto as Record<string, unknown>)[method] as object;
    const guards = Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
    expect(guards).toContain(AuditDisclosureGuard);
    expect(Reflect.getMetadata(AUDIT_DISCLOSURE_ROUTE_KEY, handler)).toEqual({ route, scope });
  });

  it('denies a platform operator the platform audit reads by default, opaquely', async () => {
    const guard = new AuditDisclosureGuard(
      { getAllAndOverride: () => ({ route: 'GET /platform/audit-logs', scope: 'platform' }) } as unknown as Reflector,
      {} as PrismaService,
      deniedByDefaultSecurityAuditCapabilities,
    );
    const ctx = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({ user: { sub: 'ops' }, userRoles: ['platform_admin'] }) }),
    } as never;
    const err = await guard.canActivate(ctx).catch((e: unknown) => e);
    expect((err as HttpException).getStatus()).toBe(403);
    expect((err as HttpException).getResponse()).toMatchObject({ code: 'AUDIT.EXPORT.NOT_AUTHORIZED' });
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
