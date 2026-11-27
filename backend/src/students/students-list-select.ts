import { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from './enrollment-status';

/**
 * Narrow projection for the student LIST (GET /students).
 *
 * Projects ONLY the columns the portal Students list renders:
 *   admission_number / first_name / last_name / current_status,
 *   the enrolled class name (student_enrollments → class_sections → classes),
 *   and a primary-guardian display line (name + primary phone).
 *
 * It deliberately OMITS date_of_birth / national_id / nationality / notes /
 * special_needs / guardian_email / guardian_phone / guardian_name / medical
 * relations. Those PII fields are served only on the access-controlled detail
 * path (findOne → GET /students/:id) and the decrypted /medical-records
 * endpoints. Mirrors STUDENT_IDENTITY_SELECT and PREFECT_BOARD_SELECT.
 */
export const STUDENTS_LIST_SELECT = {
  id: true,
  admission_number: true,
  first_name: true,
  last_name: true,
  current_status: true,
  student_enrollments: {
    where: {
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
    },
    select: {
      id: true,
      // Grade entry resolves a student's genuine section for the assessment
      // term. Without this FK, two active term enrollments in one parent class
      // are indistinguishable on the mobile client.
      term_id: true,
      class_sections: {
        select: {
          id: true,
          classes: { select: { id: true, name: true } },
        },
      },
    },
  },
  student_guardians: {
    // Primary contact only: the list shows one primary-guardian line.
    where: { is_primary_contact: true },
    take: 1,
    select: {
      id: true,
      guardians: {
        select: {
          id: true,
          first_name: true,
          last_name: true,
          phone_primary: true,
        },
      },
    },
  },
} satisfies Prisma.studentsSelect;

/** Identity-only projection used by boarding WARDEN discovery. */
export const WARDEN_STUDENT_IDENTITY_SELECT = {
  id: true,
  admission_number: true,
  first_name: true,
  last_name: true,
} satisfies Prisma.studentsSelect;
