import { type RoleScopedRequest } from '../auth/roles.guard';
import { getNamedOrganizationIds } from '../auth/authorization-snapshot.helper';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requestRoleScope } from '../common/request-identity';
import { requireActorId } from '../common/require-actor-id';

/** Who is calling an exam-slot / practice-result route, and for which schools. */
export interface ExamSlotCaller {
  actor: string;
  /** The schools of the rows that authorized THIS route (INV-TENANCY-034). */
  scope: ActorOrganizationScope;
  /** Schools the request names; RolesGuard already checked each one. */
  named: string[];
}

/** Read the caller off a RolesGuard-admitted request (controller line cap). */
export function examSlotCaller(req: RoleScopedRequest): ExamSlotCaller {
  return {
    actor: requireActorId(req.user?.sub),
    scope: requestRoleScope(req),
    named: getNamedOrganizationIds(req, []),
  };
}
