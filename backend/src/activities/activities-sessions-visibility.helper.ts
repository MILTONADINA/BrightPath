import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ActorOrganizationScope,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeCoversOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { ACTIVITIES_OPERATOR_ROLES } from './activities-access';
import { sessionScopeWhere } from './activities-scope.helper';

export interface SessionReadScope {
  /** Tenant + school predicate over every row the caller may read. */
  where: Prisma.activity_sessionsWhereInput;
  /** Schools where the caller is staff; null when the caller is not. */
  rosterScope: ActorOrganizationScope | null;
}

/**
 * Read scope of the session list. Students may read sessions of their school,
 * but only staff rows may see WHO attended: the per-student roster is withheld
 * from a caller whose authority in the session's school is not an operator
 * role, so a student never sees classmates' attendance.
 */
export async function resolveSessionReadScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  readRoles: readonly string[],
): Promise<SessionReadScope> {
  const rows = await resolveActorRoleRows(prisma, tenantId, actorUserId);
  const readRows = roleRowsAuthorizingCapabilities(rows, readRoles);
  if (readRows.length === 0) {
    throw new ForbiddenException(
      'No role row authorizes this organization-scoped operation',
    );
  }
  const staffRows = roleRowsAuthorizingCapabilities(
    rows,
    ACTIVITIES_OPERATOR_ROLES,
  );
  return {
    where: sessionScopeWhere(scopeFromRoleRows(readRows)),
    rosterScope: staffRows.length ? scopeFromRoleRows(staffRows) : null,
  };
}

/** Whether the caller may see the attendance roster of this session row. */
export function canSeeRoster(
  rosterScope: ActorOrganizationScope | null,
  row: { extra_curricular_activities: { organization_id: string } },
): boolean {
  return (
    rosterScope !== null &&
    scopeCoversOrganization(
      rosterScope,
      row.extra_curricular_activities.organization_id,
    )
  );
}
