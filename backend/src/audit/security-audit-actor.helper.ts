import { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorRoleRows,
  scopeFromRoleRows,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { normalizeRole } from '../auth/app-roles';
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
import {
  assertAuditExportScope,
  type AuditExportActor,
} from './audit-export.helper';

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
  const tenantId = targetTenantId as string;
  return {
    tenantId,
    userId: principal.userId,
    support,
    grantId: decision.grantId,
    organizationScope: support
      ? { tenantWide: true, organizationIds: [] }
      : (req.organizationScope ?? { tenantWide: false, organizationIds: [] }),
    correlationId: auditCorrelationId(req),
    // A support grant is read again by the decision itself; a tenant caller's
    // roles and schools came with the request, so they are read again here.
    revalidate: async (organizationId) => {
      const now = support
        ? req
        : await currentRequest(prisma, capabilities, req, {
            tenantId,
            userId: principal.userId,
            capability: input.capability,
          });
      assertAuditExportScope(
        await resolveSecurityAuditActor(prisma, capabilities, now, input),
        organizationId,
      );
    },
  };
}

/** The request as it would read now, with only the rows holding `capability`. */
async function currentRequest(
  prisma: PrismaService,
  capabilities: SecurityAuditCapabilitySource,
  req: SecurityAuditRequest,
  caller: {
    tenantId: string;
    userId: string;
    capability: SecurityAuditCapability;
  },
): Promise<SecurityAuditRequest> {
  const held = (
    await resolveActorRoleRows(prisma, caller.tenantId, caller.userId)
  ).filter((row) =>
    capabilities.holds(
      [normalizeRole(row.role) ?? row.role],
      caller.capability,
    ),
  );
  return {
    user: req.user,
    headers: req.headers,
    userRoles: held.map((row) => normalizeRole(row.role) ?? row.role),
    organizationScope: scopeFromRoleRows(held),
  };
}
