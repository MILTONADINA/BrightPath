import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';

/**
 * GDPR right-to-be-forgotten: anonymize the `students` ROW itself.
 *
 * The erasure flow used to resolve the subject's student rows only to use their
 * ids as a filter for the CHILD tables (enrolments, grades, attendance, medical,
 * consents). The `students` row was never written, so after an erasure that
 * logged 'data_erasure_completed' every student read still returned the child's
 * full name, date of birth, national id, photo, special needs, notes and the
 * guardian's name/phone/email — indefinitely.
 *
 * Column facts this relies on (backend/prisma/schema.prisma, model students):
 *   first_name    String   @db.VarChar(100)   <- NOT NULL, must be overwritten
 *   last_name     String   @db.VarChar(100)   <- NOT NULL, must be overwritten
 *   date_of_birth DateTime @db.Date           <- NOT NULL, must be overwritten
 *   middle_name / preferred_name / national_id / photo_url / special_needs /
 *   notes / withdrawal_reason / guardian_*   are all nullable -> nulled.
 *
 * current_status is constrained by the LIVE check constraint
 * `chk_students_status` (supabase/migrations/20260216000001_add_updated_at_
 * triggers_and_indexes.sql):
 *   CHECK (current_status IN ('active','inactive','graduated','transferred',
 *                             'suspended','expelled','withdrawn','deceased'))
 * There is NO 'erased' value — writing one throws at runtime against the live
 * DB. 'withdrawn' is the closest permitted value; the row is additionally
 * tombstoned with deleted_at so every deleted_at-filtered read drops it.
 */

/**
 * Sentinel written to the NOT NULL `date_of_birth` column. A fixed epoch date is
 * used rather than "Jan 1 of the birth year" because year-coarsening still leaks
 * the child's age; the sentinel carries zero information about the subject.
 */
export const ERASED_DATE_OF_BIRTH = new Date('1970-01-01T00:00:00.000Z');

export async function anonymizeStudentRecords(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentIds: string[],
  anonymizedHash: string,
  now: Date,
): Promise<number> {
  // No student rows for this subject (e.g. a staff profile) — nothing to write.
  if (studentIds.length === 0) return 0;

  let count = 0;
  for (const studentId of studentIds) {
    const erasedAdmission = `ERASED_${createHash('sha256')
      .update(`${tenantId}:${studentId}:${anonymizedHash}`)
      .digest('hex')
      .slice(0, 32)}`;
    const result = await tx.students.updateMany({
      // tenant_id is mandatory: backend Prisma uses service_role and bypasses RLS.
      where: { id: studentId, tenant_id: tenantId },
      data: {
        admission_number: erasedAdmission,
        // NOT NULL columns -> overwritten (VarChar(100): `ERASED_` + 12-char
        // hash is 19 chars, well inside the limit).
        first_name: 'ERASED',
        last_name: `ERASED_${anonymizedHash}`,
        date_of_birth: ERASED_DATE_OF_BIRTH,
        gender: 'unspecified',
        // Nullable child PII -> removed outright.
        profile_id: null,
        nationality: null,
        middle_name: null,
        preferred_name: null,
        national_id: null,
        photo_url: null,
        special_needs: null,
        notes: null,
        withdrawal_reason: null,
        // Nullable guardian PII -> removed outright.
        guardian_name: null,
        guardian_email: null,
        guardian_phone: null,
        guardian_relationship: null,
        // 'withdrawn' — see chk_students_status above. NOT 'erased'.
        current_status: 'withdrawn',
        deleted_at: now,
        updated_at: now,
      },
    });
    count += result.count;
  }

  return count;
}
