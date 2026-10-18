import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';

/** Resolve the student's canonical school before reading or writing medical data. */
export async function assertClinicStudentInScope(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  scope: ActorOrganizationScope,
): Promise<void> {
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  assertScopeCoversOrganization(
    scope,
    student.organization_id,
    'the student school',
  );
}

/**
 * Build the clinic predicate for every student visible to the route-authorizing
 * role rows. The complete student id set is read in stable bounded pages: a
 * partial page would silently omit medical records from an authorized school.
 */
export async function clinicStudentScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
): Promise<Prisma.clinic_visitsWhereInput> {
  if (scope.tenantWide) return {};
  const studentIds: string[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page = await prisma.students.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: { in: scope.organizationIds },
      },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: 500,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    assertMaterializationWithinLimit(
      studentIds.length,
      page.length,
      'clinic student organization scope',
    );
    studentIds.push(...page.map(({ id }) => id));
    if (page.length < 500) break;
    cursor = page.at(-1)?.id;
  }
  return { student_id: { in: studentIds } };
}
