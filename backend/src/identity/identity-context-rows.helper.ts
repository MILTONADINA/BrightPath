import { currentSchoolGrantRead } from '../auth/role-grants/current-school-role-grants.helper';
import type { SchoolCapabilityClient } from '../auth/role-grants/school-capability-grants.helper';
import {
  resolveActorRoleRows,
  type ActorRoleRow,
  type UserRoleScopeReader,
} from '../common/organization-scope.helper';
import { isImpersonatedRequest } from '../common/request-identity';
import {
  contextDenied,
  contextsFromRoleRows,
  pageContexts,
} from './identity-contexts.helper';
import type {
  IdentityContextListDto,
  IdentityContextListQueryDto,
} from './dto/identity-account.dto';

/**
 * FR-015 (BP-ACCOUNT-MULTITENANT-001): the live rows a principal's contexts
 * are derived from. Two sources, both read fresh for THIS request and both
 * predicated on the session tenant:
 *  - its user_roles label rows (unchanged; never dropped);
 *  - its CURRENT school role grants (OWNER-GRANT-001), read through the same
 *    grant-store helper SchoolCapabilityGuard uses: ACTIVE, effective now,
 *    unrevoked, SCHOOL scope at an active leaf school of the session tenant.
 * An invited, grant-only school administrator (no user_roles label) therefore
 * gets its granted school as a context. Grants are never read for an
 * impersonated subject (same rule as SchoolCapabilityGuard): an impersonated
 * request lists the label rows only.
 *
 * Each grant row of a read that hit its row cap is true, but the rows are not
 * the principal's complete set (revocations are filtered after the cap).
 * Selecting one context only asks "is THIS context live", so it may use them;
 * the context LIST claims completeness and refuses such a read instead.
 */

type ContextRowRequest = Parameters<typeof isImpersonatedRequest>[0];

interface ContextRowsRead {
  readonly rows: ActorRoleRow[];
  readonly complete: boolean;
}

async function readIdentityContextRows(
  prisma: UserRoleScopeReader & SchoolCapabilityClient,
  tenantId: string,
  principalId: string,
  req: ContextRowRequest,
): Promise<ContextRowsRead> {
  const labels = await resolveActorRoleRows(prisma, tenantId, principalId);
  if (isImpersonatedRequest(req)) return { rows: labels, complete: true };
  const read = await currentSchoolGrantRead(prisma, tenantId, principalId);
  const seen = new Set<string>();
  const granted: ActorRoleRow[] = [];
  for (const grant of read.rows) {
    const key = `${grant.role}\u0000${grant.organizationId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    granted.push({ role: grant.role, organization_id: grant.organizationId });
  }
  return { rows: [...labels, ...granted], complete: read.complete };
}

/** The live context rows, for a per-context (select) decision. */
export async function resolveIdentityContextRows(
  prisma: UserRoleScopeReader & SchoolCapabilityClient,
  tenantId: string,
  principalId: string,
  req: ContextRowRequest,
): Promise<ActorRoleRow[]> {
  return (await readIdentityContextRows(prisma, tenantId, principalId, req))
    .rows;
}

/** The COMPLETE live context rows (the list); an incomplete read is refused. */
export async function resolveCompleteIdentityContextRows(
  prisma: UserRoleScopeReader & SchoolCapabilityClient,
  tenantId: string,
  principalId: string,
  req: ContextRowRequest,
): Promise<ActorRoleRow[]> {
  const read = await readIdentityContextRows(
    prisma,
    tenantId,
    principalId,
    req,
  );
  if (!read.complete) throw contextDenied();
  return read.rows;
}

/** One page of the principal's COMPLETE live contexts (GET identity/contexts). */
export async function listContextPage(
  prisma: UserRoleScopeReader & SchoolCapabilityClient,
  tenantId: string,
  principalId: string,
  req: ContextRowRequest,
  query: IdentityContextListQueryDto,
): Promise<IdentityContextListDto> {
  const rows = await resolveCompleteIdentityContextRows(
    prisma,
    tenantId,
    principalId,
    req,
  );
  return pageContexts(contextsFromRoleRows(tenantId, rows), query);
}
