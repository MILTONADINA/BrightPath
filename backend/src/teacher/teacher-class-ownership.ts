import { ForbiddenException } from '@nestjs/common';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { TeacherCaller } from './teacher-caller';
import {
  classSectionScopeWhere,
  loadTeacherAudienceSectionIds,
  resolveTeachingTarget,
  teacherScopeForCapabilities,
} from './teacher-effective-assignment.helper';

/**
 * Object-level authorization for teacher CLASS reads (roster / enrollments /
 * student-count).
 *
 * The @Roles gate lets any TEACHER hit these endpoints but does NOT bind a
 * teacher to their own classes. Without this gate a teacher could enumerate
 * class_section_id UUIDs in their tenant and read every other class's roster
 * (student names + admission_number), raw enrollment rows, and headcount —
 * a cross-class IDOR. Privileged roles legitimately read any class and bypass;
 * a plain teacher must have a timetable_entries assignment for the class.
 * Mirrors the (class, subject) precedent in assessment-ownership /
 * GradesOwnershipService, gated at class granularity for these class-level reads.
 */

const LEADERSHIP_CLASS_READ_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'owner',
  'org_admin',
  'platform_admin',
  'exam_officer',
];
const TEACHING_CLASS_READ_ROLES = [
  'teacher',
  'class_teacher',
  'lecturer',
  'professor',
  'associate_professor',
  'senior_lecturer',
  'assistant_lecturer',
  'tutorial_assistant',
];

/**
 * Throw unless `caller` may read the given class. `undefined` caller means an
 * internal/already-authorized call and is a no-op. Privileged roles bypass; a
 * plain teacher must teach the class (timetable_entries.teacher_id resolved
 * from their staff row).
 */
export async function assertCallerOwnsClass(
  prisma: PrismaService,
  classId: string,
  tenantId: string,
  caller?: TeacherCaller,
): Promise<void> {
  if (!caller) return;
  const target = await resolveTeachingTarget(prisma, tenantId, classId);
  const leadership = await teacherScopeForCapabilities(
    prisma,
    tenantId,
    caller,
    LEADERSHIP_CLASS_READ_ROLES,
  );
  if (scopeCoversOrganization(leadership, target.organizationId)) return;
  const teaching = await teacherScopeForCapabilities(
    prisma,
    tenantId,
    caller,
    TEACHING_CLASS_READ_ROLES,
  );
  if (!scopeCoversOrganization(teaching, target.organizationId)) {
    throw new ForbiddenException('You can only view a class in your school');
  }
  const sections = await loadTeacherAudienceSectionIds(
    prisma,
    tenantId,
    caller.userId,
    teaching,
  );
  if (target.classSectionId && sections.includes(target.classSectionId)) return;
  throw new ForbiddenException('You can only view a class you teach');
}

/**
 * Batch variant for the class student-count endpoint: return the subset of
 * `classIds` the caller may read instead of throwing. Privileged/internal
 * callers pass through unchanged; a plain teacher keeps only classes they
 * teach (timetable_entries assignment in THEIR tenant), so unowned and
 * cross-tenant ids are silently dropped — no cross-class IDOR oracle.
 */
export async function filterClassIdsToCallerOwned(
  prisma: PrismaService,
  classIds: string[],
  tenantId: string,
  caller?: TeacherCaller,
): Promise<string[]> {
  if (!caller) return classIds;
  const leadership = await teacherScopeForCapabilities(
    prisma,
    tenantId,
    caller,
    LEADERSHIP_CLASS_READ_ROLES,
  );
  if (leadership.tenantWide) return classIds;
  const leadershipSections = await prisma.class_sections.findMany({
    // prisma-scan-allow-unbounded: bounded by the request's <=100 id list.
    where: {
      tenant_id: tenantId,
      id: { in: classIds },
      ...classSectionScopeWhere(leadership),
    },
    select: { id: true },
  });
  const teaching = await teacherScopeForCapabilities(
    prisma,
    tenantId,
    caller,
    TEACHING_CLASS_READ_ROLES,
  );
  const ownedIds = new Set([
    ...leadershipSections.map(({ id }) => id),
    ...(await loadTeacherAudienceSectionIds(
      prisma,
      tenantId,
      caller.userId,
      teaching,
    )),
  ]);
  return classIds.filter((id) => ownedIds.has(id));
}
