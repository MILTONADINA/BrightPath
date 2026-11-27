import type { RoleScopedRequest } from '../auth/roles.guard';
import type { GradeReadCaller } from './grades-read-authorization.helper';
import { isLearnerOnly } from './grades-learner-visibility.helper';

export function gradeRouteRoles(req: RoleScopedRequest): string[] {
  return req.authorizedRoles ?? req.userRoles ?? [];
}

export function gradeRouteCaller(req: RoleScopedRequest): GradeReadCaller {
  return { userId: req.user.sub, roles: gradeRouteRoles(req) };
}

export function learnerOnlyGradeRoute(req: RoleScopedRequest): boolean {
  return isLearnerOnly(gradeRouteRoles(req));
}
