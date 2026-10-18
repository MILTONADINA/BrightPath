import { ForbiddenException } from '@nestjs/common';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

const REPORT_CARD_TENANT_ROLES = new Set<AppRole>([
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
]);

interface RecipientStudent {
  id: string;
  guardian_email: string | null;
}

/** Report-card PII may only leave the tenant for a guardian address on file. */
export async function assertReportCardRecipient(
  prisma: PrismaService,
  tenantId: string,
  student: RecipientStudent,
  recipientEmail: string,
): Promise<void> {
  const linked = await prisma.student_guardians.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: student.id,
      guardians: {
        tenant_id: tenantId,
        email: { equals: recipientEmail, mode: 'insensitive' },
      },
    },
    select: { guardians: { select: { email_opt_in: true } } },
  });
  if (linked) {
    if (linked.guardians.email_opt_in) return;
    throw new ForbiddenException('Guardian has not opted in to email');
  }

  // Preserve institutions that have not migrated the legacy guardian fields.
  const legacyEmail = student.guardian_email?.trim().toLowerCase();
  if (legacyEmail && legacyEmail === recipientEmail.trim().toLowerCase())
    return;
  throw new ForbiddenException(
    'Report cards can only be sent to a guardian email on file',
  );
}

/** Plain teachers may send only for students in a section they teach. */
export async function assertReportCardStudentAccess(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  userId: string,
  roles: AppRole[],
): Promise<void> {
  if (roles.some((role) => REPORT_CARD_TENANT_ROLES.has(role))) return;
  if (!roles.includes(APP_ROLES.TEACHER)) {
    throw new ForbiddenException('You cannot send student report cards');
  }

  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [{ user_id: userId }, { profile_id: userId }],
    },
    select: { id: true },
  });

  const enrollments = await prisma.student_enrollments.findMany({
    // INV-TRUTH-004: teacher authorization must inspect every active enrolment;
    // a cap before the homeroom check/section Set could hide the assigned
    // section and falsely deny a legitimate report-card send.
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
    },
    select: {
      class_section_id: true,
      class_sections: { select: { class_teacher_id: true } },
    },
    // prisma-scan-allow-unbounded: one student's complete active-enrolment
    // history is authoritative for the teacher-assignment decision.
  });
  if (
    staff &&
    enrollments.some(
      (enrollment) => enrollment.class_sections.class_teacher_id === staff.id,
    )
  ) {
    return;
  }
  const sectionIds = [
    ...new Set(enrollments.map((enrollment) => enrollment.class_section_id)),
  ];
  if (sectionIds.length === 0) {
    throw new ForbiddenException('You can only send reports for your students');
  }

  const timetableAssignment = staff
    ? await prisma.timetable_entries.findFirst({
        where: {
          tenant_id: tenantId,
          teacher_id: staff.id,
          class_section_id: { in: sectionIds },
        },
        select: { id: true },
      })
    : null;
  if (timetableAssignment) return;

  const subjectAssignment = await prisma.class_subjects.findFirst({
    where: {
      tenant_id: tenantId,
      teacher_id: userId,
      class_section_id: { in: sectionIds },
    },
    select: { id: true },
  });
  if (!subjectAssignment) {
    throw new ForbiddenException('You can only send reports for your students');
  }
}
