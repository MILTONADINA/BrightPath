import { Prisma } from '@prisma/client';

/**
 * Release every ACTIVE membership a student holds, in the caller's transaction.
 *
 * WHY ONE FUNCTION. Two lifecycle paths remove a student — `softDeleteStudentCascade`
 * and `transitionStudentStatus` (withdraw / graduate / transfer) — and each had
 * its own hand-written list of releases. They drifted, exactly as duplicated
 * lists do: both released the bed and the bus seat, NEITHER released the
 * boarding-HOUSE allocation, and neither closed club memberships. A leaver kept
 * a house place and a club place that no writer anywhere in the codebase could
 * clear, holding capacity against live students forever.
 *
 * What is released:
 *  - bed_allocations             occupied  -> vacated  (no deleted_at column)
 *  - transport_assignments       is_active -> false    (no deleted_at column)
 *  - club_memberships            is_active -> false    (no deleted_at column)
 *  - boarding_house_allocations  pending/active -> vacated (raw SQL: no Prisma
 *                                model; the table is created by applied-ddl)
 *
 * What is NOT released, deliberately: enrolments (each path has its own rule —
 * a soft-delete tombstones them, a transition sets a status), and all financial
 * and academic history, which is retained BY DESIGN.
 */
export async function releaseStudentMemberships(
  tx: Prisma.TransactionClient,
  args: {
    studentId: string;
    tenantId: string;
    /**
     * The tenant-local calendar DAY. `deallocation_date` / `end_date` /
     * `left_date` are all `@db.Date`, so passing an instant here is the UTC
     * off-by-one that puts a leaver's last day on the wrong side of midnight.
     */
    day: Date;
    now: Date;
  },
): Promise<void> {
  const { studentId, tenantId, day, now } = args;

  await tx.bed_allocations.updateMany({
    where: { student_id: studentId, tenant_id: tenantId, status: 'occupied' },
    data: { status: 'vacated', deallocation_date: day, updated_at: now },
  });

  await tx.transport_assignments.updateMany({
    where: { student_id: studentId, tenant_id: tenantId, is_active: true },
    data: { is_active: false, end_date: day, updated_at: now },
  });

  // club_memberships has is_active + left_date and no deleted_at. The roster
  // read (jss-clubs.service) filters on neither students.deleted_at nor
  // is_active, so a removed student stayed on the club list and kept counting
  // against the club's max_members.
  await tx.club_memberships.updateMany({
    where: { student_id: studentId, tenant_id: tenantId, is_active: true },
    data: { is_active: false, left_date: day, updated_at: now },
  });

  // boarding_house_allocations has no Prisma model (created in applied-ddl.sql),
  // and the only writers in the codebase INSERT 'pending' and UPDATE to
  // 'active' | 'rejected' — there was no way to end an allocation at all.
  // 'vacated' matches the vocabulary bed_allocations already uses.
  await tx.$executeRaw(Prisma.sql`
    UPDATE public.boarding_house_allocations
    SET status = 'vacated', updated_at = now()
    WHERE student_id = ${studentId}::uuid
      AND tenant_id = ${tenantId}::uuid
      AND status IN ('pending', 'active')
  `);
}
