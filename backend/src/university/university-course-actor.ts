import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import type { CourseActor } from './university-course-writer.helper';

/** The caller and the schools the course duty guard scoped the request to. */
export const courseActorOf = (req: RoleScopedRequest): CourseActor => ({
  tenantId: requestTenantId(req),
  userId: requestGrantPrincipalId(req),
  schools: req.organizationScope?.organizationIds ?? [],
});
