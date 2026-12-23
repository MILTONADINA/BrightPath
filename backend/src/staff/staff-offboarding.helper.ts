import { randomUUID } from 'crypto';
import { ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { assertOwnerRemainsAfterUserRemoval } from '../auth/tenant-owner-continuity.guard';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import { bumpPrincipalAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import {
  exitFencingDue,
  type ExitTransitionState,
} from '../common/graph-employment-relationships-policy-helper';
import type { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import {
  employmentNotFound,
  replayOrRefuse,
  writeEmploymentAudit,
} from './employment-relationships.helper';
import {
  NO_STAFF_ORGANIZATION_SCOPE,
  staffOrganizationScopeWhere,
  staffTenantRelationWhere,
} from './staff-organization-scope.helper';
import {
  authorizeStaffExit,
  fencedGrantWhere,
} from './staff-offboarding-authorization.helper';
import {
  StaffBoundaryErrorCode,
  StaffBoundaryException,
} from './staff-boundary-errors';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { staffMutationIntent } from './staff-mutation-contract.helper';
import { canonicalErasureSurvivor } from '../gdpr/gdpr-canonical-membership.helper';
import { endExitGrants } from './staff-exit-grants.helper';

const logger = new Logger('StaffOffboarding');

/** Effectively permanent Supabase auth ban (~100 years). */
const BAN_DURATION = '876000h';
const SERIALIZABLE_ATTEMPTS = 3;
const DUE_EXIT_BATCH_MAX = 100;

/**
 * US-17.2 / FR-013 (BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001): staff exit never
 * erases authority as a side effect of the employment change.
 *
 * DELETE /staff/:id used to tombstone the staff row and deleteMany the user's
 * grants in the same call. It now only SCHEDULES the durable, cancellable exit
 * transition (`hr_exit_transitions`, via EmploymentRelationshipsExitService)
 * with an effective instant. Until that instant grants and sessions keep
 * working and the exit can be cancelled through DELETE /hr/employments/:id/exit.
 *
 * At the effective boundary `fenceStaffExit` is the explicit grant/session
 * revocation transition. In one serializable transaction it:
 *  - re-checks the scheduling actor's authority and the owner-continuity rule;
 *  - fences only THIS tenant's grants (and only the actor's schools for a
 *    school-scoped actor) — other tenants' grants are never touched;
 *  - ends the access grants at the school of this staff record (FR-019), by
 *    appended facts; the last current school administrator is refused;
 *  - ends this tenant's sessions (all sessions only when no grant remains in
 *    any tenant, which also archives the profile and later bans the identity;
 *    the tenant-visible outcome is the same either way — INV-TENANCY-001,
 *    class IDENTITY_LIFECYCLE);
 *  - ends active memberships (class-teacher/warden pointers, active subject
 *    assignments are deactivated, not deleted);
 *  - marks staff.employment_status 'terminated' and the employment 'ended'
 *    WITHOUT deleting or tombstoning them, so employment, academic and
 *    financial history rows are retained;
 *  - moves the transition to 'effected' with a fencing_event_ref and writes
 *    the audit fact atomically with opaque identifiers only (FR-004).
 */

export interface StaffExitRequest {
  intentId: string;
  effectiveAt: string;
  reason: string;
}

export interface StaffExitDeps {
  prisma: PrismaService;
  supabase: SupabaseClient;
  exitService: Pick<EmploymentRelationshipsExitService, 'schedule'>;
}

export interface StaffExitResult {
  transition_id: string;
  employment_id: string;
  staff_id: string;
  state: ExitTransitionState;
  effective_at: string;
  fenced: boolean;
}

export async function scheduleStaffExit(
  deps: StaffExitDeps,
  input: {
    tenantId: string;
    actorUserId: string;
    staffId: string;
    scope: ActorOrganizationScope;
    request: StaffExitRequest;
    now?: Date;
  },
): Promise<StaffExitResult> {
  const { prisma } = deps;
  const { tenantId, actorUserId, staffId, scope, request } = input;
  const now = input.now ?? new Date();

  const staff = await prisma.staff.findFirst({
    where: {
      id: staffId,
      tenant_id: tenantId,
      deleted_at: null,
      ...staffTenantRelationWhere(tenantId, staffOrganizationScopeWhere(scope)),
    },
    select: { id: true, user_id: true, organization_id: true },
  });
  if (!staff) throw employmentNotFound();

  // Ceiling at scheduling time: nobody schedules a fence they could not apply.
  await authorizeStaffExit(prisma, tenantId, actorUserId, staff.user_id, staff);

  const employmentId = await resolveExitEmployment(
    prisma,
    tenantId,
    scope,
    staff,
    request.intentId,
  );
  const transition = await deps.exitService.schedule(
    tenantId,
    scope,
    employmentId,
    {
      intent_id: request.intentId,
      effective_at: request.effectiveAt,
      reason: request.reason,
    },
    actorUserId,
    now,
  );

  let state = transition.state as ExitTransitionState;
  if (exitFencingDue({ state, effective_at: transition.effective_at }, now)) {
    const fenced = await fenceStaffExit(
      prisma,
      deps.supabase,
      tenantId,
      transition.id,
      now,
    );
    state = fenced.state;
  }
  return {
    transition_id: transition.id,
    employment_id: transition.employment_id,
    staff_id: staff.id,
    state,
    effective_at: transition.effective_at.toISOString(),
    fenced: state === 'effected',
  };
}

/**
 * The exit attaches to the staff row's ACTIVE employment. A replayed intent
 * resolves to the employment it was first bound to, which must belong to this
 * same staff row (otherwise the intent names a different request).
 */
export async function resolveExitEmployment(
  prisma: Prisma.TransactionClient,
  tenantId: string,
  scope: ActorOrganizationScope,
  staff: { id: string; organization_id: string },
  intentId: string,
): Promise<string> {
  const prior = await prisma.hr_exit_transitions.findFirst({
    where: {
      tenant_id: tenantId,
      intent_id: intentId,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
  });
  if (prior) {
    const bound = await prisma.hr_employments.findFirst({
      where: {
        id: prior.employment_id,
        tenant_id: tenantId,
        organization_id: prior.organization_id,
      },
      select: { staff_id: true },
    });
    replayOrRefuse(prior, bound?.staff_id === staff.id);
    return prior.employment_id;
  }
  const employment = await prisma.hr_employments.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
      status: 'active',
    },
    select: { id: true },
    orderBy: [{ effective_from: 'desc' }, { id: 'desc' }],
  });
  if (!employment) {
    throw new StaffBoundaryException(
      StaffBoundaryErrorCode.EXIT_EMPLOYMENT_REQUIRED,
      'This staff member has no active employment relationship to exit',
    );
  }
  return employment.id;
}

export interface StaffExitFenceOutcome {
  transitionId: string;
  state: ExitTransitionState;
  grantsFenced: number;
}

/** Apply the effective-boundary fence for one due transition (idempotent). */
export async function fenceStaffExit(
  prisma: PrismaService,
  supabase: SupabaseClient,
  tenantId: string,
  transitionId: string,
  now: Date = new Date(),
): Promise<StaffExitFenceOutcome> {
  const outcome = await runSerializable(prisma, async (tx) => {
    const transition = await tx.hr_exit_transitions.findFirst({
      where: { id: transitionId, tenant_id: tenantId },
    });
    if (!transition) throw employmentNotFound();
    const state = transition.state as ExitTransitionState;
    if (
      !exitFencingDue({ state, effective_at: transition.effective_at }, now)
    ) {
      return {
        transitionId,
        state,
        grantsFenced: 0,
        banUserId: null,
        staffId: null,
      };
    }
    const organizationId = transition.organization_id;
    const employment = await tx.hr_employments.findFirst({
      where: {
        id: transition.employment_id,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      select: { id: true, staff_id: true },
    });
    if (!employment) throw employmentNotFound();
    const staff = await tx.staff.findFirst({
      where: {
        id: employment.staff_id,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      select: { id: true, user_id: true, organization_id: true },
    });
    if (!staff) throw employmentNotFound();

    const userId = staff.user_id;
    const scope = await authorizeStaffExit(
      tx,
      tenantId,
      transition.actor_id,
      userId,
      staff,
    );
    if (userId) await assertOwnerRemainsAfterUserRemoval(tx, tenantId, userId);

    // HR state transitions — rows are retained, never deleted or tombstoned.
    await tx.staff.updateMany({
      where: {
        id: staff.id,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      data: { employment_status: 'terminated', updated_at: now },
    });
    await tx.hr_employments.updateMany({
      where: {
        id: employment.id,
        tenant_id: tenantId,
        organization_id: organizationId,
        status: 'active',
      },
      data: { status: 'ended', updated_at: now },
    });
    await endActiveMemberships(tx, tenantId, staff.id, now);

    let grantsFenced = 0;
    // INV-TENANCY-001 (class IDENTITY_LIFECYCLE): this audit row is tenant
    // scope, so it records only the tenant-scoped fact — whether THIS tenant's
    // sessions ended. The cross-tenant grant count decides `globallyDisabled`
    // and the all-tenant revoke below; its answer is never written here, or a
    // tenant auditor would learn whether a grant survives elsewhere.
    let sessions: 'none' | 'revoked' = 'none';
    let banUserId: string | null = null;
    if (userId) {
      const fenced = await tx.user_roles.deleteMany({
        where: fencedGrantWhere(tenantId, userId, scope),
      });
      const ended = await endExitGrants(tx, {
        tenantId,
        principalId: userId,
        actorId: transition.actor_id,
        schools: [organizationId],
        includeTenantScope: scope.tenantWide,
        flowRef: transition.id,
        now,
      });
      grantsFenced = fenced.count + ended;
      // Deliberately cross-tenant READ: global identity state may be disabled
      // only after proving no legitimate grant remains in any tenant.
      const remaining = await tx.user_roles.count({
        where: { user_id: userId },
      });
      const globallyDisabled =
        remaining === 0 &&
        (await canonicalErasureSurvivor(tx, userId)) === null;
      if (globallyDisabled) {
        await tx.profiles.updateMany({
          where: { id: userId },
          data: { status: 'archived', archived_at: now, updated_at: now },
        });
        banUserId = userId;
      }
      // user_sessions has tenant_id but no organization_id: a school-scoped
      // actor cannot end sessions another school's surviving grant relies on.
      if (globallyDisabled || scope.tenantWide) {
        await revokeAllUserSessions(tx, userId, {
          ...(globallyDisabled ? {} : { tenantId }),
          now,
          transactionClient: true,
          custodyActor: 'SERVER_POLICY',
        });
        sessions = scope.tenantWide ? 'revoked' : 'none';
      }
      await tx.subject_assignments.updateMany({
        where: {
          teacher_user_id: userId,
          tenant_id: tenantId,
          is_active: true,
          ...(scope.tenantWide
            ? {}
            : { classes: { organization_id: { in: scope.organizationIds } } }),
        },
        data: { is_active: false, updated_at: now },
      });
    }

    const fencingEventRef = randomUUID();
    const moved = await tx.hr_exit_transitions.updateMany({
      where: {
        id: transition.id,
        tenant_id: tenantId,
        organization_id: organizationId,
        state: 'scheduled',
      },
      data: { state: 'effected', fencing_event_ref: fencingEventRef },
    });
    if (moved.count !== 1) {
      throw new ConflictException(
        'The exit changed concurrently; retry the request',
      );
    }
    // FR-003 (feature 36): offboarded assignments stop authorizing at the next request.
    if (userId && grantsFenced > 0) {
      await bumpPrincipalAuthority(tx, {
        tenantId,
        principalId: userId,
        reason: 'ASSIGNMENT',
        actorUserId: transition.actor_id,
      });
    }
    await writeEmploymentAudit(tx, {
      tenantId,
      organizationId,
      actorId: transition.actor_id,
      action: 'employment.exit.fence',
      resourceType: 'hr_exit_transition',
      resourceId: transition.id,
      changes: {
        grants_fenced: grantsFenced,
        sessions,
        fencing_event_ref: fencingEventRef,
        transition_ref: transition.id,
        scope: scope.tenantWide ? 'tenant' : 'school',
      },
    });
    return {
      transitionId,
      state: 'effected' as const,
      grantsFenced,
      banUserId,
      staffId: staff.id,
    };
  });

  if (outcome.banUserId && outcome.staffId) {
    await banAuthUser(supabase, outcome.banUserId, outcome.staffId);
  }
  return {
    transitionId: outcome.transitionId,
    state: outcome.state,
    grantsFenced: outcome.grantsFenced,
  };
}

/**
 * Boundary processor for exits scheduled in the future. DISABLED until a
 * scheduler registration is approved (wiring.md): it is a cross-tenant
 * control-plane read, so it needs a closed catalogue class. Each fence itself
 * re-derives tenant/school scope from the stored transition.
 */
export async function processDueStaffExits(
  prisma: PrismaService,
  supabase: SupabaseClient,
  now: Date = new Date(),
  limit = 50,
): Promise<{ fenced: number; refused: number }> {
  const due = await prisma.hr_exit_transitions.findMany({
    where: { state: 'scheduled', effective_at: { lte: now } },
    select: { id: true, tenant_id: true },
    orderBy: [{ effective_at: 'asc' }, { id: 'asc' }],
    take: Math.min(Math.max(limit, 1), DUE_EXIT_BATCH_MAX),
  });
  let fenced = 0;
  let refused = 0;
  for (const row of due) {
    try {
      const result = await fenceStaffExit(
        prisma,
        supabase,
        row.tenant_id,
        row.id,
        now,
      );
      if (result.state === 'effected') fenced += 1;
    } catch (error) {
      // Stays 'scheduled' (visible, never reported as fenced). Opaque id only.
      refused += 1;
      const name = error instanceof Error ? error.name : 'UnknownError';
      logger.error(
        `Staff exit fence refused for transition ${row.id}: ${name}`,
      );
    }
  }
  return { fenced, refused };
}

/** End active memberships that point at the staff row; history is retained. */
async function endActiveMemberships(
  tx: Prisma.TransactionClient,
  tenantId: string,
  staffId: string,
  now: Date,
): Promise<void> {
  await tx.classes.updateMany({
    where: { class_teacher_id: staffId, tenant_id: tenantId },
    data: { class_teacher_id: null, updated_at: now },
  });
  if (tx.dormitories) {
    await tx.dormitories.updateMany({
      where: { tenant_id: tenantId, warden_id: staffId },
      data: { warden_id: null, updated_at: now },
    });
    await tx.dormitories.updateMany({
      where: { tenant_id: tenantId, assistant_warden_id: staffId },
      data: { assistant_warden_id: null, updated_at: now },
    });
  }
}

async function runSerializable<T>(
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
 * Best-effort Supabase auth ban AFTER the fence committed, so a provider outage
 * cannot roll back a revocation that landed. Failures are logged with opaque
 * identifiers only (supabase-js resolves with { error }; it does not throw).
 */
async function banAuthUser(
  supabase: SupabaseClient,
  userId: string,
  staffId: string,
): Promise<void> {
  try {
    const { error } = await supabase.auth.admin.updateUserById(userId, {
      ban_duration: BAN_DURATION,
    });
    if (error) {
      logger.error(
        `Staff exit: auth ban failed for user ${userId} (staff ${staffId})`,
      );
    }
  } catch {
    logger.error(
      `Staff exit: auth ban failed for user ${userId} (staff ${staffId})`,
    );
  }
}

/** Deny-by-default helper for callers that reach remove() without a request. */
export function exitRequestRequired(): StaffBoundaryException {
  return new StaffBoundaryException(
    StaffBoundaryErrorCode.EXIT_REQUEST_REQUIRED,
    'A staff exit needs an Idempotency-Key, an effective instant and a reason',
  );
}

/**
 * Server-derived arguments of DELETE /staff/:id after the controller id:
 * tenant and actor from the verified principal, the intent from the declared
 * Idempotency-Key, school scope from RolesGuard (never from the client).
 */
export function staffExitArguments(
  req: {
    user?: { tenant_id?: string | null; sub?: string | null };
    organizationScope?: ActorOrganizationScope;
  },
  exit: { effective_at: string; reason: string },
): [string, string, StaffExitRequest, ActorOrganizationScope] {
  return [
    requireTenantId(req.user?.tenant_id),
    requireActorId(req.user?.sub),
    {
      intentId: staffMutationIntent(req),
      effectiveAt: exit.effective_at,
      reason: exit.reason,
    },
    req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
  ];
}

// Feature 42 FR-017: the immediate offboarding path and its per-item exit
// report live in their own helper; re-exported so existing callers and specs
// keep importing from this module.
export {
  offboardStaff,
  STAFF_EXIT_REPORT_ON_ERROR,
  type StaffOffboardingResult,
} from './staff-offboarding-exit-report.helper';
