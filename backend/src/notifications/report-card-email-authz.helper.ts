import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { releaseOnStepUp } from '../common/errors/step-up-refusal.exception';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import { identityRelationshipsEnabled } from '../identity/learner-relationship-live-set.helper';
import {
  GUARDIAN_PATH_PROJECTION,
  partiesMayProjectLearner,
} from '../identity/learner-relationship-path-narrowing.helper';
import { exactInsensitive } from '../common/exact-identifier.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { liveAssignmentOnly } from '../teacher/teaching-assignee.helper';

const REPORT_CARD_TENANT_ROLES = new Set<AppRole>([
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
]);

/** The one school the send grant was checked at, and how the caller got in. */
export interface ReportCardSendAuthority {
  schoolId: string | null;
  byNamedGrant: boolean;
  sessionId: string | null;
}

/** Read again in the writing transaction: the live grant and its factor. */
export async function assertSendGrantStillHeld(
  tx: Prisma.TransactionClient,
  tenantId: string,
  userId: string,
  authority: ReportCardSendAuthority & { schoolId: string },
): Promise<void> {
  const proof = await loadSessionAssurance(tx, userId, authority.sessionId);
  const held = await holdsCapability(
    tenantId,
    authority.schoolId,
    'communication.message.send',
    userId,
    new Date(),
    tx,
    proof.elevation !== null,
  ).catch(releaseOnStepUp);
  if (!held) throw new ForbiddenException('COMM_CAPABILITY_NOT_GRANTED');
}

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
        email: exactInsensitive(recipientEmail),
      },
    },
    select: {
      guardians: { select: { id: true, user_id: true, email_opt_in: true } },
    },
  });
  if (linked) {
    // FR-012/FR-017: identity.relationships ON also requires a live
    // guardian-purpose relationship held by this guardian record (or its
    // bound principal) for THIS learner; OFF: unchanged.
    const live = await partiesMayProjectLearner(
      prisma,
      tenantId,
      undefined,
      [
        { party_type: 'guardian', party_id: linked.guardians.id },
        ...(linked.guardians.user_id
          ? [
              {
                party_type: 'principal' as const,
                party_id: linked.guardians.user_id,
              },
            ]
          : []),
      ],
      student.id,
      GUARDIAN_PATH_PROJECTION,
    );
    if (!live) {
      throw new ForbiddenException(
        'Report cards can only be sent to a guardian email on file',
      );
    }
    if (linked.guardians.email_opt_in) return;
    throw new ForbiddenException('Guardian has not opted in to email');
  }

  // FR-012/FR-010: a free-text legacy address carries no relationship, so it
  // is not a disclosure path once identity.relationships is ON.
  if (identityRelationshipsEnabled()) {
    throw new ForbiddenException(
      'Report cards can only be sent to a guardian email on file',
    );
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
      ...(await liveAssignmentOnly(prisma, tenantId, userId)),
      class_section_id: { in: sectionIds },
    },
    select: { id: true },
  });
  if (!subjectAssignment) {
    throw new ForbiddenException('You can only send reports for your students');
  }
}
