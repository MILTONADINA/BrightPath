import type { RoleScopedRequest } from '../auth/roles.guard';
import { assertIdentityCapability } from '../common/capabilities/identity.capabilities';
import { requireTenantId } from '../common/require-tenant-id';
import type { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAdmissionSet } from '../release-authority/staging-boot-policy.loader';
import { assertAccountInActorScope } from './identity-account-status-authority.helper';
import type { AccountStatusEdges } from './identity-account-status-edges.token';
import {
  accountNotFound,
  statusEdgeForbidden,
} from './identity-account-status-refusals.helper';
import {
  isAllowedStatusEdge,
  parseAccountStatus,
  type AccountStatus,
} from './identity-account-status.rules';
import {
  assertRequirementAdmitted,
  operationDisabled,
} from './identity-requirement-gate';

/** The verified caller of one status operation; never taken from a body. */
export interface AccountStatusCaller {
  tenantId: string;
  actorId: string;
  /** The session acts as somebody else; absent means it does not. */
  impersonated?: boolean;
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
    impersonated: Boolean(
      req.user?.actorSub || req.user?.impersonationSessionId,
    ),
  };
}

const PG_UUID = /^(\{?)((?:[0-9a-f]{4}-?){7}[0-9a-f]{4})(\}?)$/i;

/**
 * The one spelling of an id. PostgreSQL also reads a uuid in upper case, in
 * braces and with hyphens left out, so two spellings of one account must not
 * give two lock keys, two digests or two "different" people.
 */
export function uuidSpelling(value: string): string {
  const match = PG_UUID.exec(value);
  if (!match || match[1].length !== match[3].length) return value.toLowerCase();
  const hex = match[2].replace(/-/g, '').toLowerCase();
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * One answer for an unknown stored status, a change of the actor's own account
 * (nobody acts on themselves, on any edge) and an edge outside the table.
 * Returns the stored status the edge starts from.
 */
export function assertStatusEdge(
  actorIsSubject: boolean,
  stored: string | null,
  to: AccountStatus,
  edges: AccountStatusEdges,
): AccountStatus {
  const from = parseAccountStatus(stored);
  if (!from || actorIsSubject || !isAllowedStatusEdge(from, to, edges)) {
    throw statusEdgeForbidden();
  }
  return from;
}

/**
 * The read-only refusals of the routed operation. The stored id is compared,
 * not the path text, and an account outside the actor's school scope answers
 * like an unknown one.
 */
async function assertStatusChangeAdmissible(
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
  const actorId = uuidSpelling(caller.actorId);
  await assertAccountInActorScope(prisma, caller.tenantId, actorId, profile.id);
  const actorIsSubject = actorId === uuidSpelling(profile.id);
  assertStatusEdge(actorIsSubject, profile.status, to, edges);
}

/**
 * The routed operation. The route publishes no success contract yet, so an
 * allowed edge stays disabled and unwritten here; applyStatusTransition
 * performs it (AC11).
 */
export async function refuseRoutedStatusChange(
  ...args: Parameters<typeof assertStatusChangeAdmissible>
): Promise<never> {
  await assertStatusChangeAdmissible(...args);
  throw operationDisabled();
}
