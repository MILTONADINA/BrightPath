import { ForbiddenException } from '@nestjs/common';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { GradesService } from './grades.service';
import type { StudentGradesPageQuery } from './grades-student-pagination.helper';
import type { GradeReadCaller } from './grades-read-authorization.helper';

/** Keep the bridge-compatible query extraction out of the controller surface. */
export function getDetailedStudentGrades(
  service: Pick<GradesService, 'findByStudent'>,
  studentId: string,
  req: RoleScopedRequest,
) {
  const query = req.query ?? {};
  const termId = query.termId as string | undefined;
  const learnerOnly = query.learnerOnly === 'true';
  const page = query.page ? Number(query.page) : undefined;
  const limit = query.limit ? Number(query.limit) : undefined;
  const tenantId = requireTenantId(req.user.tenant_id);
  const pagination: StudentGradesPageQuery = { page, limit };
  const roles = req.authorizedRoles ?? req.userRoles;

  if (!roles?.length) {
    throw new ForbiddenException('Grade read roles required');
  }
  const caller: GradeReadCaller = {
    userId: requireActorId(req.user.sub),
    roles,
  };
  return service.findByStudent(
    studentId,
    tenantId,
    termId,
    learnerOnly,
    pagination,
    caller,
  );
}
