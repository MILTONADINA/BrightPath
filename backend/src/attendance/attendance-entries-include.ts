import { Prisma } from '@prisma/client';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { latestCorrection } from './attendance-effective-mark.helper';

/**
 * Clamped attendance_entries include for single-record reads/updates.
 *
 * The nested students relation projects ONLY identity fields
 * (STUDENT_IDENTITY_SELECT) — never the full students row (national_id,
 * date_of_birth, guardian_*, address). Mirrors the list path's inline clamp.
 * Each entry also loads its corrections for the effective mark.
 */
export function attendanceEntriesInclude(tenantId: string) {
  return {
    include: {
      students: { select: STUDENT_IDENTITY_SELECT },
      attendance_entry_corrections: latestCorrection(tenantId),
    },
  } satisfies Prisma.attendance_records$attendance_entriesArgs;
}

/**
 * List-path record include (findAllRecords). Clamps the nested students
 * relation to the four identity columns (no profiles.full_name), deliberately
 * narrower than the single-record clamp.
 */
export function attendanceListInclude(tenantId: string) {
  return {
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
        attendance_entry_corrections: latestCorrection(tenantId),
      },
    },
  } satisfies Prisma.attendance_recordsInclude;
}
