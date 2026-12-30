import type { AuditLogTx } from '../audit/integrity/audit-legacy-with-fact.helper';
import { Prisma, type fee_policy_versions } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';

export interface FeePolicyDrafter {
  created_by: string;
  updated_by: string;
}

/**
 * PUBLISH-AC-001 / LB-07: the approver must be a different person from whoever
 * created or last edited the draft. Draft-edit authority alone never publishes;
 * the route also requires the distinct `finance.fee.publish` capability.
 */
export function assertSeparationOfDuties(
  actorId: string,
  draft: FeePolicyDrafter,
): void {
  if (actorId === draft.created_by || actorId === draft.updated_by) {
    throw new DomainException(
      ErrorCode.FINANCE_SEPARATION_OF_DUTIES,
      'A fee policy must be published by someone other than its drafter',
    );
  }
}

/** Optimistic revision check failure: the caller saw a stale draft. */
export function feePolicyRevisionConflict(): DomainException {
  return new DomainException(
    ErrorCode.FINANCE_FEE_POLICY_VERSION_CONFLICT,
    'Fee policy draft changed; reload and retry',
  );
}

/** A type alias (not an interface) so it is assignable to Prisma's JSON input type. */
export type FeePolicyLine = {
  name: string;
  category: string;
  amount: string;
} & (
  | { fee_structure_id: string; billing_frequency: string }
  | { fee_item_id: string }
);

/**
 * FR-016: a published version with a structure line that froze no frequency
 * can issue nothing, so publishing its draft again must make a new version.
 */
export function lacksFrozenFrequency(lines: Prisma.JsonValue): boolean {
  return (
    Array.isArray(lines) &&
    lines.some((entry) => {
      const line = (entry ?? {}) as Record<string, unknown>;
      return !!line.fee_structure_id && !line.billing_frequency;
    })
  );
}

/** Freezes each fee's name, category and exact amount into the published version. */
export function snapshotFeeLines(
  fees: ReadonlyArray<{
    id: string;
    name: string;
    category: string;
    amount: Prisma.Decimal;
    billing_frequency: string;
  }>,
): FeePolicyLine[] {
  return fees.map((fee) => ({
    fee_structure_id: fee.id,
    // FR-019.a: how often it bills is frozen with the amount.
    billing_frequency: fee.billing_frequency,
    name: fee.name,
    category: fee.category,
    amount: fee.amount.toFixed(2),
  }));
}

/** The same frozen copy of a fee item; its grade and term never change on that row. */
export function snapshotItemLines(
  items: ReadonlyArray<{
    id: string;
    name: string;
    category: string;
    amount: Prisma.Decimal;
  }>,
): FeePolicyLine[] {
  return items.map((item) => ({
    fee_item_id: item.id,
    name: item.name,
    category: item.category,
    amount: item.amount.toFixed(2),
  }));
}

/**
 * The immutable published copy of one draft revision. It is a new row: the
 * draft, older versions and invoices already issued from them are not touched.
 */
export function publishedVersionData(
  draft: fee_policy_versions,
  approverId: string,
  versionNo: number,
  lines: FeePolicyLine[],
): Prisma.fee_policy_versionsUncheckedCreateInput {
  return {
    tenant_id: draft.tenant_id,
    policy_id: draft.policy_id,
    status: 'published',
    revision: draft.revision,
    version_no: versionNo,
    organization_id: draft.organization_id,
    academic_year_id: draft.academic_year_id,
    name: draft.name,
    cohort_grade_level_id: draft.cohort_grade_level_id,
    cohort_all_grades: draft.cohort_all_grades,
    currency: draft.currency,
    due_rule: draft.due_rule,
    due_offset: draft.due_offset,
    discount_precedence: draft.discount_precedence,
    fee_structure_ids: draft.fee_structure_ids,
    fee_item_ids: draft.fee_item_ids,
    lines,
    created_by: draft.created_by,
    updated_by: approverId,
    published_by: approverId,
    published_at: new Date(),
  };
}

export type FeePolicyAuditAction =
  | 'finance.fee_policy.draft_created'
  | 'finance.fee_policy.draft_updated'
  | 'finance.fee_policy.published';

/**
 * Audit fact written on the effect's own transaction, so the effect and its
 * audit row commit or roll back together. Opaque identifiers only: no amount,
 * name or personal data.
 */
export function writeFeePolicyAudit(
  tx: AuditLogTx,
  fact: {
    tenantId: string;
    actorId: string;
    resourceId: string;
    organizationId: string | null;
    action: FeePolicyAuditAction;
  },
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: fact.tenantId,
      user_id: fact.actorId,
      action: fact.action,
      resource_type: 'FeePolicyVersion',
      resource_id: fact.resourceId,
      school_id: fact.organizationId,
      status: 'success',
    },
  });
}
