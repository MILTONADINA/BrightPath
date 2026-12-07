import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireScopedExamSession } from './exams-scope.helper';
import { LEARNER_STATUSES_PERMITTING_MEMBERSHIP } from '../enrolment-create/enrolment-prerequisite-policy.helper';

/** Validate the whole roster before replacing seats; the entry school is authoritative. */
export async function requireEntrySchoolStudents(
  prisma: PrismaService,
  sessionId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  requestedIds: string[],
): Promise<string[]> {
  const session = await requireScopedExamSession(
    prisma,
    sessionId,
    tenantId,
    scope,
  );
  const ownStudents = await prisma.students.findMany({
    where: {
      id: { in: requestedIds },
      tenant_id: tenantId,
      deleted_at: null,
      current_status: { in: [...LEARNER_STATUSES_PERMITTING_MEMBERSHIP] },
      organization_id: session.organization_id,
    },
    select: { id: true },
    // Bounded by the request allowlist, itself capped by GenerateSeatingDto.
    take: requestedIds.length,
  });
  const allowedStudentIds = new Set(ownStudents.map((s) => s.id));
  // Preserve first-seen order without duplicate unique-key writes.
  const studentIds = [...new Set(requestedIds)];
  if (studentIds.some((id) => !allowedStudentIds.has(id))) {
    throw new NotFoundException('Student not found');
  }
  return studentIds;
}
