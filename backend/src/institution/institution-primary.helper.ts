import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireStudentId } from './require-student-id.util';
import { PrimaryService } from './services/primary.service';

/** Keep the object-scope requirement adjacent to the service invocation. */
export function getScopedKcpeProgress(
  service: PrimaryService,
  req: AuthenticatedRequest,
  studentId?: string,
) {
  requireStudentId(req.authorizedRoles ?? req.userRoles, studentId);
  return service.getProgress(req.user.sub, studentId);
}
