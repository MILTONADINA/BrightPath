import { Prisma } from '@prisma/client';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';

/**
 * Clamped attendance_entries include for single-record reads/updates.
 *
 * The nested students relation projects ONLY identity fields
 * (STUDENT_IDENTITY_SELECT) — never the full students row (national_id,
 * date_of_birth, guardian_*, address). Mirrors the list path's inline clamp.
 */
export const ATTENDANCE_ENTRIES_INCLUDE = {
  include: { students: { select: STUDENT_IDENTITY_SELECT } },
} satisfies Prisma.attendance_records$attendance_entriesArgs;

/**
 * List-path record include (findAllRecords). Verbatim of the former inline
 * block — clamps the nested students relation to the four identity columns
 * (no profiles.full_name), deliberately narrower than the single-record clamp.
 */
export const ATTENDANCE_LIST_INCLUDE = {
  classes: true,
  attendance_entries: {
    include: {
      students: {
        select: {
          id: true,
          first_name: true,
          last_name: true,
          admission_number: true,
        },
      },
    },
  },
} satisfies Prisma.attendance_recordsInclude;
