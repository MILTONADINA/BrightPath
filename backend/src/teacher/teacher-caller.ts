import type {
  ActorOrganizationScope,
  ActorRoleRow,
} from '../common/organization-scope.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';

/**
 * Caller identity for object-level (teaching-assignment / class-membership)
 * authorization on teacher read endpoints. Threaded from the controller
 * (req.user.sub + RolesGuard's route-authorizing rows) so the service can gate a plain TEACHER to the
 * classes/subjects they actually teach (cross-class IDOR). Privileged roles
 * (admin/principal/HOD/exam_officer/…) bypass inside the assertion helpers.
 *
 * `undefined` means "internal caller, already authorized" — the gate is skipped.
 */
export interface TeacherCaller {
  userId: string;
  roles?: string[];
  /** Route-authorizing rows, still paired to the school that granted them. */
  roleRows?: ActorRoleRow[];
  organizationScope?: ActorOrganizationScope;
}

/** Preserve RolesGuard's route-specific role rows at the service boundary. */
export function teacherCallerFromRequest(
  req: RoleScopedRequest,
): TeacherCaller {
  const caller: TeacherCaller = {
    userId: req.user.sub,
    // Never consume the caller's unrelated assigned roles at an object-policy
    // boundary. RolesGuard has already reduced this to the capabilities that
    // authorized the concrete route.
    roles: req.authorizedRoles ?? [],
  };
  if (req.authorizedRoleRows) caller.roleRows = req.authorizedRoleRows;
  if (req.organizationScope) caller.organizationScope = req.organizationScope;
  return caller;
}
