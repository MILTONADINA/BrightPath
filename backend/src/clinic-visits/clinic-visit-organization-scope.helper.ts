import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';

/**
 * Resolve the student's canonical school before reading or writing medical
 * data, and return it so the caller stamps the visit with that school
 * (FR-010: the leaf organization_id is server-derived, never client-supplied).
 */
export async function assertClinicStudentInScope(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  scope: ActorOrganizationScope,
): Promise<string> {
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
  return student.organization_id;
}

/**
 * The clinic predicate for every visit the route-authorizing role rows reach.
 * FR-010: clinical rows carry the learner's leaf organization_id, so the
 * predicate is the scoped school set itself. No student id set is materialised
 * first. Tenant-wide scope adds no school predicate; the caller's tenant_id is
 * always applied by the query that uses this predicate.
 */
export function clinicStudentScopeWhere(
  scope: ActorOrganizationScope,
): Prisma.clinic_visitsWhereInput {
  if (scope.tenantWide) return {};
  return { organization_id: { in: scope.organizationIds } };
}
