import { ForbiddenException, type Logger } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  getNamedOrganizationIds,
  getSuppliedTenantClaim,
  opaqueRef,
  resolveNamedOrganizations,
} from '../authorization-snapshot.helper';
import type { RoleScopedRequest } from '../roles.guard';

/**
 * Request-boundary checks SchoolCapabilityGuard keeps from RolesGuard
 * (INV-TENANCY-002, ADR-006):
 *  - a client-SUPPLIED tenant (header/query/body) that differs from the
 *    session tenant is refused (spoof detection; never used as the tenant).
 *    School grants are tenant-scoped, so no cross-tenant resource target is
 *    ever admitted here;
 *  - every school the request names must be one of the granted leaf schools
 *    (a grant in one school never authorizes a sibling). A named id that is
 *    not an organization or school of this tenant is not a claim.
 */
type ScopeRequest = Pick<
  RoleScopedRequest,
  'headers' | 'query' | 'body' | 'params'
>;
type OrganizationReader = Pick<PrismaService, 'organizations' | 'schools'>;

export function assertNoSuppliedTenantMismatch(
  req: ScopeRequest,
  tenantId: string,
  principalId: string,
  logger: Pick<Logger, 'warn'>,
): void {
  const claim = getSuppliedTenantClaim(req as RoleScopedRequest);
  if (!claim || claim.value === tenantId) return;
  logger.warn(
    `Tenant context mismatch: principal=${opaqueRef(principalId)}, source=${claim.source}`,
  );
  throw new ForbiddenException('Tenant context mismatch');
}

export async function assertNamedSchoolsGranted(
  prisma: OrganizationReader,
  req: ScopeRequest,
  input: {
    tenantId: string;
    principalId: string;
    grantedSchools: readonly string[];
    relationshipAuthorizedParams: readonly string[];
  },
  logger: Pick<Logger, 'warn'>,
): Promise<void> {
  const granted = new Set(input.grantedSchools);
  const uncovered = getNamedOrganizationIds(
    req as RoleScopedRequest,
    input.relationshipAuthorizedParams,
  ).filter((id) => !granted.has(id));
  if (uncovered.length === 0) return;
  const resolved = await resolveNamedOrganizations(
    prisma,
    input.tenantId,
    uncovered,
  );
  const foreign = resolved.filter((id) => !granted.has(id));
  if (foreign.length === 0) return;
  logger.warn(
    `Organization scope mismatch: principal=${opaqueRef(input.principalId)}, ` +
      `requested=${foreign.length}, denial=NO_LIVE_GRANT`,
  );
  throw new ForbiddenException(
    'Your role is not scoped to that school; a grant for one school does not authorize another',
  );
}
