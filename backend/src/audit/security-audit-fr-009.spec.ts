import { HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuditDisclosureGuard } from './audit-disclosure.guard';
import { resolveSecurityAuditActor } from './security-audit-actor.helper';
import {
  SECURITY_AUDIT_CAPABILITIES,
  type SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-009: a support principal without the exceptional-disclosure grant is
 * denied BOTH reading and exporting, with one identity-opaque error that
 * carries no payload, resource name or count; nothing is read.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const grantingEverything: SecurityAuditCapabilitySource = { holds: () => true };

function prismaMock() {
  return {
    audit_exceptional_grants: { findFirst: jest.fn().mockResolvedValue(null) },
    audit_disclosure_receipts: {
      create: jest.fn().mockResolvedValue({ id: 'r' }),
    },
    audit_logs: { findMany: jest.fn(), count: jest.fn() },
  };
}

function context(req: unknown) {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
}

const supportReq = {
  user: { sub: 'ops-1', tenant_id: TENANT, impersonationSessionId: 'imp-1' },
  userRoles: ['admin'],
  headers: {},
};

function body(err: unknown) {
  return JSON.stringify((err as HttpException).getResponse());
}

describe('FR-009 unauthorized support disclosure is denied identity-opaquely', () => {
  it('denies the support read path and the export path with the same opaque error', async () => {
    const prisma = prismaMock();
    const reflector = {
      getAllAndOverride: () => ({
        route: 'GET /settings/audit-logs',
        scope: 'tenant',
      }),
    };
    const guard = new AuditDisclosureGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
      grantingEverything,
    );
    const readErr = await guard
      .canActivate(context(supportReq))
      .catch((e: unknown) => e);
    const exportErr = await resolveSecurityAuditActor(
      prisma as unknown as PrismaService,
      grantingEverything,
      supportReq,
      {
        operation: 'EXPORT',
        capability: SECURITY_AUDIT_CAPABILITIES.EXPORT,
        requestedTenantId: TENANT,
        route: 'POST /audit-logs/exports',
      },
    ).catch((e: unknown) => e);
    for (const err of [readErr, exportErr]) {
      expect((err as HttpException).getStatus()).toBe(403);
      expect(body(err)).toBe(body(readErr));
      expect(body(err)).not.toMatch(
        /11111111|ops-1|count|total|audit_logs|invoice/,
      );
    }
    expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.count).not.toHaveBeenCalled();
  });

  it('denies a platform operator (no impersonation) without a grant as well', async () => {
    const prisma = prismaMock();
    const err = await resolveSecurityAuditActor(
      prisma as unknown as PrismaService,
      grantingEverything,
      { user: { sub: 'ops-2' }, userRoles: ['platform_admin'], headers: {} },
      {
        operation: 'EXPORT',
        capability: SECURITY_AUDIT_CAPABILITIES.EXPORT,
        requestedTenantId: TENANT,
        route: 'POST /audit-logs/exports',
      },
    ).catch((e: unknown) => e);
    expect((err as HttpException).getResponse()).toMatchObject({
      code: 'AUDIT.EXPORT.NOT_AUTHORIZED',
      details: null,
    });
  });
});
