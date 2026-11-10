import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateSubjectDto } from './dto/subject.dto';
import { mapUniqueViolation } from './academic-version-intent.helper';
import { SUBJECT_CODE_TAKEN } from './subject-definition.helper';
import { subjectUpdateData } from './subject-department-write.helper';
import { deleteSubjectSafely } from './subject-delete-guard.helper';

/**
 * FR-001 (BP-GLOBAL-AC-003): the legacy subject PATCH and DELETE routes may only
 * write a subject that is assigned to a school. A quarantined subject
 * (needs_school_assignment, no organization_id) and an absent or other-tenant id
 * share one uniform 404, so the write never reaches a row outside the school
 * predicate.
 */
export async function assertSchoolAssignedSubject(
  prisma: PrismaService,
  tenantId: string,
  id: string,
): Promise<void> {
  const row = await prisma.subjects.findFirst({
    where: { id, tenant_id: tenantId },
    select: { needs_school_assignment: true, organization_id: true },
  });
  if (!row || row.needs_school_assignment || !row.organization_id) {
    throw new NotFoundException('Subject not found');
  }
}

export async function updateSchoolAssignedSubject(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  data: UpdateSubjectDto,
) {
  await assertSchoolAssignedSubject(prisma, tenantId, id);
  // Explicit allowlist mirrors the create path (subjectUpdateData).
  const update = await subjectUpdateData(prisma, tenantId, data);
  // A missing or other-tenant id matches no row. INV-TENANCY-013: that must be
  // indistinguishable from "not found" (404, never 200 {count:0}).
  const result = await mapUniqueViolation(
    prisma.subjects.updateMany({
      where: { id, tenant_id: tenantId, needs_school_assignment: false },
      data: update,
    }),
    SUBJECT_CODE_TAKEN,
  );
  if (result.count === 0) throw new NotFoundException('Subject not found');
  return result;
}

export async function removeSchoolAssignedSubject(
  prisma: PrismaService,
  tenantId: string,
  id: string,
) {
  await assertSchoolAssignedSubject(prisma, tenantId, id);
  return deleteSubjectSafely(prisma, id, tenantId);
}
