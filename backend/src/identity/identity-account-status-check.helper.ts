import type { RoleScopedRequest } from '../auth/roles.guard';
import { assertIdentityCapability } from '../common/capabilities/identity.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireTenantId } from '../common/require-tenant-id';
import type { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAdmissionSet } from '../release-authority/staging-boot-policy.loader';
import type { AccountStatusEdges } from './identity-account-status-edges.token';
import {
  isAllowedStatusEdge,
  isSelfReactivationForbidden,
  parseAccountStatus,
  type AccountStatus,
} from './identity-account-status.rules';
import { assertRequirementAdmitted } from './identity-requirement-gate';

/** The verified caller of one status operation; never taken from a body. */
export interface AccountStatusCaller {
  tenantId: string;
  actorId: string;
}

/** Release gate, capability, tenant and actor, in that order. */
export function resolveStatusCaller(
  req: RoleScopedRequest,
  release: ReleaseAdmissionSet,
  actorOf: () => string,
): AccountStatusCaller {
  assertRequirementAdmitted(
    'BP-ACCOUNT-STATUS-001',
    release.admitted,
    release.cellOverrides,
  );
  assertIdentityCapability(
    req.authorizedRoles ?? [],
    'account.status.transition',
  );
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: actorOf(),
  };
}

/** Spec "API Requirements": 404 uniform for an id outside the caller's scope. */
export const accountNotFound = () =>
  new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Account not found.');

export const statusEdgeForbidden = () =>
  new DomainException(
    ErrorCode.IDENTITY_STATUS_EDGE_FORBIDDEN,
    'This status change is not allowed.',
  );

/**
 * One answer for an unknown stored status, a forbidden self-reactivation and
 * an edge outside the table. Returns the stored status the edge starts from.
 */
export function assertStatusEdge(
  actorIsSubject: boolean,
  stored: string | null,
  to: AccountStatus,
  edges: AccountStatusEdges,
): AccountStatus {
  const from = parseAccountStatus(stored);
  if (
    !from ||
    isSelfReactivationForbidden(actorIsSubject, from, to) ||
    !isAllowedStatusEdge(from, to, edges)
  ) {
    throw statusEdgeForbidden();
  }
  return from;
}

/**
 * The read-only refusals of the routed operation. The stored id is compared,
 * not the path text: PostgreSQL matches a uuid in any letter case, so the raw
 * path parameter would let an account pass as somebody else.
 */
export async function assertStatusChangeAdmissible(
  prisma: PrismaService,
  caller: AccountStatusCaller,
  principalId: string,
  to: AccountStatus,
  edges: AccountStatusEdges,
): Promise<void> {
  const profile = await prisma.profiles.findFirst({
    where: { id: principalId, tenant_id: caller.tenantId },
    select: { id: true, status: true },
  });
  if (!profile) throw accountNotFound();
  const actorIsSubject =
    caller.actorId.toLowerCase() === profile.id.toLowerCase();
  assertStatusEdge(actorIsSubject, profile.status, to, edges);
}
