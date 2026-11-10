import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { UserRoleScopeReader } from '../common/organization-scope.helper';
import { transcriptActorSchoolIds } from './transcript-request-scope.helper';

/**
 * ADR-006 school predicate for a student the caller records a transcript-related
 * decision about (an award decision). Same staff-row scope as a transcript request:
 * a student in a sibling school is the same "not found" as a missing student.
 */
export async function transcriptStudentSchoolWhere(
  prisma: UserRoleScopeReader,
  tenantId: string,
  userId: string,
): Promise<Prisma.studentsWhereInput> {
  const schools = await transcriptActorSchoolIds(prisma, tenantId, userId);
  if (schools === null) return { tenant_id: tenantId };
  return { tenant_id: tenantId, organization_id: { in: schools } };
}

/**
 * The learner must exist, not be deleted, and be in one of the caller's schools; anything
 * else is the same 404 as a missing learner. Role authority for the operation is the
 * route's @Roles; this is the school predicate only (ADR-006).
 */
export async function assertStudentInActorSchool(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId: string,
): Promise<void> {
  const where = await transcriptStudentSchoolWhere(prisma, tenantId, userId);
  const student = await prisma.students.findFirst({
    where: { id: studentId, deleted_at: null, ...where },
    select: { id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
}
