import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import type { CourseActor } from './university-course-writer.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';

/** The caller and the schools the course duty guard scoped the request to. */
export const courseActorOf = (req: RoleScopedRequest): CourseActor => ({
  tenantId: requestTenantId(req),
  userId: requestGrantPrincipalId(req),
  schools: req.organizationScope?.organizationIds ?? [],
});

/** The grant guard supplies an explicit set of schools, never tenant-wide scope. */
export function structureContext(
  req: RoleScopedRequest,
): UniversityAuthorizationContext {
  const { tenantId, userId, schools } = courseActorOf(req);
  return {
    tenantId,
    userId,
    roleRows: [],
    organizationScope: { tenantWide: false, organizationIds: [...schools] },
  };
}
