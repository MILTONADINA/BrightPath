import { HttpException } from '@nestjs/common';
import { resolveSecurityAuditActor } from './security-audit-actor.helper';
import {
  SECURITY_AUDIT_CAPABILITIES,
  deniedByDefaultSecurityAuditCapabilities,
  type SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-001: export is authorized by the distinct `audit.export` capability for
 * a stated purpose, bound to tenant and leaf-school scope, and denied by
 * default (role rank grants nothing). A denial is recorded and opaque.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';

function prismaMock() {
  return {
    audit_exceptional_grants: { findFirst: jest.fn().mockResolvedValue(null) },
    audit_disclosure_receipts: {
      create: jest.fn().mockResolvedValue({ id: 'r-1' }),
    },
  };
}

const adminReq = () => ({
  user: { sub: 'admin-1', tenant_id: TENANT },
  userRoles: ['admin', 'owner'],
  organizationScope: { tenantWide: true, organizationIds: [] },
  headers: {},
});

describe('FR-001 audit evidence export authorization', () => {
  it('denies a tenant owner/admin by default: role rank grants no export capability', async () => {
    const prisma = prismaMock();
    const err = await resolveSecurityAuditActor(
      prisma as unknown as PrismaService,
      deniedByDefaultSecurityAuditCapabilities,
      adminReq(),
      {
        operation: 'EXPORT',
        capability: SECURITY_AUDIT_CAPABILITIES.EXPORT,
        route: 'POST /audit-logs/exports',
        purpose: 'LEGAL_HOLD',
      },
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(403);
    expect((err as HttpException).getResponse()).toMatchObject({
      code: 'AUDIT.EXPORT.NOT_AUTHORIZED',
    });
    expect(prisma.audit_disclosure_receipts.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          kind: 'DENIED',
          tenant_id: TENANT,
          purpose: 'LEGAL_HOLD',
        }),
      }),
    );
  });

  it('binds an allowed export to the session tenant, never a body tenant', async () => {
    const prisma = prismaMock();
    const granting: SecurityAuditCapabilitySource = { holds: () => true };
    const actor = await resolveSecurityAuditActor(
      prisma as unknown as PrismaService,
      granting,
      adminReq(),
      {
        operation: 'EXPORT',
        capability: SECURITY_AUDIT_CAPABILITIES.EXPORT,
        requestedTenantId: '99999999-9999-4999-8999-999999999999',
        route: 'POST /audit-logs/exports',
      },
    );
    expect(actor).toMatchObject({
      tenantId: TENANT,
      userId: 'admin-1',
      support: false,
      grantId: null,
    });
    expect(prisma.audit_exceptional_grants.findFirst).not.toHaveBeenCalled();
  });
});
