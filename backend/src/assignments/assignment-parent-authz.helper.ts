import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertCanGradeAssignment } from './assignment-grade-authz';

/** 404 unless the parent assignment is in the tenant, then grade-authorize the caller. */
export async function authorizeAssignmentParent(
  prisma: PrismaService,
  tenantId: string,
  assignmentId: string,
  userId: string,
  roles?: string[],
): Promise<void> {
  const assignment = await prisma.lms_assignments.findFirst({
    where: { id: assignmentId, tenant_id: tenantId },
    select: { created_by: true, class_id: true, subject_id: true },
  });
  if (!assignment) throw new NotFoundException('Assignment not found');
  await assertCanGradeAssignment(prisma, {
    tenantId,
    assignment,
    userId,
    roles,
  });
}
