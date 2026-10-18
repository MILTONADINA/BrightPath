import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';
import { assertActivityHasNoDependents } from './activities-delete-guard';

/**
 * Hard-delete an extra-curricular activity without racing a new dependent.
 *
 * `assertActivityHasNoDependents` (R72) blocks the delete once participation or
 * session rows exist, because both child FKs are declared
 * `onDelete: Cascade` — `activity_participation.activity_id`
 * (schema.prisma:322) and `activity_sessions.activity_id` (schema.prisma:355),
 * mirrored by `ON DELETE CASCADE` on
 * `activity_participation_activity_id_fkey` / `activity_sessions_activity_id_fkey`
 * (20260117000000_baseline.sql:10779, 10788).
 *
 * Running that count and then the delete as two separate statements left the
 * cascade wide open: a participation row (per-year status/role/joined_date) or a
 * session row (attendance-taken history) committed in between was never counted
 * and was then permanently cascade-erased — both requests returned success and
 * nothing was logged. PostgreSQL takes a key-share lock on the parent when it
 * validates the child's FK, so holding `FOR UPDATE` on the activity across the
 * count AND the delete linearizes the two: the inserting transaction either
 * commits first (and is counted, so the delete is refused with the same 409) or
 * waits until after the delete (and then fails its own FK check).
 *
 * Extracted as a helper because activities-core.service.ts sits at the 200-line
 * backend-service god-file limit.
 */
export async function deleteActivityLocked(
  prisma: PrismaService,
  id: string,
  tenantId: string,
) {
  return deleteParentWithLockedGuard(
    prisma,
    'extra_curricular_activities',
    id,
    tenantId,
    () => new NotFoundException('Activity not found'),
    async (tx) => {
      // The guard's counts now run on `tx`, i.e. inside the locked transaction —
      // a count left on the service's PrismaService would run outside the lock
      // and close nothing.
      await assertActivityHasNoDependents(
        tx as unknown as PrismaService,
        id,
        tenantId,
      );
      return tx.extra_curricular_activities.deleteMany({
        where: { id, tenant_id: tenantId },
      });
    },
  );
}
