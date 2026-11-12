import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { Tx } from './employment-appeal.helper';
import { type EvidenceItemKind } from './employment-investigation.rules';

/** Missing record and missing case role look the same: 404 (feature-16 Data Ownership). */
export const investigationNotFound = () =>
  new DomainException(
    ErrorCode.EMPLOYMENT_RECORD_NOT_FOUND,
    'Investigation not found',
  );

/** The investigation, only when the actor's school scope covers it (tenant AND school). */
export async function loadScopedInvestigation(
  tx: Tx,
  investigationId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const investigation = await tx.employment_investigations.findFirst({
    where: {
      id: investigationId,
      tenant_id: tenantId,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
  });
  if (!investigation) throw investigationNotFound();
  return investigation;
}

/**
 * The actor's staff row in the investigation's school. Only the assigned investigator
 * holds the case role that may complete; anyone else gets 404 (no case-role leak).
 */
export async function requireAssignedInvestigator(
  tx: Tx,
  tenantId: string,
  investigation: { organization_id: string; investigator_staff_id: string },
  actorUserId: string,
): Promise<{ id: string }> {
  const actor = await tx.staff.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: investigation.organization_id,
      user_id: actorUserId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!actor || actor.id !== investigation.investigator_staff_id) {
    throw investigationNotFound();
  }
  return actor;
}

/**
 * How many evidence, employee-response and accommodation items the investigation
 * holds at completion. The employee's permitted response and accommodation stay
 * attributable to this investigation through these counts and the closed item set.
 * Bounded: one group per item kind.
 */
export async function countInvestigationItems(
  tx: Tx,
  tenantId: string,
  investigation: { id: string; organization_id: string },
) {
  const groups = await tx.employment_evidence_items.groupBy({
    by: ['item_kind'],
    where: {
      tenant_id: tenantId,
      organization_id: investigation.organization_id,
      investigation_id: investigation.id,
    },
    _count: { _all: true },
  });
  const count = (kind: EvidenceItemKind) =>
    groups.find((group) => group.item_kind === kind)?._count._all ?? 0;
  return {
    evidence_item_count: count('evidence'),
    employee_response_count: count('employee_response'),
    accommodation_count: count('accommodation'),
  };
}

/** Value-free audit row, in the same transaction as the completion (FR-023). */
export function auditInvestigationCompleted(
  tx: Tx,
  tenantId: string,
  actorUserId: string,
  investigation: { staff_id: string; organization_id: string },
  counts: Record<string, number>,
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: actorUserId,
      action: 'employment.investigation.completed',
      resource_type: 'staff',
      resource_id: investigation.staff_id,
      school_id: investigation.organization_id,
      changes: counts,
      status: 'success',
    },
  });
}
