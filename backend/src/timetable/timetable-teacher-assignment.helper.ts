import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  classSectionOrganizationWhere,
  subjectOrganizationWhere,
} from './timetable-organization-scope.helper';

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
  const [staff, classSection, subject] = await Promise.all([
    prisma.staff.findFirst({
      where: {
        user_id: data.userId,
        tenant_id: tenantId,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
      },
      select: { id: true },
    }),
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
  if (!staff) throw new NotFoundException('Staff profile not found');
  if (!classSection) throw new NotFoundException('Class section not found');
  if (!subject) throw new NotFoundException('Subject not found');

  return prisma.class_subjects.upsert({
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
}
