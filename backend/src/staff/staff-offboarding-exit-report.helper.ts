// Feature 42 FR-017: immediate offboarding with a per-item exit report
// (split from staff-offboarding.helper.ts at the stage-3 merge; re-exported there).
import { ConflictException, ForbiddenException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { assertOwnerRemainsAfterUserRemoval } from '../auth/tenant-owner-continuity.guard';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import { assertActorCanMutateRole } from '../auth/role-mutation-policy';
import {
  buildStaffExitReport,
  type StaffExitOutcome,
  type StaffExitReportLine,
} from '../auth/web-credentials/staff-exit-report.helper';
import {
  ActorOrganizationScope,
  assertScopeCoversOrganization,
  rolesEffectiveInOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { canonicalErasureSurvivor } from '../gdpr/gdpr-canonical-membership.helper';
import { endExitGrants } from './staff-exit-grants.helper';
import { isRetryableSerializationError } from '../users/user-role-membership-transaction.helper';

const logger = new Logger('StaffOffboarding');

/** Effectively permanent Supabase auth ban (~100 years). */
const BAN_DURATION = '876000h';
const SERIALIZABLE_ATTEMPTS = 3;

/**
 * Feature 42 FR-017: the offboarding result carries one report line per exit
 * item (grant, device sessions, BFF sessions, then document access, payroll,
 * asset, handover and retention reported NOT_IN_PROFILE where those features
 * do not exist). It extends BatchPayload so existing callers keep `count`.
 */
export type StaffOffboardingResult = Prisma.BatchPayload & {
  readonly exit_report: StaffExitReportLine[];
};

/** Attached (non-enumerable) to an error that interrupted offboarding. */
export const STAFF_EXIT_REPORT_ON_ERROR = 'staffExitReport';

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
 *  - access grants               → ended at the staff record's school (FR-019),
 *                                  in this same transaction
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
  staff: {
    id: string;
    user_id: string | null;
    organization_id?: string | null;
  },
  tenantId: string,
  actorUserId: string,
): Promise<StaffOffboardingResult> {
  const now = new Date();
  const userId = staff.user_id;

  const outcome = await runOffboardingTransaction(prisma, async (tx) => {
    let actorScope: ActorOrganizationScope | null = null;
    if (userId) {
      actorScope = await authorizeOffboarding(
        tx,
        tenantId,
        actorUserId,
        userId,
        staff,
      );
      await assertOwnerRemainsAfterUserRemoval(tx, tenantId, userId);
    }
    // The tombstone stays a pure `deleted_at` stamp so the soft-delete write
    // remains exactly one concern; its BatchPayload is the return value.
    const tombstone = await tx.staff.updateMany({
      where: { id: staff.id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: now },
    });

    // The HR state transition repeats the tenant predicate the tombstone above
    // proved: the caller's tenant is the authority boundary for this row, so the
    // write carries it too (INV-TENANCY-001) instead of trusting the parameter.
    await tx.staff.update({
      where: { id: staff.id, tenant_id: tenantId },
      data: { employment_status: 'terminated', updated_at: now },
    });

    await tx.classes.updateMany({
      where: { class_teacher_id: staff.id, tenant_id: tenantId },
      data: { class_teacher_id: null, updated_at: now },
    });

    // Dormitory warden FKs point at retained staff rows, so the database FK
    // alone would preserve a stale assignment after offboarding. Clear each
    // role separately, inside this transaction and after the staff row lock;
    // the boarding update path acquires locks in the same order.
    if (tx.dormitories) {
      await tx.dormitories.updateMany({
        where: { tenant_id: tenantId, warden_id: staff.id },
        data: { warden_id: null, updated_at: now },
      });
      await tx.dormitories.updateMany({
        where: { tenant_id: tenantId, assistant_warden_id: staff.id },
        data: { assistant_warden_id: null, updated_at: now },
      });
    }

    if (!userId)
      return { tombstone, globallyDisabled: false, sessionsInScope: false };
    if (!actorScope) {
      throw new ForbiddenException('Staff offboarding requires actor context');
    }

    // INV-TENANCY-002: a school-scoped actor may cut only the grants that live
    // in their own school; only an explicit tenant-wide actor keeps the
    // tenant-wide cascade. There is no actorless compatibility path.
    const roleScope: Prisma.user_rolesWhereInput = !actorScope.tenantWide
      ? { organization_id: { in: actorScope.organizationIds } }
      : {};
    await tx.user_roles.deleteMany({
      where: { user_id: userId, tenant_id: tenantId, ...roleScope },
    });
    if (!staff.organization_id) {
      throw new ForbiddenException(
        'Cannot determine which school this staff record belongs to',
      );
    }
    await endExitGrants(tx, {
      tenantId,
      principalId: userId,
      actorId: actorUserId,
      schools: [staff.organization_id],
      includeTenantScope: actorScope.tenantWide,
      flowRef: staff.id,
      now,
    });

    // Deliberately cross-tenant: global identity state may be disabled only
    // after proving that the user has no legitimate role anywhere else.
    const remainingRoleCount = await tx.user_roles.count({
      where: { user_id: userId },
    });
    const globallyDisabled =
      remainingRoleCount === 0 &&
      (await canonicalErasureSurvivor(tx, userId)) === null;

    if (globallyDisabled) {
      // NOT filtered by profiles.tenant_id: that column is nullable, and a
      // profile created outside the staff-invite flow can carry null.
      await tx.profiles.updateMany({
        where: { id: userId },
        data: { status: 'archived', archived_at: now, updated_at: now },
      });
    }

    // user_sessions has tenant_id but no organization_id. A school-scoped
    // actor cannot safely end every session in a tenant where another school
    // grant survives; DB role checks make the removed grant unusable without
    // signing the user out of the other school.
    //
    // INV-TENANCY-001 (class IDENTITY_LIFECYCLE): `sessionsInScope` is reported
    // to the tenant in exit_report, so it may only restate the actor's OWN
    // scope. The cross-tenant grant count above can also end every session, but
    // that answer must not select a report status: the report is identical
    // whether or not a grant survives elsewhere.
    const sessionsInScope = actorScope.tenantWide;
    if (globallyDisabled || sessionsInScope) {
      await revokeAllUserSessions(tx, userId, {
        ...(globallyDisabled ? {} : { tenantId }),
        now,
        transactionClient: true,
        custodyActor: 'SERVER_POLICY',
      });
    }
    await tx.subject_assignments.updateMany({
      where: {
        teacher_user_id: userId,
        tenant_id: tenantId,
        is_active: true,
        ...(actorScope.tenantWide
          ? {}
          : {
              classes: {
                organization_id: { in: actorScope.organizationIds },
              },
            }),
      },
      data: { is_active: false, updated_at: now },
    });

    return { tombstone, globallyDisabled, sessionsInScope };
  }).catch((error: unknown) => {
    // Interrupted: the single transaction did not commit, so every V1 item is
    // reported INTERRUPTED (nothing is claimed done) and the error propagates.
    attachExitReport(error, {
      committed: false,
      hadIdentity: userId !== null,
      sessionsInScope: false,
      bff: null,
    });
    throw error;
  });

  if (userId && outcome.globallyDisabled) {
    await banAuthUser(supabase, userId, staff.id);
  }

  // revokeAllUserSessions runs revokeBffSessionsForScope inside the committed
  // transaction and throws on any BFF failure (rolling everything back), so a
  // commit with sessions in scope means no live BFF session of that scope
  // remains (REVOKED, NO_SESSIONS or NOT_INSTALLED all leave none).
  const exitOutcome: StaffExitOutcome = {
    committed: true,
    hadIdentity: userId !== null,
    sessionsInScope: outcome.sessionsInScope,
    bff: outcome.sessionsInScope ? 'REVOKED' : null,
  };
  return {
    count: outcome.tombstone.count,
    exit_report: buildStaffExitReport(exitOutcome),
  };
}

function attachExitReport(error: unknown, outcome: StaffExitOutcome): void {
  if (typeof error !== 'object' || error === null) return;
  try {
    Object.defineProperty(error, STAFF_EXIT_REPORT_ON_ERROR, {
      value: buildStaffExitReport(outcome),
      enumerable: false,
      configurable: true,
    });
  } catch {
    // A frozen error object keeps its original shape; the error still throws.
  }
}

/**
 * INV-TENANCY-002 — the actor's authority must come from the SCHOOL the staff
 * row belongs to.
 *
 * Before this, both sides of the check compared `tenant_id` only: a school-A
 * `admin` role row authorized deleting every role row, terminating employment,
 * revoking sessions and banning the Supabase auth user of a school-B teacher.
 * `staff.organization_id` is NOT NULL in the schema, so the school is known
 * exactly — and when a caller hands in a narrowed staff object that lacks it we
 * refuse rather than guess, because guessing here bans a person's account.
 *
 * A tenant-wide actor (`organization_id IS NULL`, the only tenant-wide grant)
 * keeps the tenant-wide ceiling. A school-scoped actor is measured against the
 * target's grants IN THEIR OWN SCHOOLS, which is exactly the blast radius the
 * cascade is then restricted to.
 */
async function authorizeOffboarding(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorUserId: string,
  targetUserId: string,
  staff: { id: string; organization_id?: string | null },
): Promise<ActorOrganizationScope> {
  const [actorRoleRows, targetRoles] = await Promise.all([
    tx.user_roles.findMany({
      // prisma-scan-allow-unbounded: distinct (role, school) pairs for one actor
      // in one tenant form a bounded set.
      where: { user_id: actorUserId, tenant_id: tenantId },
      select: { role: true, organization_id: true },
      distinct: ['role', 'organization_id'],
    }),
    tx.user_roles.groupBy({
      by: ['role', 'organization_id'],
      where: { user_id: targetUserId, tenant_id: tenantId },
    }),
  ]);
  const scope = scopeFromRoleRows(actorRoleRows);

  if (scope.tenantWide) {
    const actorRoles = actorRoleRows.map(({ role }) => role);
    for (const { role } of targetRoles) {
      assertActorCanMutateRole(actorRoles, role);
    }
    return scope;
  }

  const staffOrganizationId = staff.organization_id ?? null;
  if (staffOrganizationId === null) {
    throw new ForbiddenException(
      'Cannot determine which school this staff record belongs to',
    );
  }
  assertScopeCoversOrganization(
    scope,
    staffOrganizationId,
    "this staff member's school",
  );
  for (const row of targetRoles) {
    const rowOrganizationId = row.organization_id ?? null;
    // Rows outside the actor's schools (and tenant-wide grants) are not in the
    // cascade's blast radius below, so they are neither checked nor cut.
    if (rowOrganizationId === null) continue;
    if (!scope.organizationIds.includes(rowOrganizationId)) continue;
    assertActorCanMutateRole(
      rolesEffectiveInOrganization(actorRoleRows, rowOrganizationId),
      row.role,
    );
  }
  return scope;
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
      if (!isRetryableSerializationError(error)) throw error;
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
