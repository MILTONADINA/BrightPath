import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { APP_ROLES, type AppRole } from '../../auth/app-roles';
import { PrismaService } from '../../prisma/prisma.service';

const TENANT_WIDE = new Set<AppRole>([
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
]);

const LEARNER_RELATION_ROLES = new Set<AppRole>([
  APP_ROLES.PARENT,
  APP_ROLES.STUDENT,
]);

/**
 * Authorize one student's term report. Parent/student relationships are
 * checked here as well as by ParentChildGuard because that guard deliberately
 * lets a dual-role staff user through; the staff capability must still be
 * bound either to their own child/self or to the requested term's class.
 */
export async function assertReportCardStudentAccess(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  termId: string,
  userId: string,
  roles: AppRole[],
): Promise<void> {
  if (roles.some((role) => TENANT_WIDE.has(role))) return;

  if (roles.some((role) => LEARNER_RELATION_ROLES.has(role))) {
    const [self, guardian] = await Promise.all([
      prisma.students.findFirst({
        where: {
          id: studentId,
          tenant_id: tenantId,
          profile_id: userId,
          deleted_at: null,
        },
        select: { id: true },
      }),
      prisma.guardians.findFirst({
        where: {
          user_id: userId,
          tenant_id: tenantId,
          student_guardians: {
            some: { student_id: studentId, tenant_id: tenantId },
          },
        },
        select: { id: true },
      }),
    ]);
    if (self || guardian) return;
  }

  if (!roles.includes(APP_ROLES.TEACHER)) {
    throw new ForbiddenException('You cannot access this report card');
  }
  // Resolve the authorizing class through the term's ACADEMIC YEAR, not through
  // student_enrollments.term_id.
  //
  // term_id is `String?` on student_enrollments and NO enrollment writer sets
  // it — not enrollments-mutations, not the transfer/promotion/bulk paths, not
  // students-create-helpers, and CreateEnrollmentDto has no such field. Five
  // other places in this repo already state that as fact. Filtering on it
  // therefore matched zero rows for every student in every tenant, so this
  // branch was an unconditional deny: every teacher got "You can only access
  // report cards for students you teach" for their own class.
  //
  // academic_year_id is NOT NULL on student_enrollments and always written, and
  // terms.academic_year_id gives the year a term belongs to — so the year is
  // the join that actually exists. The authorization itself is unchanged: the
  // caller must still pass assertReportCardClassAccess for the resolved
  // section.
  const term = await prisma.terms.findFirst({
    where: { id: termId, tenant_id: tenantId },
    select: { academic_year_id: true },
  });
  if (!term) {
    throw new ForbiddenException(
      'You can only access report cards for students you teach',
    );
  }
  const enrollment = await prisma.student_enrollments.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      academic_year_id: term.academic_year_id,
      deleted_at: null,
    },
    orderBy: { created_at: 'desc' },
    select: { class_section_id: true },
  });
  if (!enrollment) {
    throw new ForbiddenException(
      'You can only access report cards for students you teach',
    );
  }
  await assertReportCardClassAccess(
    prisma,
    tenantId,
    enrollment.class_section_id,
    userId,
    roles,
  );
}

/** Authorize bulk report-card access to one class-section roster. */
export async function assertReportCardClassAccess(
  prisma: PrismaService,
  tenantId: string,
  classSectionId: string,
  userId: string,
  roles: AppRole[],
): Promise<void> {
  const section = await prisma.class_sections.findFirst({
    where: { id: classSectionId, tenant_id: tenantId },
    select: { id: true, class_id: true, class_teacher_id: true },
  });
  if (!section) throw new NotFoundException('Class section not found');
  if (roles.some((role) => TENANT_WIDE.has(role))) return;
  if (!roles.includes(APP_ROLES.TEACHER)) {
    throw new ForbiddenException('You cannot access class report cards');
  }

  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [{ user_id: userId }, { profile_id: userId }],
    },
    select: { id: true },
  });
  if (staff && section.class_teacher_id === staff.id) return;
  const [parentClass, timetable, subject] = await Promise.all([
    staff && section.class_id
      ? prisma.classes.findFirst({
          where: { id: section.class_id, tenant_id: tenantId },
          select: { class_teacher_id: true },
        })
      : null,
    staff
      ? prisma.timetable_entries.findFirst({
          where: {
            tenant_id: tenantId,
            class_section_id: classSectionId,
            teacher_id: staff.id,
          },
          select: { id: true },
        })
      : null,
    prisma.class_subjects.findFirst({
      where: {
        tenant_id: tenantId,
        class_section_id: classSectionId,
        teacher_id: userId,
      },
      select: { id: true },
    }),
  ]);
  if (
    (staff && parentClass?.class_teacher_id === staff.id) ||
    timetable ||
    subject
  ) {
    return;
  }
  throw new ForbiddenException(
    'You can only access report cards for classes you teach',
  );
}
