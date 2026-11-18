import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type {
  SecurityAuditCapability,
  SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import {
  auditCorrelationId,
  auditPrincipalFromRequest,
  authorizeAuditDisclosure,
  type AuditRequestLike,
} from './audit-disclosure.helper';
import { isSupportPrincipal } from '../common/graph-security-audit-policy-helper';
import type { AuditExportActor } from './audit-export.helper';

export type SecurityAuditRequest = AuditRequestLike & {
  organizationScope?: ActorOrganizationScope;
};

/**
 * Resolves the authorized actor of an export/verify operation. A tenant
 * principal acts only in its session tenant (a body/query tenant is ignored);
 * a support principal names the target tenant and must hold an active
 * exceptional grant for it, which is tenant-wide. Denial is identity-opaque.
 */
export async function resolveSecurityAuditActor(
  prisma: PrismaService,
  capabilities: SecurityAuditCapabilitySource,
  req: SecurityAuditRequest,
  input: {
    operation: 'EXPORT' | 'VERIFY';
    capability: SecurityAuditCapability;
    requestedTenantId?: string;
    route: string;
    purpose?: string | null;
  },
): Promise<AuditExportActor> {
  const principal = auditPrincipalFromRequest(req);
  const support = isSupportPrincipal(principal);
  const targetTenantId = support
    ? (input.requestedTenantId ?? null)
    : principal.tenantId;
  const decision = await authorizeAuditDisclosure(prisma, capabilities, {
    req,
    operation: input.operation,
    capability: input.capability,
    targetTenantId,
    route: input.route,
    purpose: input.purpose ?? null,
  });
  return {
    tenantId: targetTenantId as string,
    userId: principal.userId,
    support,
    grantId: decision.grantId,
    organizationScope: support
      ? { tenantWide: true, organizationIds: [] }
      : (req.organizationScope ?? { tenantWide: false, organizationIds: [] }),
    correlationId: auditCorrelationId(req),
  };
}
