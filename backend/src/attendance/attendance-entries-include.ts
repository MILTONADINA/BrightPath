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
