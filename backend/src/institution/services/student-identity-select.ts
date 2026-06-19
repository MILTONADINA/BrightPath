import { Prisma } from '@prisma/client';

/**
 * Narrow student projection for reads exposed to TEACHER/STUDENT/PARENT/HOD.
 *
 * Projects ONLY the identity fields the institution UIs render
 * (id/first_name/last_name/admission_number + profiles.full_name). NEVER the
 * full students row — date_of_birth / national_id / guardian_* / address /
 * notes / special_needs stay server-side. Use this in place of
 * `include: { profiles: true }` on the students relation. Mirrors
 * staff-by-user.service.ts's staff clamp and PREFECT_BOARD_SELECT.
 */
export const STUDENT_IDENTITY_SELECT = {
  id: true,
  first_name: true,
  last_name: true,
  admission_number: true,
  profiles: { select: { full_name: true } },
} satisfies Prisma.studentsSelect;
