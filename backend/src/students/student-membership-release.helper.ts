import { Prisma } from '@prisma/client';
import { endLearnerTripAssignments } from '../transport/transport.helper';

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
 *  - student_house_assignments   is_active -> false    (no deleted_at column)
 *  - boarding_house_allocations  pending/active -> vacated (raw SQL: no Prisma
 *                                model; the table is created by applied-ddl)
 *  - transport_trip_assignments  assigned -> ended (BPA-TRANSPORT; the seat a
 *                                learner holds on a trip, probed first so a
 *                                deployment without the table is untouched)
 *
 * What is NOT released, deliberately: enrolments (each path has its own rule —
 * a soft-delete tombstones them, a transition sets a status), and all financial
 * and academic history, which is retained BY DESIGN.
 */
/** What the release actually changed, for callers that report a tally. */
export interface ReleasedMembershipCounts {
  bedsReleased: number;
  transportReleased: number;
  clubsReleased: number;
  houseAssignmentsReleased: number;
  boardingHouseAllocationsReleased: number;
  tripSeatsReleased: number;
}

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
): Promise<ReleasedMembershipCounts> {
  const { studentId, tenantId, day, now } = args;

  const beds = await tx.bed_allocations.updateMany({
    where: { student_id: studentId, tenant_id: tenantId, status: 'occupied' },
    data: { status: 'vacated', deallocation_date: day, updated_at: now },
  });

  const transport = await tx.transport_assignments.updateMany({
    where: { student_id: studentId, tenant_id: tenantId, is_active: true },
    data: { is_active: false, end_date: day, updated_at: now },
  });

  // club_memberships has is_active + left_date and no deleted_at. The roster
  // read (jss-clubs.service) filters on neither students.deleted_at nor
  // is_active, so a removed student stayed on the club list and kept counting
  // against the club's max_members.
  const clubs = await tx.club_memberships.updateMany({
    where: { student_id: studentId, tenant_id: tenantId, is_active: true },
    data: { is_active: false, left_date: day, updated_at: now },
  });

  // student_house_assignments has is_active + end_date and no deleted_at, and
  // assignStudentToHouse never clears it. The houses roster _count filters on
  // is_active + the current year, so a mid-year leaver kept inflating the house
  // they left. `{ not: false }` also releases the NULL rows the nullable
  // `Boolean? @default(true)` column allows — a NULL left behind is a latent
  // inconsistency the moment any reader uses the same idiom.
  const houses = await tx.student_house_assignments.updateMany({
    where: {
      student_id: studentId,
      tenant_id: tenantId,
      is_active: { not: false },
    },
    data: { is_active: false, end_date: day, updated_at: now },
  });

  // boarding_house_allocations has no Prisma model (created in applied-ddl.sql),
  // and the only writers in the codebase INSERT 'pending' and UPDATE to
  // 'active' | 'rejected' — there was no way to end an allocation at all.
  // 'vacated' matches the vocabulary bed_allocations already uses.
  const boardingHouses = await tx.$executeRaw(Prisma.sql`
    UPDATE public.boarding_house_allocations
    SET status = 'vacated', updated_at = now()
    WHERE student_id = ${studentId}::uuid
      AND tenant_id = ${tenantId}::uuid
      AND status IN ('pending', 'active')
  `);

  // A withdrawn learner keeps no seat on a trip: it would otherwise count
  // against the vehicle's capacity forever (history is retained, only the
  // active membership ends).
  const tripSeats = await endLearnerTripAssignments(
    tx,
    tenantId,
    studentId,
    now,
  );

  return {
    bedsReleased: beds.count,
    transportReleased: transport.count,
    clubsReleased: clubs.count,
    houseAssignmentsReleased: houses.count,
    // $executeRaw resolves to the affected row count.
    boardingHouseAllocationsReleased: Number(boardingHouses ?? 0),
    tripSeatsReleased: tripSeats,
  };
}
