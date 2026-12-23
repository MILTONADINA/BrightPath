/**
 * The learner behind an allocation (feature 06 FR-015): an active programme
 * enrolment of a live learner of the hostel's school, with the learner row
 * locked so a withdrawal cannot race the write.
 */
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockLiveBoardingStudent } from '../boarding/boarding-student-lock.helper';

/**
 * The learner of an allocation's programme enrolment, whatever their state:
 * an issued invoice stays theirs after withdrawal.
 */
export async function allocationStudent(
  tx: Pick<Prisma.TransactionClient, 'student_program_enrollments'>,
  tenantId: string,
  enrolmentId: string,
): Promise<string> {
  const enrolment = await tx.student_program_enrollments.findFirst({
    where: { id: enrolmentId, tenant_id: tenantId },
    select: { student_id: true },
  });
  if (!enrolment) {
    throw new NotFoundException('Programme enrolment not found');
  }
  return enrolment.student_id;
}

export async function lockActiveLearner(
  tx: Prisma.TransactionClient,
  tenantId: string,
  schoolId: string,
  enrolmentId: string,
): Promise<{ studentId: string }> {
  const enrolment = await tx.student_program_enrollments.findFirst({
    where: {
      id: enrolmentId,
      tenant_id: tenantId,
      status: 'active',
      students: {
        tenant_id: tenantId,
        organization_id: schoolId,
        deleted_at: null,
      },
    },
    select: { student_id: true },
  });
  if (!enrolment) {
    throw new NotFoundException('Programme enrolment not found');
  }
  await lockLiveBoardingStudent(tx, enrolment.student_id, tenantId, {
    tenantWide: false,
    organizationIds: [schoolId],
  });
  return { studentId: enrolment.student_id };
}
