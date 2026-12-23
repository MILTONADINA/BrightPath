import { PrismaService } from '../prisma/prisma.service';
import { taughtByStaffWithMembers } from '../common/student-taught-by-staff.helper';

/**
 * The ONE teaching-relationship check (ADR-006 relationship grant): the actor
 * is a live staff member of the student's school and is the class teacher of,
 * or holds a timetable assignment in, the section the student is enrolled in
 * for the CURRENT academic year. Student reads by teachers reuse this; do not
 * write a second copy.
 */
export async function teacherTeachesStudent(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  studentId: string,
  organizationId: string,
): Promise<boolean> {
  const teacher = await prisma.staff.findFirst({
    where: {
      user_id: actorUserId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!teacher) return false;
  // The same predicate the lists use (`taughtByStaffWithMembers`): enrolled in
  // the CURRENT year, or placed there by a membership, in ANY section the
  // teacher holds. No page loop, no per-row query.
  const taughtWhere = await taughtByStaffWithMembers(
    prisma,
    tenantId,
    teacher.id,
    organizationId,
    [studentId],
  );
  const taught = await prisma.students.findFirst({
    where: {
      id: studentId,
      tenant_id: tenantId,
      ...taughtWhere,
    },
    select: { id: true },
  });
  return taught !== null;
}

/** Class teacher of the section, or an active timetable assignment in it. */
async function teacherHoldsSection(
  prisma: PrismaService,
  tenantId: string,
  teacherStaffId: string,
  section: { id: string; class_teacher_id: string | null },
  organizationId: string,
): Promise<boolean> {
  if (section.class_teacher_id === teacherStaffId) return true;
  const assignment = await prisma.timetable_entries.findFirst({
    where: {
      tenant_id: tenantId,
      class_section_id: section.id,
      teacher_id: teacherStaffId,
      timetables: {
        is: {
          tenant_id: tenantId,
          organization_id: organizationId,
          is_active: true,
          // A stale timetable of a closed year grants nothing (fail closed).
          academic_years: { is: { tenant_id: tenantId, is_current: true } },
        },
      },
    },
    select: { id: true },
  });
  return assignment !== null;
}

/**
 * The same teaching relationship, asked of a class SECTION (roster reads): the
 * actor is a live staff member of the school and is the section's class
 * teacher or holds a timetable assignment in it, and the section belongs to the
 * CURRENT academic year. Like `teacherTeachesStudent` this fails closed: a
 * section of a past year (or of no year) - whose roster holds withdrawn and
 * completed enrollments - grants a teacher nothing.
 */
export async function teacherTeachesSection(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  sectionId: string,
  organizationId: string,
): Promise<boolean> {
  const teacher = await prisma.staff.findFirst({
    where: {
      user_id: actorUserId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!teacher) return false;
  const section = await prisma.class_sections.findFirst({
    where: {
      id: sectionId,
      tenant_id: tenantId,
      classes: {
        is: { tenant_id: tenantId, organization_id: organizationId },
      },
      academic_years: { is: { tenant_id: tenantId, is_current: true } },
    },
    select: { id: true, class_teacher_id: true },
  });
  if (!section) return false;
  return teacherHoldsSection(
    prisma,
    tenantId,
    teacher.id,
    section,
    organizationId,
  );
}
