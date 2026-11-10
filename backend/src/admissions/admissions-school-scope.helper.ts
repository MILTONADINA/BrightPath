import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeCoversOrganization,
  scopeFromRoleRows,
  UserRoleScopeReader,
} from '../common/organization-scope.helper';
import { UserRole } from '../auth/roles.decorator';

/**
 * ADR-006 school scope for admissions writes (FR-018). The caller's authority is
 * read from their own user_roles rows in the request tenant, row by row, and only
 * rows whose role authorizes the admissions capability count. A school is in scope
 * only when one of those rows names it (or a tenant-wide row covers it). The
 * body `organization_id` is a selector that must fall inside that scope; it never
 * grants anything by itself, and every query that follows still predicates the
 * row's own tenant and school.
 *
 * Every denial (no authorizing row, foreign tenant, foreign school) throws the
 * caller's own not-found error, so the response body is the same as for an
 * unknown id.
 */
export const ADMISSIONS_SCHOOL_ROLES = [
  UserRole.ADMIN,
  UserRole.REGISTRAR,
] as const;

/** The one not-found error an admissions resource answers, whatever the cause. */
export function admissionsNotFound(message: string): DomainException {
  return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, message);
}

export async function assertAdmissionsSchoolScope(
  prisma: UserRoleScopeReader,
  tenantId: string,
  actorId: string,
  organizationId: string,
  notFoundMessage: string,
): Promise<void> {
  const rows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, actorId),
    ADMISSIONS_SCHOOL_ROLES,
  );
  const covered =
    rows.length > 0 &&
    scopeCoversOrganization(scopeFromRoleRows(rows), organizationId);
  if (!covered) throw admissionsNotFound(notFoundMessage);
}
