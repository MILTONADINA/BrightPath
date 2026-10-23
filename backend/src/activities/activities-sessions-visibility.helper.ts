import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { ACTIVITIES_OPERATOR_ROLES } from './activities-access';
import { sessionScopeWhere } from './activities-scope.helper';

/**
 * Tenant + school predicate of the session list. RBAC.md grants no student (or
 * guardian) a session-listing capability and states that omission never widens
 * authority, so only operator-role rows authorize the read: a caller whose
 * rows are all non-operator answers 403 here even if a route's role list is
 * ever widened by mistake.
 */
export async function resolveSessionReadWhere(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
): Promise<Prisma.activity_sessionsWhereInput> {
  const rows = await resolveActorRoleRows(prisma, tenantId, actorUserId);
  const operatorRows = roleRowsAuthorizingCapabilities(
    rows,
    ACTIVITIES_OPERATOR_ROLES,
  );
  if (operatorRows.length === 0) {
    throw new ForbiddenException(
      'No role row authorizes this organization-scoped operation',
    );
  }
  return sessionScopeWhere(scopeFromRoleRows(operatorRows));
}
