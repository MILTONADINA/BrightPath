import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';

/**
 * INV-TENANCY-013 / ADR-006 — placing a student into a class is a write on a
 * school-owned record. Tenant equality is not enough: the student must be in
 * one of the caller's route-authorizing schools, and the class (or section)
 * must belong to the STUDENT's school, so a school-A admin can neither move a
 * school-B student nor enrol a school-A student into a school-B section.
 * Every miss is the same 404, so a sibling school's ids reveal nothing.
 */

/** Student (by profile id) in the caller's schools, plus its class + section in that student's school. */
export async function resolveSchoolScopedClassPlacement(
  prisma: PrismaService,
  tenantId: string,
  profileId: string,
  classId: string,
  scope: ActorOrganizationScope,
) {
  const student = await prisma.students.findFirst({
    where: {
      profile_id: profileId,
      tenant_id: tenantId,
      deleted_at: null,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
    select: { id: true, organization_id: true },
  });
  if (!student) {
    throw new NotFoundException('Student not found for profile');
  }

  const classRow = await prisma.classes.findFirst({
    where: {
      id: classId,
      tenant_id: tenantId,
      organization_id: student.organization_id,
    },
    select: { grade_level_id: true, academic_year_id: true },
  });
  if (!classRow) {
    throw new NotFoundException('Class not found');
  }

  // INV-TRUTH-037: only an active section may take a placement. Ordering is
  // fixed so the same class always resolves to the same section.
  const section = await prisma.class_sections.findFirst({
    where: { tenant_id: tenantId, class_id: classId, is_active: true },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    select: { id: true },
  });
  return { student, classRow, section };
}

/**
 * The validated section for an initial enrolment, only when its class belongs
 * to the new student's school. A section with no class belongs to no school
 * and is refused. grade_level_id is read from class_sections (NOT the unrelated
 * `classes` table, which always returned null for a real section id).
 */
export async function findStudentSchoolSection(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  classSectionId: string,
) {
  const section = await tx.class_sections.findFirst({
    where: {
      id: classSectionId,
      tenant_id: tenantId,
      classes: { is: { tenant_id: tenantId, organization_id: organizationId } },
    },
    select: { grade_level_id: true },
  });
  if (!section) {
    throw new NotFoundException('Class section not found');
  }
  return section;
}
