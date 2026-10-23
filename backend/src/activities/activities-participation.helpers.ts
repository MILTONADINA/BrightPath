import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';

// R86-04: shared activity capacity gate. LIVE-recounts the active
// participations (current_members_count is not maintained) for an activity
// inside the caller's tx and throws when the configured max_members is already
// met. MUST be called inside a Serializable $transaction so the recount is
// authoritative against concurrent enroll/revive races for the last slot.
export async function assertActivityHasCapacity(
  tx: Prisma.TransactionClient,
  activityId: string,
  tenantId: string,
  maxMembers: number | null,
): Promise<void> {
  if (maxMembers == null) return;
  const active = await tx.activity_participation.count({
    where: { activity_id: activityId, tenant_id: tenantId, status: 'active' },
  });
  if (active >= maxMembers) {
    throw new BadRequestException('activity is full');
  }
}

// R86-04: revive-path capacity gate. Reviving an inactive participation back to
// 'active' via PATCH must re-run the enroll-path capacity invariant, otherwise it
// over-fills past max_members. The recount + update share one Serializable
// $transaction (TOCTOU defence, mirroring enrollStudent).
export function reviveParticipation(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  activityId: string,
  data: Prisma.activity_participationUncheckedUpdateInput,
) {
  return prisma.$transaction(
    async (tx) => {
      const activity = await tx.extra_curricular_activities.findFirst({
        where: { id: activityId, tenant_id: tenantId },
        select: { max_members: true },
      });
      await assertActivityHasCapacity(
        tx,
        activityId,
        tenantId,
        activity?.max_members ?? null,
      );
      return tx.activity_participation.update({
        where: { id, tenant_id: tenantId, activity_id: activityId },
        // Active again: clear the stale left_date so the roster window
        // (joined_date <= session <= left_date) is not closed.
        data: { ...data, left_date: null, updated_at: new Date() },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

// Re-enrolment of a prior (inactive) participation row inside the caller's
// Serializable tx. The write carries the tenant and activity predicate itself.
export function reenrollParticipation(
  tx: Prisma.TransactionClient,
  id: string,
  args: {
    tenantId: string;
    activityId: string;
    role?: string;
    joinedDate: Date;
  },
) {
  return tx.activity_participation.update({
    where: { id, tenant_id: args.tenantId, activity_id: args.activityId },
    data: {
      status: 'active',
      role: args.role || 'member',
      joined_date: args.joinedDate,
      // A stale left_date (< new joined_date) would exclude the student from
      // every session roster (attendance roster check).
      left_date: null,
    },
  });
}

// Plain PATCH write (role / status). Going inactive closes the roster window
// like unenroll does; otherwise a null left_date keeps the student on every
// later attendance roster. The write carries the tenant and activity predicate.
export async function writeParticipationUpdate(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  participation: { activity_id: string; status: string | null },
  data: Prisma.activity_participationUncheckedUpdateInput,
) {
  const leaving =
    data.status === 'inactive' && participation.status === 'active';
  return prisma.activity_participation.update({
    where: { id, tenant_id: tenantId, activity_id: participation.activity_id },
    data: {
      ...data,
      ...(leaving
        ? { left_date: await startOfTenantLocalDay(prisma, tenantId) }
        : {}),
      updated_at: new Date(),
    },
  });
}
