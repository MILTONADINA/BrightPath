import { ForbiddenException } from '@nestjs/common';
import { APP_ROLES } from '../auth/app-roles';
import {
  roleRowsAuthorizingCapabilities,
  resolveActorRoleRows,
  type ActorRoleRow,
  type UserRoleScopeReader,
} from '../common/organization-scope.helper';

/** Roles that may enter the user/role administration workflow. */
export const USER_ROLE_ADMINISTRATION_ROLES = [
  APP_ROLES.PLATFORM_ADMIN,
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.OWNER,
  APP_ROLES.ORG_ADMIN,
] as const;

/**
 * Resolve only the rows that authorize user/role administration.
 *
 * INV-TENANCY-002 requires the capability and organization to come from the
 * same row. Reading every role row would let ADMIN@school-A borrow the school
 * id from TEACHER@school-B and administer B.
 */
export async function resolveUserRoleAdminRows(
  prisma: UserRoleScopeReader,
  tenantId: string,
  actorUserId: string,
): Promise<ActorRoleRow[]> {
  const rows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, actorUserId),
    USER_ROLE_ADMINISTRATION_ROLES,
  );
  if (rows.length === 0) {
    throw new ForbiddenException(
      'No role row authorizes user administration in this organization',
    );
  }
  return rows;
}
