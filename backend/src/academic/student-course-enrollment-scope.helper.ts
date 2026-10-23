import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';

export async function assertStudentCourseStudentScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId: string,
  capabilityRoles: readonly string[],
): Promise<{ id: string; organization_id: string }> {
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    capabilityRoles,
  );
  assertScopeCoversOrganization(
    scope,
    student.organization_id,
    'the student school',
  );
  return student;
}

export async function assertStudentCourseEnrollmentScope(
  prisma: PrismaService | Prisma.TransactionClient,
  tenantId: string,
  userId: string,
  enrollmentId: string,
  capabilityRoles: readonly string[],
): Promise<string> {
  const enrollment = await prisma.student_course_enrollments.findFirst({
    where: { id: enrollmentId, tenant_id: tenantId },
    select: { students: { select: { organization_id: true } } },
  });
  if (!enrollment) throw new NotFoundException('Course enrollment not found');
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    capabilityRoles,
  );
  assertScopeCoversOrganization(
    scope,
    enrollment.students.organization_id,
    'the enrollment school',
  );
  return enrollment.students.organization_id;
}
