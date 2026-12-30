import { Prisma } from '@prisma/client';
import { releaseStudentMemberships } from '../students/student-membership-release.helper';

/**
 * The tally an erasure reports. Lives beside the release because the two
 * membership counters are part of it, and because the service is at its
 * 200-line cap.
 *
 * INV-TENANCY-001 (class IDENTITY_LIFECYCLE): every counter is a tenant-scoped
 * fact. There is deliberately no `scope` and no `profileAnonymized` field: both
 * restate the cross-tenant "does a grant remain anywhere" decision, and the
 * receipt goes to the tenant actor.
 */
export function emptyErasureCounts() {
  return {
    studentsAnonymized: 0,
    enrollmentsSoftDeleted: 0,
    medicalRecordsErased: 0,
    clinicVisitsErased: 0,
    clinicVisitsRestricted: 0,
    immunizationRecordsErased: 0,
    bedsReleased: 0,
    transportReleased: 0,
    notificationsDeleted: 0,
    consentsRevoked: 0,
    rolesRevoked: 0,
    sessionsRevoked: 0,
    preferencesCleared: 0,
  };
}

/**
 * Release the memberships an erased student still occupies.
 *
 * Erasure tombstones the students row — `current_status: 'withdrawn'`,
 * `deleted_at` set — but `bed_allocations` and `transport_assignments` have NO
 * deleted_at column and `onDelete: Cascade` never fires on a soft delete. So
 * the erased subject kept their bed marked 'occupied' forever (blocking
 * reallocation through allocateBed's capacity count, and inflating boarding
 * occupancy) and kept their seat on the route roster.
 *
 * This is the same release the ordinary withdrawal path performs, and it now
 * DELEGATES to that one implementation (students/student-membership-release.helper)
 * rather than keeping a third copy of the list. The copies had already drifted:
 * erasure released only the bed and the bus seat, leaving the club membership,
 * the boarding-HOUSE allocation and the house-competition place behind. Leaving
 * a data subject occupying a bed is the wrong answer under GDPR, not merely an
 * operational nuisance.
 *
 * `localDay` is the tenant-LOCAL calendar day: `deallocation_date` and
 * `end_date` are both `@db.Date`, so a UTC instant would stamp the wrong day
 * for every tenant east or west of UTC. It is resolved outside the transaction
 * because startOfTenantLocalDay reads tenant settings through PrismaService.
 */

export async function releaseActiveMemberships(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentIds: string[],
  localDay: Date,
  now: Date,
): Promise<{ bedsReleased: number; transportReleased: number }> {
  // DELEGATES to the single canonical release. This helper used to carry its
  // own copy of the list — beds and transport only — and so it drifted from the
  // withdrawal path exactly as the withdrawal path drifted from soft-delete:
  // an erased subject kept their club membership, their boarding-HOUSE
  // allocation and their house-competition place, none of which any writer in
  // the codebase could clear. Three copies of one list is two too many.
  let bedsReleased = 0;
  let transportReleased = 0;
  for (const studentId of studentIds) {
    const released = await releaseStudentMemberships(tx, {
      studentId,
      tenantId,
      day: localDay,
      now,
    });
    bedsReleased += released.bedsReleased;
    transportReleased += released.transportReleased;
  }

  return { bedsReleased, transportReleased };
}
