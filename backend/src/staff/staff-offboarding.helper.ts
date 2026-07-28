import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';

const logger = new Logger('StaffOffboarding');

/** Effectively permanent Supabase auth ban (~100 years). */
const BAN_DURATION = '876000h';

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
 * One batch transaction (all-or-nothing — a partial revocation is the bug):
 *  - staff.deleted_at            → tombstone (directory removal)
 *  - staff.employment_status     → 'terminated' (HR state transition)
 *  - classes.class_teacher_id    → NULL where it points at this staff row
 *  - user_roles                  → deleteMany, TENANT-SCOPED (a user may hold
 *                                  legitimate roles in another tenant)
 *  - profiles.status             → 'archived' (one of SupabaseStrategy's
 *                                  DISABLED_STATUSES → next request 401s).
 *                                  NOTE: 'inactive' is NOT a disabled status —
 *                                  using it would leave login working.
 *  - user_sessions               → end every live session
 *  - subject_assignments         → is_active: false (deactivated, NOT deleted —
 *                                  academic history is retained by design)
 *
 * Then the Supabase auth user is banned OUTSIDE the transaction: best-effort
 * (a failure there must not roll back a revocation that already succeeded) but
 * LOGGED as an error, never swallowed.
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
): Promise<Prisma.BatchPayload> {
  const now = new Date();
  const userId = staff.user_id;

  const ops: Prisma.PrismaPromise<unknown>[] = [
    // [0] The tombstone — kept as a pure `deleted_at` stamp so the soft-delete
    // write stays exactly one concern; its BatchPayload is the return value.
    prisma.staff.updateMany({
      where: { id: staff.id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: now },
    }),
    // The HR state transition. Separate op: `update` by primary key is safe
    // here because the caller already resolved the row with a tenant-scoped
    // findFirst (same pattern as StaffCoreCrudService.update).
    prisma.staff.update({
      where: { id: staff.id },
      data: { employment_status: 'terminated', updated_at: now },
    }),
    // classes.class_teacher_id references staff.id (relation
    // `fk_classes_class_teacher`), so it dangles at a tombstoned row until
    // cleared — the class keeps showing a fired teacher as its homeroom owner.
    prisma.classes.updateMany({
      where: { class_teacher_id: staff.id, tenant_id: tenantId },
      data: { class_teacher_id: null, updated_at: now },
    }),
  ];

  if (userId) {
    ops.push(
      prisma.user_roles.deleteMany({
        where: { user_id: userId, tenant_id: tenantId },
      }),
      // NOT filtered by profiles.tenant_id: that column is NULLABLE, and a
      // profile row created outside the staff-invite flow can carry null — the
      // filter would then match zero rows and SILENTLY skip the archive, which
      // is the exact failure this helper exists to prevent. The id is already
      // proven to belong to `tenantId`: it came off a tenant-scoped staff row,
      // and staff.user_id is @unique so a user is staff in exactly one tenant.
      prisma.profiles.updateMany({
        where: { id: userId },
        data: { status: 'archived', archived_at: now, updated_at: now },
      }),
      prisma.user_sessions.updateMany({
        where: { user_id: userId, is_active: true },
        data: { is_active: false, ended_at: now, updated_at: now },
      }),
      prisma.subject_assignments.updateMany({
        where: {
          teacher_user_id: userId,
          tenant_id: tenantId,
          is_active: true,
        },
        data: { is_active: false, updated_at: now },
      }),
    );
  }

  const results = await prisma.$transaction(ops);
  const tombstone = results[0] as Prisma.BatchPayload;

  if (userId) await banAuthUser(supabase, userId, staff.id);

  return tombstone;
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
