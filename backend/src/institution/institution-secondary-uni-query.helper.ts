import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SecondaryService } from './services/secondary.service';

/** Forward the bounded university-application query with caller role context. */
export function listUniApps(
  service: Pick<SecondaryService, 'getUniversityApplications'>,
  req: AuthenticatedRequest,
  studentId?: string,
  status?: string,
) {
  return service.getUniversityApplications(
    req.user.sub,
    studentId,
    status,
    req.authorizedRoles ?? req.userRoles,
  );
}
