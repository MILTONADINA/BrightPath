import { Prisma } from '@prisma/client';

/**
 * The tally an erasure reports. Lives beside the release because the two
 * membership counters are part of it, and because the service is at its
 * 200-line cap.
 */
export function emptyErasureCounts() {
  return {
    profileAnonymized: false,
    studentsAnonymized: 0,
    enrollmentsSoftDeleted: 0,
    gradesSoftDeleted: 0,
    attendanceSoftDeleted: 0,
    medicalRecordsErased: 0,
    clinicVisitsErased: 0,
    immunizationRecordsErased: 0,
    bedsReleased: 0,
    transportReleased: 0,
    notificationsDeleted: 0,
    consentsRevoked: 0,
    rolesRevoked: 0,
    sessionsRevoked: 0,
    preferencesCleared: 0,
    scope: 'tenant' as 'tenant' | 'global',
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
 * This is the same release the ordinary withdrawal path performs
 * (students/student-soft-delete.helper.ts). Erasure omitted it entirely: an
 * exhaustive search for writers of either table returned student-soft-delete,
 * student-status-transition, boarding-allocations and transport-assignments —
 * and nothing under gdpr/. Leaving a data subject occupying a bed is also the
 * wrong answer under GDPR, not merely an operational nuisance.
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
  const [beds, transport] = await Promise.all([
    tx.bed_allocations.updateMany({
      where: {
        student_id: { in: studentIds },
        tenant_id: tenantId,
        status: 'occupied',
      },
      data: {
        status: 'vacated',
        deallocation_date: localDay,
        updated_at: now,
      },
    }),
    tx.transport_assignments.updateMany({
      where: {
        student_id: { in: studentIds },
        tenant_id: tenantId,
        is_active: true,
      },
      data: { is_active: false, end_date: localDay, updated_at: now },
    }),
  ]);

  return { bedsReleased: beds.count, transportReleased: transport.count };
}
