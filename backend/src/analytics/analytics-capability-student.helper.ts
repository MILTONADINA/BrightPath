import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import type { PrismaService } from '../prisma/prisma.service';
import { isStaffAssignedToSection } from './participation-assignment.helper';

interface StudentScopeInput {
  tenantId: string;
  userId: string;
  studentId: string;
  /** Schools in which the route's capability is granted. */
  scope: ActorOrganizationScope;
  /** True for an assignment-bound capability: also require a current class. */
  assignmentBound?: boolean;
}

/**
 * Bind a student to the school a capability grant covers, tenant-predicated.
 * An assignment-bound grant additionally requires the actor to be assigned to
 * one of the learner's current class sections (features/feature-63 line 113).
 */
export async function assertCapabilityStudentAccess(
  prisma: PrismaService,
  input: StudentScopeInput,
): Promise<{ id: string; organization_id: string }> {
  const student = await prisma.students.findFirst({
    where: { id: input.studentId, tenant_id: input.tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  assertScopeCoversOrganization(
    input.scope,
    student.organization_id,
    'that student school',
  );
  if (!input.assignmentBound) return student;
  const enrollments = await prisma.student_enrollments.findMany({
    where: {
      tenant_id: input.tenantId,
      student_id: student.id,
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
    },
    select: { class_section_id: true },
    take: 100,
  });
  for (const sectionId of new Set(enrollments.map((e) => e.class_section_id))) {
    if (
      await isStaffAssignedToSection(
        prisma,
        input.tenantId,
        input.userId,
        sectionId,
      )
    ) {
      return student;
    }
  }
  throw new ForbiddenException('You can only view students you teach');
}
