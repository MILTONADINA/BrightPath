import { Inject, Injectable } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import {
  staffOrganizationScopeWhere,
  staffTenantRelationWhere,
} from './staff-organization-scope.helper';
import {
  scheduleStaffExit,
  type StaffExitResult,
} from './staff-offboarding.helper';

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
 * account has nothing to fence. The intent id is reused, so a retried request
 * replays the scheduled exit instead of creating a second one.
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
          effectiveAt: exitInstantFor(input.effectiveDate, now).toISOString(),
          reason: `employment_transition.${input.transitionType}`,
        },
        now,
      },
    );
  }
}

/** Start of the effective date (UTC), never earlier than now. */
export function exitInstantFor(effectiveDate: string, now: Date): Date {
  const start = new Date(`${effectiveDate}T00:00:00.000Z`);
  return start.getTime() > now.getTime() ? start : now;
}
