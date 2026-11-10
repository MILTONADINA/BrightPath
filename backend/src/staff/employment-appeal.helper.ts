import { BadRequestException, ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  staffOrganizationScopeWhere,
  staffTenantRelationWhere,
} from './staff-organization-scope.helper';
import { assertMayOpenAppeal } from './employment-appeal.rules';
import { CreateEmploymentAppealDto } from './dto/employment-appeal.dto';
import { appendAppealEvent } from './employment-appeal-history.helper';

export type Tx = Prisma.TransactionClient;

/** Staff row visible to the actor's school scope; anything else is not found. */
export async function loadScopedStaff(
  tx: Tx,
  tenantId: string,
  scope: ActorOrganizationScope,
  staffId: string,
): Promise<{ id: string; organization_id: string } | null> {
  return tx.staff.findFirst({
    where: {
      id: staffId,
      tenant_id: tenantId,
      deleted_at: null,
      ...staffTenantRelationWhere(tenantId, staffOrganizationScopeWhere(scope)),
    },
    select: { id: true, organization_id: true },
  });
}

/** Loads the appeal only when the actor's school scope covers its staff member. */
export async function loadScopedAppeal(
  tx: Tx,
  appealId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const appeal = await tx.employment_appeals.findFirst({
    where: { id: appealId, tenant_id: tenantId },
  });
  if (!appeal) throw new BadRequestException('Employment appeal not found');
  const inScope = await loadScopedStaff(tx, tenantId, scope, appeal.staff_id);
  if (!inScope) throw new BadRequestException('Employment appeal not found');
  return appeal;
}

/** Value-free audit row for an appeal event (FR-023). */
export function auditAppealEvent(
  tx: Tx,
  tenantId: string,
  actorUserId: string,
  appeal: { staff_id: string; organization_id: string },
  event: 'opened' | 'resolved' | 'restored',
  changes: Record<string, string>,
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: actorUserId,
      action: `employment_appeal.${event}`,
      resource_type: 'staff',
      resource_id: appeal.staff_id,
      school_id: appeal.organization_id,
      changes,
      status: 'success',
    },
  });
}

/**
 * Opens an appeal against one transition. A replay of the same intent returns the
 * stored appeal; reuse for a different staff member or transition is refused.
 */
export async function openAppealInTransaction(
  tx: Tx,
  staffId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  dto: CreateEmploymentAppealDto,
  actorUserId: string,
) {
  const staff = await loadScopedStaff(tx, tenantId, scope, staffId);
  if (!staff) throw new BadRequestException('Staff member not found');

  const replay = await tx.employment_appeals.findFirst({
    where: { tenant_id: tenantId, intent_id: dto.intent_id },
  });
  if (replay) {
    if (
      replay.staff_id === staff.id &&
      replay.appealed_transition_id === dto.appealed_transition_id
    ) {
      return replay;
    }
    throw new ConflictException(
      'This intent id was already used for a different appeal',
    );
  }

  const transition = await tx.employment_transitions.findFirst({
    where: {
      id: dto.appealed_transition_id,
      tenant_id: tenantId,
      staff_id: staff.id,
    },
    select: {
      id: true,
      recorded_by: true,
      transition_type: true,
      effective_date: true,
      policy_version_id: true,
    },
  });
  if (!transition) {
    throw new BadRequestException('Employment transition not found');
  }
  assertMayOpenAppeal(actorUserId, transition.recorded_by);

  const appeal = await tx.employment_appeals.create({
    data: {
      tenant_id: tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
      appealed_transition_id: transition.id,
      intent_id: dto.intent_id,
      decided_by: transition.recorded_by,
      opened_by: actorUserId,
    },
  });
  // Version 1 snapshots the appealed decision so later changes cannot rewrite it.
  await appendAppealEvent(tx, {
    tenantId,
    appeal,
    kind: 'received',
    intentId: dto.intent_id,
    actorUserId,
    snapshot: {
      appealed_transition_id: transition.id,
      transition_type: transition.transition_type,
      effective_date: transition.effective_date.toISOString().slice(0, 10),
      policy_version_id: transition.policy_version_id,
    },
  });
  await auditAppealEvent(tx, tenantId, actorUserId, appeal, 'opened', {});
  return appeal;
}
