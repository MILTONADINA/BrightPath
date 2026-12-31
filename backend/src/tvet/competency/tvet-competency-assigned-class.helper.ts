import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencySchool } from './tvet-competency-scope';

/**
 * INV-AUTHZ-599: an assessor records outcomes only for a learner currently
 * enrolled in a class assigned to them: its class teacher, or a teacher of a
 * subject in it. No recorded assignment refuses.
 */
export async function assertTvetLearnerInAssignedClass(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  staff: { staffId: string; userId: string },
  studentId: string,
): Promise<void> {
  const enrolment = await prisma.student_enrollments.findFirst({
    where: {
      tenant_id: school.tenantId,
      student_id: studentId,
      status: 'enrolled',
      class_sections: {
        classes: {
          tenant_id: school.tenantId,
          organization_id: school.organizationId,
          OR: [
            { class_teacher_id: staff.staffId },
            {
              subject_assignments: {
                some: {
                  tenant_id: school.tenantId,
                  teacher_user_id: staff.userId,
                  is_active: true,
                },
              },
            },
            {
              staffSubjectAssignments: {
                some: {
                  tenant_id: school.tenantId,
                  staff_id: staff.staffId,
                },
              },
            },
          ],
        },
      },
    },
    select: { id: true },
  });
  if (!enrolment) {
    throw new ForbiddenException({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
      message: 'This learner is not in a class assigned to you',
    });
  }
}
