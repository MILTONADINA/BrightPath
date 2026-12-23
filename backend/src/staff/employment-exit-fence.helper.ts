import { Inject, Injectable } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import {
  staffOrganizationScopeWhere,
  staffTenantRelationWhere,
} from './staff-organization-scope.helper';
import type { Prisma } from '@prisma/client';
import {
  resolveExitEmployment,
  scheduleStaffExit,
  type StaffExitResult,
} from './staff-offboarding.helper';
import { authorizeStaffExit } from './staff-offboarding-authorization.helper';
import { notSchedulable } from './employment-relationships-exit.helper';
import {
  assertExitWithinCeiling,
  assertSchoolKeepsAdministrator,
} from './staff-exit-grants.helper';

export interface ExitFenceFromTransition {
  tenantId: string;
  actorUserId: string;
  staffId: string;
  scope: ActorOrganizationScope;
  intentId: string;
  transitionType: string;
  /** YYYY-MM-DD effective date of the recorded exit transition. */
  effectiveDate: string;
}

/**
 * feature-16 FR-008 (BP-EMPLOYMENT-EXIT-CUSTODY-001): a recorded exit
 * transition drives the existing offboarding fence (staff-offboarding.helper)
 * instead of leaving the leaver's grants and sessions live. CTO ruling
 * 2026-12-18: the fence covers every access by default; only access feature 16
 * explicitly grants a former employee through a path needing no active
 * employment grant survives, and no such path exists in this build. An exit dated today
 * or earlier fences now; a future-dated exit is scheduled at that date's start
 * (UTC) and stays cancellable until its boundary. A staff row with no login
 * account has nothing to fence. The intent id and its stored instant are
 * reused, so a retried request replays the scheduled exit instead of creating
 * a second one or refusing as a different request.
 */
@Injectable()
export class EmploymentExitFenceTrigger {
  constructor(
    private readonly prisma: PrismaService,
    @Inject('SUPABASE_CLIENT') private readonly supabase: SupabaseClient,
    private readonly exitService: EmploymentRelationshipsExitService,
  ) {}

  async fromTransition(
    input: ExitFenceFromTransition,
    now: Date = new Date(),
  ): Promise<StaffExitResult | null> {
    const staff = await this.prisma.staff.findFirst({
      where: {
        id: input.staffId,
        tenant_id: input.tenantId,
        deleted_at: null,
        ...staffTenantRelationWhere(
          input.tenantId,
          staffOrganizationScopeWhere(input.scope),
        ),
      },
      select: { user_id: true },
    });
    if (!staff?.user_id) return null;
    const reason = `employment_transition.${input.transitionType}`;
    // A retry replays the instant this intent's exit stored on first call, so
    // an exit dated today or earlier is not re-dated to a fresh `now` (409).
    const prior = await this.prisma.hr_exit_transitions.findFirst({
      where: {
        tenant_id: input.tenantId,
        intent_id: input.intentId,
        reason,
        ...requiredOrganizationRecordScopeWhere(input.scope),
      },
      select: { effective_at: true },
    });
    return scheduleStaffExit(
      {
        prisma: this.prisma,
        supabase: this.supabase,
        exitService: this.exitService,
      },
      {
        tenantId: input.tenantId,
        actorUserId: input.actorUserId,
        staffId: input.staffId,
        scope: input.scope,
        request: {
          intentId: input.intentId,
          effectiveAt: exitInstantFor(
            input.effectiveDate,
            now,
            prior?.effective_at,
          ).toISOString(),
          reason,
        },
        now,
      },
    );
  }
}

/**
 * Start of the effective date (UTC), never earlier than now. An instant
 * already stored for this intent on or after that start is the replayed fact:
 * a retry returns it instead of a later `now` (CTO ruling 2026-12-18).
 */
export function exitInstantFor(
  effectiveDate: string,
  now: Date,
  stored?: Date | null,
): Date {
  const start = new Date(`${effectiveDate}T00:00:00.000Z`);
  if (start.getTime() > now.getTime()) return start;
  if (stored && stored.getTime() >= start.getTime()) return stored;
  return now;
}

/**
 * FR-008 preflight, run inside the recording transaction after the transition
 * rules pass and before any write. A lasting fence refusal (the actor's rank
 * ceiling, no active employment, another scheduled exit, the school's last
 * current administrator) refuses the request,
 * so no exit fact is committed that the fence would refuse on every retry. A
 * change committed concurrently between the two can still make the fence
 * refuse after the fact is recorded: that request surfaces the error and a
 * retry replays the fact and re-drives the fence.
 */
export async function assertExitFenceable(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    actorUserId: string;
    scope: ActorOrganizationScope;
    intentId: string;
    staff: { id: string; organization_id: string; user_id: string | null };
  },
): Promise<void> {
  const { tenantId, staff } = input;
  if (!staff.user_id) return;
  await authorizeStaffExit(
    tx,
    tenantId,
    input.actorUserId,
    staff.user_id,
    staff,
  );
  const removal = {
    tenantId,
    organizationId: staff.organization_id,
    principalId: staff.user_id,
    now: new Date(),
  };
  await assertSchoolKeepsAdministrator(tx, removal);
  await assertExitWithinCeiling(tx, {
    ...removal,
    actorId: input.actorUserId,
  });
  const employmentId = await resolveExitEmployment(
    tx,
    tenantId,
    input.scope,
    staff,
    input.intentId,
  );
  const other = await tx.hr_exit_transitions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: staff.organization_id,
      employment_id: employmentId,
      state: 'scheduled',
      intent_id: { not: input.intentId },
    },
    select: { id: true },
  });
  if (other) throw notSchedulable();
}
