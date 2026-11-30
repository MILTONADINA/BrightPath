import type { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { gradeRouteCaller } from './grades-route-caller.helper';
import { assertStudentGradeAccessScoped } from './grades-read-authorization.helper';

/**
 * The school whose effective grade ladder a request reads (ADR-006,
 * CTO-GRADE-SCALE-SCOPE-002).
 *
 * With `studentId`, the learner's own school, after the learner-read authority
 * check (a denied learner throws from that helper and no scale is read).
 * Without it, the caller's single school; a tenant-wide caller, a caller with
 * several schools, or one with no scope gets `null` (tenant-wide systems only).
 */
export async function effectiveScaleSchool(
  prisma: PrismaService,
  tenantId: string,
  req: RoleScopedRequest,
  studentId?: string,
): Promise<string | null> {
  if (studentId) {
    const { organizationId } = await assertStudentGradeAccessScoped(
      prisma,
      tenantId,
      studentId,
      gradeRouteCaller(req),
    );
    return organizationId;
  }
  const scope = req.organizationScope;
  if (scope && !scope.tenantWide && scope.organizationIds.length === 1) {
    return scope.organizationIds[0];
  }
  return null;
}
