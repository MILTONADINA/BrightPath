import { Prisma } from '@prisma/client';

/**
 * Narrow guardian projection for the student DETAIL (GET /students/:id).
 *
 * Guardian PII clamp (HIGH): a bare `guardians: true` eager-include leaked the
 * FULL guardians row (national_id / address / city / postal_code / occupation /
 * employer / work_phone / phone_secondary) to every TEACHER/PARENT caller the
 * ParentChildGuard lets through — TEACHER is not privileged enough for a
 * guardian's national_id/address. Project ONLY the columns the detail UI
 * renders: name + a single primary phone + email. Mirrors STUDENTS_LIST_SELECT.
 *
 * The STUDENT's own national_id / date_of_birth stay on the top-level row
 * (rendered for the authorized role) — only the nested guardian PII is clamped.
 */
export const STUDENT_GUARDIANS_DETAIL_INCLUDE = {
  select: {
    id: true,
    relationship: true,
    is_primary_contact: true,
    guardians: {
      select: {
        id: true,
        user_id: true,
        first_name: true,
        last_name: true,
        phone_primary: true,
        email: true,
      },
    },
  },
} satisfies Prisma.students$student_guardiansArgs;
