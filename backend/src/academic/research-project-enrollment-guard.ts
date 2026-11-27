import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Require an in-tenant program enrollment whose related student is still live.
 * Program-enrollment rows are retained as academic history after student
 * soft-delete; accepting one for a new/re-anchored project would assign fresh
 * work to a withdrawn student who no longer appears in active rosters.
 */
export async function assertLiveProgramEnrollment(
  prisma: PrismaService,
  tenantId: string,
  enrollmentId: string,
): Promise<{ organizationId: string }> {
  const enrollment = await prisma.student_program_enrollments.findFirst({
    where: {
      id: enrollmentId,
      tenant_id: tenantId,
      students: { deleted_at: null },
    },
    select: {
      id: true,
      students: { select: { organization_id: true } },
      programs: { select: { organization_id: true } },
    },
  });
  if (!enrollment) {
    throw new NotFoundException('Student program enrollment not found');
  }
  if (
    enrollment.students.organization_id !== enrollment.programs.organization_id
  ) {
    throw new BadRequestException(
      'Student and program enrollment must belong to the same school',
    );
  }
  return { organizationId: enrollment.programs.organization_id };
}
