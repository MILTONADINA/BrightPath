import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  classSectionOrganizationWhere,
  subjectOrganizationWhere,
} from './timetable-organization-scope.helper';
import { mayBeAssignedAt } from '../teacher/teaching-assignee.helper';

export interface TimetableTeacherAssignmentInput {
  userId: string;
  subjectId: string;
  classId: string;
  timetableId?: string;
}

/**
 * Validate all assignment targets in the granted schools. `scope` is the
 * SchoolCapabilityGuard scope (BP-ACADEMIC-ASSIGNMENT-001 grants, F4); no
 * role label is read. An empty scope finds nothing (fail closed).
 *
 * Feature 31 FR-001 (PROVISIONAL, BM-066): who may be named is decided by
 * `mayBeAssignedAt` for the class section's school, read in the writing
 * transaction. Every other person answers as unknown: assignments never cross
 * sibling schools.
 */
export async function assignTimetableTeacher(
  prisma: PrismaService,
  tenantId: string,
  data: TimetableTeacherAssignmentInput,
  scope: ActorOrganizationScope,
) {
  if (!scope.tenantWide && scope.organizationIds.length === 0) {
    throw new NotFoundException('Staff profile not found');
  }
  const [classSection, subject] = await Promise.all([
    prisma.class_sections.findFirst({
      where: {
        id: data.classId,
        tenant_id: tenantId,
        ...classSectionOrganizationWhere(scope),
      },
      select: { id: true },
    }),
    prisma.subjects.findFirst({
      where: {
        id: data.subjectId,
        tenant_id: tenantId,
        ...subjectOrganizationWhere(scope),
      },
      select: { id: true },
    }),
  ]);
  const write = (db: Prisma.TransactionClient | PrismaService) => {
    if (!classSection) throw new NotFoundException('Class section not found');
    if (!subject) throw new NotFoundException('Subject not found');
    return db.class_subjects.upsert({
      where: {
        class_section_id_subject_id: {
          class_section_id: data.classId,
          subject_id: data.subjectId,
        },
      },
      update: { teacher_id: data.userId },
      create: {
        tenant_id: tenantId,
        class_section_id: data.classId,
        subject_id: data.subjectId,
        teacher_id: data.userId,
      },
    });
  };
  const section = classSection
    ? await prisma.class_sections.findFirst({
        where: {
          id: data.classId,
          tenant_id: tenantId,
          ...classSectionOrganizationWhere(scope),
        },
        select: {
          classes: { select: { organization_id: true } },
          programs: { select: { organization_id: true } },
        },
      })
    : null;
  const school =
    section?.classes?.organization_id ?? section?.programs?.organization_id;
  if (!school) {
    // No section, so no school to ask about. A person of the granted schools
    // hears that the section is missing; anyone else hears nothing more.
    const known = await prisma.staff.findFirst({
      where: {
        user_id: data.userId,
        tenant_id: tenantId,
        deleted_at: null,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
      },
      select: { id: true },
    });
    if (known && !classSection) {
      throw new NotFoundException('Class section not found');
    }
    throw new NotFoundException('Staff profile not found');
  }
  return prisma.$transaction(async (tx) => {
    if (!(await mayBeAssignedAt(tx, tenantId, school, data.userId))) {
      throw new NotFoundException('Staff profile not found');
    }
    return write(tx);
  });
}
