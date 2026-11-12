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
import {
  EMPLOYMENT_RESTORATION_REMEDY_KINDS,
  type EmploymentRestorationRemedyKind,
  type EmploymentRestorationRemedyStatus,
} from './dto/employment-restoration-remedy.dto';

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

/** A stored remedy row, with the follow-up the caller must not skip (FR-014). */
export function toRemedyRecord(row: {
  id: string;
  restoration_id: string;
  kind: string;
  status: string;
  reason: string | null;
  reconciled_by: string | null;
  reconciled_at: Date | null;
}) {
  return {
    id: row.id,
    restoration_id: row.restoration_id,
    kind: row.kind as EmploymentRestorationRemedyKind,
    status: row.status as EmploymentRestorationRemedyStatus,
    reason: row.reason,
    reconciled_by: row.reconciled_by,
    reconciled_at: row.reconciled_at,
    // An access remedy never recreates a revoked grant (edge case: restoration after
    // a dismissal); a separate, authorized human grant is required.
    requires_separate_grant: row.kind === 'access',
  };
}

/** The remedies of one restoration; bounded by the four remedy kinds. */
export async function loadRestorationRemedies(
  tx: Tx,
  tenantId: string,
  restoration: { id: string; organization_id: string },
) {
  const rows = await tx.employment_restoration_remedies.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: restoration.organization_id,
      restoration_id: restoration.id,
    },
    orderBy: [{ kind: 'asc' }],
    take: EMPLOYMENT_RESTORATION_REMEDY_KINDS.length,
  });
  return rows.map(toRemedyRecord);
}

/** A stored restoration returned together with its remedies (replay path). */
export async function withRestorationRemedies<
  R extends { id: string; organization_id: string },
>(tx: Tx, tenantId: string, restoration: R) {
  return {
    ...restoration,
    remedies: await loadRestorationRemedies(tx, tenantId, restoration),
  };
}

/**
 * feature-16 FR-014: record the restoration as a NEW row linked to the upheld appeal,
 * and one pending remedy row per requested kind. Nothing here edits the original
 * transition, writes user_roles, or calls payroll: each remedy is a separate work item
 * reconciled later by its own act. Duplicate kinds are collapsed (the DTO refuses them).
 */
export async function createRestorationWithRemedies(
  tx: Tx,
  args: {
    tenantId: string;
    appeal: { id: string; staff_id: string; organization_id: string };
    intentId: string;
    actorUserId: string;
    remedies: readonly EmploymentRestorationRemedyKind[];
  },
) {
  const kinds = EMPLOYMENT_RESTORATION_REMEDY_KINDS.filter((kind) =>
    args.remedies.includes(kind),
  );
  if (kinds.length === 0) {
    throw new BadRequestException('Name at least one restoration remedy');
  }
  const restoration = await tx.employment_restorations.create({
    data: {
      tenant_id: args.tenantId,
      organization_id: args.appeal.organization_id,
      staff_id: args.appeal.staff_id,
      appeal_id: args.appeal.id,
      intent_id: args.intentId,
      restored_by: args.actorUserId,
    },
  });
  await tx.employment_restoration_remedies.createMany({
    data: kinds.map((kind) => ({
      tenant_id: args.tenantId,
      organization_id: args.appeal.organization_id,
      restoration_id: restoration.id,
      kind,
    })),
  });
  return withRestorationRemedies(tx, args.tenantId, restoration);
}
