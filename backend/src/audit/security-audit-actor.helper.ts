import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorRoleRows,
  scopeFromRoleRows,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { normalizeRole } from '../auth/app-roles';
import { adoptCarriedSnapshot } from '../auth/request-authorization-snapshot.helper';
import {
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
  findUsableExceptionalGrant,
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
 * Resolves the authorized actor of an export/verify operation. A tenant
 * principal acts only in its session tenant (a body/query tenant is ignored);
 * a support principal names the target tenant and must hold an active
 * exceptional grant for it, which is tenant-wide. Denial is identity-opaque.
 * With a stored-grant source an export reaches only the acting school of the
 * grant, and a support session is refused before any grant is read.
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
    actingSchoolId?: string | null;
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
  const actingSchoolId =
    input.actingSchoolId !== undefined
      ? input.actingSchoolId
      : (adoptCarriedSnapshot(req)?.leafSchoolId ?? null);
  const question = {
    tenantId: principal.tenantId ?? '',
    userId: principal.userId,
    sessionId: req.user?.sessionId ?? null,
    actingSchoolId,
  };
  const schools =
    byGrant && !support && principal.tenantId
      ? await capabilities.exportSchools!(question)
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
    revalidateInWrite: byGrant
      ? async (organizationId, tx) => {
          const db = tx as PrismaService;
          const held = support
            ? null
            : await capabilities.exportSchools!(question, db);
          const still = held
            ? held.length > 0
            : !!(await findUsableExceptionalGrant(
                db,
                tenantId,
                principal.userId,
                new Date(),
              ));
          if (!still) throw auditDisclosureDenied();
          if (held) assertHeld(held, organizationId);
        }
      : undefined,
    revalidate: async (organizationId) => {
      // A stored grant and its second factor are read again.
      if (schools) {
        const held = await capabilities.exportSchools!(question);
        if (held.length === 0) throw auditDisclosureDenied();
        assertHeld(held, organizationId);
        return;
      }
      const now = support
        ? req
        : await currentRequest(prisma, capabilities, req, {
            tenantId,
            userId: principal.userId,
            capability: input.capability,
          });
      assertAuditExportScope(
        await resolveSecurityAuditActor(prisma, capabilities, now, {
          ...input,
          actingSchoolId,
        }),
        organizationId,
      );
    },
  };
}

/** Not-found for a school outside the ones the grant still names. */
function assertHeld(held: string[], organizationId: string | null): void {
  assertAuditExportScope(
    {
      tenantId: '',
      userId: '',
      support: false,
      grantId: null,
      correlationId: null,
      organizationScope: { tenantWide: false, organizationIds: held },
    },
    organizationId,
  );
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
