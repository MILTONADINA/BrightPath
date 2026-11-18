import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertAssessmentReadable } from '../assessments/assessment-read.helper';
import { assertHodDepartmentAuthority } from '../grades/hod-department-guard';

/** The authenticated route caller asking for a grade-release fan-out. */
export interface GradeReleaseCaller {
  userId: string;
  /** RolesGuard's authorizing roles; empty denies (fail closed). */
  roles: string[];
}

/** Server-derived labels for the release push; never caller-supplied text. */
export interface GradeReleaseLabels {
  assessmentName: string;
  courseName: string;
  className: string;
}

/**
 * R67: only a genuinely-released assessment in the caller's tenant may fire a
 * grade-release fan-out. Grade-release is TEACHER/HOD-reachable, so without this
 * a teacher could POST any in-tenant or still-unpublished assessmentId and blast
 * a false/premature "Grades Released" push to everyone holding a grade on it —
 * and the fan-out's idempotency guard would then let that malicious first send
 * SUPPRESS the legitimate release. is_published tracks the grades-workflow
 * release state (published/verified/released) in lock-step.
 *
 * SEC-F13: the caller must also be authorized over THIS assessment with the
 * same object check the grades workflow uses — school scope from the caller's
 * authorizing role rows, a plain teacher's class+subject teaching assignment,
 * and a HOD's department binding. The push text is derived from the record.
 */
export async function assertAssessmentReleasable(
  prisma: PrismaService,
  tenantId: string,
  assessmentId: string,
  caller: GradeReleaseCaller,
): Promise<GradeReleaseLabels> {
  if (!caller.userId || !caller.roles.length) {
    throw new ForbiddenException('No role authorizes this grade release');
  }
  const assessment = await prisma.assessments.findFirst({
    where: { id: assessmentId, tenant_id: tenantId },
    select: {
      id: true,
      is_published: true,
      name: true,
      courses: { select: { course_name: true } },
      classes: { select: { name: true } },
    },
  });
  if (!assessment) throw new NotFoundException('Assessment not found');
  // Org-scoped lookup + teacher assignment / HOD subject binding (404/403).
  await assertAssessmentReadable(prisma, assessmentId, tenantId, caller);
  await assertHodDepartmentAuthority(prisma, {
    userId: caller.userId,
    tenantId,
    assessmentId,
    roles: caller.roles,
  });
  if (!assessment.is_published) {
    throw new ForbiddenException(
      'Grades for this assessment have not been released',
    );
  }
  return {
    assessmentName: assessment.name,
    courseName: assessment.courses?.course_name ?? '',
    className: assessment.classes?.name ?? '',
  };
}
