import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorRoleRows,
  scopeFromRoleRows,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { normalizeRole } from '../auth/app-roles';
import { adoptCarriedSnapshot } from '../auth/request-authorization-snapshot.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import {
  deniedByDefaultSecurityAuditCapabilities,
  SECURITY_AUDIT_CAPABILITIES,
  type SecurityAuditCapability,
  type SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import { isImpersonatedRequest } from '../common/request-identity';
import {
  auditCorrelationId,
  auditDisclosureDenied,
  auditPrincipalFromRequest,
  authorizeAuditDisclosure,
  writeAuditDisclosureReceipt,
  type AuditRequestLike,
} from './audit-disclosure.helper';
import { isSupportPrincipal } from '../common/graph-security-audit-policy-helper';
import {
  assertAuditExportScope,
  type AuditExportActor,
} from './audit-export.helper';

const logger = new Logger('AuditDisclosure');

export type SecurityAuditRequest = AuditRequestLike & {
  organizationScope?: ActorOrganizationScope;
};

/**
 * The production source: no role holds anything, and `audit.export` is answered
 * by the one school-capability reader over the grant store (feature 30 FR-072).
 */
export function storedSecurityAuditCapabilities(
  prisma: PrismaService,
): SecurityAuditCapabilitySource {
  return {
    holds: (roles, capability) =>
      deniedByDefaultSecurityAuditCapabilities.holds(roles, capability),
    exportSchools: (tenantId, userId, secondFactorVerified) =>
      schoolsHolding(
        tenantId,
        userId,
        SECURITY_AUDIT_CAPABILITIES.EXPORT,
        new Date(),
        prisma,
        secondFactorVerified,
      ),
  };
}

/**
 * Resolves the authorized actor of an export/verify operation. A tenant
 * principal acts only in its session tenant (a body/query tenant is ignored);
 * a support principal names the target tenant and must hold an active
 * exceptional grant for it, which is tenant-wide. Denial is identity-opaque.
 * With a stored-grant source an export reaches only the schools of the grant,
 * and an impersonated session is refused before any grant is read.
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
    /** Carried into revalidation; read from the request snapshot otherwise. */
    secondFactorVerified?: boolean;
  },
): Promise<AuditExportActor> {
  const principal = auditPrincipalFromRequest(req);
  const support = isSupportPrincipal(principal);
  const targetTenantId = support
    ? (input.requestedTenantId ?? null)
    : principal.tenantId;
  const byGrant =
    input.capability === SECURITY_AUDIT_CAPABILITIES.EXPORT &&
    capabilities.exportSchools !== undefined;
  if (byGrant && isImpersonatedRequest(req)) {
    if (principal.tenantId) {
      await writeAuditDisclosureReceipt(prisma, {
        tenantId: principal.tenantId,
        actorId: principal.userId,
        support: true,
        kind: 'DENIED',
        route: input.route,
        purpose: input.purpose ?? null,
        correlationId: auditCorrelationId(req),
      }).catch(() =>
        logger.error('audit.disclosure.denied receipt not persisted'),
      );
    }
    throw auditDisclosureDenied();
  }
  const secondFactorVerified =
    input.secondFactorVerified ??
    adoptCarriedSnapshot(req)?.mfa.sessionProven === true;
  const schools =
    byGrant && !support && principal.tenantId
      ? await capabilities.exportSchools!(
          principal.tenantId,
          principal.userId,
          secondFactorVerified,
        )
      : null;
  const decider: SecurityAuditCapabilitySource = schools
    ? { holds: () => schools.length > 0 }
    : capabilities;
  const decision = await authorizeAuditDisclosure(prisma, decider, {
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
      : schools
        ? { tenantWide: false, organizationIds: schools }
        : (req.organizationScope ?? {
            tenantWide: false,
            organizationIds: [],
          }),
    correlationId: auditCorrelationId(req),
    // A support grant is read again by the decision itself; a tenant caller's
    // roles and schools came with the request, so they are read again here.
    revalidate: async (organizationId) => {
      // A support or stored grant is read again by the decision itself.
      const now =
        support || byGrant
          ? req
          : await currentRequest(prisma, capabilities, req, {
              tenantId,
              userId: principal.userId,
              capability: input.capability,
            });
      assertAuditExportScope(
        await resolveSecurityAuditActor(prisma, capabilities, now, {
          ...input,
          secondFactorVerified,
        }),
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
