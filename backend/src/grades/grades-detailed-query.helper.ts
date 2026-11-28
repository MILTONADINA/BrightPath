import { ForbiddenException } from '@nestjs/common';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { GradesService } from './grades.service';
import type { StudentGradesPageQuery } from './grades-student-pagination.helper';
import type { GradeReadCaller } from './grades-read-authorization.helper';
import type { StudentGradesDetailedQueryDto } from './dto/student-grades-detailed-query.dto';

/** Map the validated query DTO onto the service call, off the controller surface. */
export function getDetailedStudentGrades(
  service: Pick<GradesService, 'findByStudent'>,
  studentId: string,
  query: StudentGradesDetailedQueryDto,
  req: RoleScopedRequest,
) {
  const learnerOnly = query.learnerOnly === 'true';
  const tenantId = requireTenantId(req.user.tenant_id);
  const pagination: StudentGradesPageQuery = {
    page: query.page,
    limit: query.limit,
  };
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
    query.termId,
    learnerOnly,
    pagination,
    caller,
  );
}
