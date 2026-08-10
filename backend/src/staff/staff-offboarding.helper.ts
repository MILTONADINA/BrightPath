import { ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { assertOwnerRemainsAfterUserRemoval } from '../auth/tenant-owner-continuity.guard';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import { assertActorCanMutateRole } from '../auth/role-mutation-policy';

const logger = new Logger('StaffOffboarding');

/** Effectively permanent Supabase auth ban (~100 years). */
const BAN_DURATION = '876000h';
const SERIALIZABLE_ATTEMPTS = 3;

/**
 * DELETE /staff/:id is the ONLY staff-termination path in the backend, so it
 * has to be a real offboarding — not just a directory tombstone.
 *
 * Before this helper, `remove()` set `staff.deleted_at` and nothing else. The
 * HR row vanished from the admin directory (every read filters
 * `deleted_at: null`) so the admin believed offboarding was complete, while the
 * ex-employee's IDENTITY was untouched: `user_roles` FKs `auth_users`, not
 * `staff`, so their TEACHER grant survived, `profiles.status` stayed `active`
 * so SupabaseStrategy's disabled-account gate never fired, their live sessions
 * stayed valid, and a fired teacher kept reading class rosters (student PII,
 * guardian phone numbers), marking attendance and entering grades from the
 * Flutter app. `classes.class_teacher_id` also kept pointing at the tombstoned
 * staff row.
 *
 * One serializable transaction (all-or-nothing — a partial revocation is the
 * bug):
 *  - staff.deleted_at            → tombstone (directory removal)
 *  - staff.employment_status     → 'terminated' (HR state transition)
 *  - classes.class_teacher_id    → NULL where it points at this staff row
 *  - user_roles                  → deleteMany, TENANT-SCOPED (a user may hold
 *                                  legitimate roles in another tenant)
 *  - profiles.status             → 'archived' only when no role remains in
 *                                  any tenant (one of SupabaseStrategy's
 *                                  DISABLED_STATUSES → next request 401s).
 *                                  NOTE: 'inactive' is NOT a disabled status —
 *                                  using it would leave login working.
 *  - user_sessions               → end every live session when no role remains;
 *                                  otherwise end only this tenant's sessions
 *  - subject_assignments         → is_active: false (deactivated, NOT deleted —
 *                                  academic history is retained by design)
 *
 * Then, only when no role remains anywhere, the Supabase auth user is banned
 * OUTSIDE the transaction: best-effort (a failure there must not roll back a
 * revocation that already succeeded) but LOGGED as an error, never swallowed.
 *
 * Mirrors the student soft-delete cascade shape
 * (`students/student-soft-delete.helper.ts`): financial and academic history is
 * retained, only active memberships and credentials are cut.
 */
export async function offboardStaff(
  prisma: PrismaService,
  supabase: SupabaseClient,
  staff: { id: string; user_id: string | null },
  tenantId: string,
  actorUserId?: string,
): Promise<Prisma.BatchPayload> {
  const now = new Date();
  const userId = staff.user_id;

  const outcome = await runOffboardingTransaction(prisma, async (tx) => {
    if (userId) {
      if (actorUserId) {
        const [actorRoleRows, targetRoles] = await Promise.all([
          tx.user_roles.findMany({
            // prisma-scan-allow-unbounded: distinct roles for one actor in one tenant form a bounded enum set.
            where: { user_id: actorUserId, tenant_id: tenantId },
            select: { role: true },
            distinct: ['role'],
          }),
          tx.user_roles.groupBy({
            by: ['role'],
            where: { user_id: userId, tenant_id: tenantId },
          }),
        ]);
        const actorRoles = actorRoleRows.map(({ role }) => role);
        for (const { role } of targetRoles) {
          assertActorCanMutateRole(actorRoles, role);
        }
      }
      await assertOwnerRemainsAfterUserRemoval(tx, tenantId, userId);
    }
    // The tombstone stays a pure `deleted_at` stamp so the soft-delete write
    // remains exactly one concern; its BatchPayload is the return value.
    const tombstone = await tx.staff.updateMany({
      where: { id: staff.id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: now },
    });

    // The HR state transition uses the primary key only because the caller
    // already resolved the row with a tenant-scoped findFirst.
    await tx.staff.update({
      where: { id: staff.id },
      data: { employment_status: 'terminated', updated_at: now },
    });

    await tx.classes.updateMany({
      where: { class_teacher_id: staff.id, tenant_id: tenantId },
      data: { class_teacher_id: null, updated_at: now },
    });

    if (!userId) return { tombstone, globallyDisabled: false };

    await tx.user_roles.deleteMany({
      where: { user_id: userId, tenant_id: tenantId },
    });

    // Deliberately cross-tenant: global identity state may be disabled only
    // after proving that the user has no legitimate role anywhere else.
    const remainingRoleCount = await tx.user_roles.count({
      where: { user_id: userId },
    });
    const globallyDisabled = remainingRoleCount === 0;

    if (globallyDisabled) {
      // NOT filtered by profiles.tenant_id: that column is nullable, and a
      // profile created outside the staff-invite flow can carry null.
      await tx.profiles.updateMany({
        where: { id: userId },
        data: { status: 'archived', archived_at: now, updated_at: now },
      });
    }

    await revokeAllUserSessions(tx, userId, {
      ...(globallyDisabled ? {} : { tenantId }),
      now,
      transactionClient: true,
    });
    await tx.subject_assignments.updateMany({
      where: {
        teacher_user_id: userId,
        tenant_id: tenantId,
        is_active: true,
      },
      data: { is_active: false, updated_at: now },
    });

    return { tombstone, globallyDisabled };
  });

  if (userId && outcome.globallyDisabled) {
    await banAuthUser(supabase, userId, staff.id);
  }

  return outcome.tombstone;
}

async function runOffboardingTransaction<T>(
  prisma: PrismaService,
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  let attempts = 0;
  for (;;) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      attempts += 1;
      const retryable =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034';
      if (!retryable) throw error;
      if (attempts >= SERIALIZABLE_ATTEMPTS) {
        throw new ConflictException(
          'Staff access changed concurrently; retry the request',
        );
      }
    }
  }
}

/**
 * Best-effort Supabase auth ban. Runs AFTER the revocation transaction has
 * committed so a Supabase outage cannot roll back role/session revocation that
 * already landed — but any failure is logged at error level (never swallowed)
 * because it leaves the ex-employee able to mint fresh tokens (which the
 * archived profile still 401s, but only at the API boundary).
 */
async function banAuthUser(
  supabase: SupabaseClient,
  userId: string,
  staffId: string,
): Promise<void> {
  try {
    // supabase-js resolves with { error }; it does not throw.
    const { error } = await supabase.auth.admin.updateUserById(userId, {
      ban_duration: BAN_DURATION,
    });
    if (error) {
      logger.error(
        `Staff offboarding: failed to ban auth user ${userId} (staff ${staffId}): ${error.message}`,
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error(
      `Staff offboarding: failed to ban auth user ${userId} (staff ${staffId}): ${message}`,
    );
  }
}
