import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { schoolGrantActor } from '../common/school-grant-actor.helper';

type RuleActor = ReturnType<typeof schoolGrantActor>;

/** Structural row shape so the helper stays independent of the Prisma client. */
export type RuleRow = {
  id: string;
  version: number;
  state: string;
  period_days: number;
  lawful_basis: string;
  basis_reason: string;
  drafted_by: string | null;
  approved_by: string | null;
  approved_at: Date | null;
  valid_from: Date | null;
  valid_to: Date | null;
  terminated_by: string | null;
  terminate_reason: string | null;
};

/**
 * PROVISIONAL: the rule lane acts at the actor's one granted school. A
 * tenant-wide or multi-school scope is refused until the owner decides how
 * the lane picks a school.
 */
export function ruleSchool(actor: RuleActor): string {
  const ids = actor.scope.organizationIds;
  if (actor.scope.tenantWide || ids.length !== 1) {
    throw new DomainException(
      ErrorCode.TENANT_RESTRICTION_CONFLICT,
      'The rule lane needs exactly one granted school.',
    );
  }
  return ids[0];
}

export function ruleView(row: RuleRow) {
  return {
    id: row.id,
    version: row.version,
    state: row.state,
    period_days: row.period_days,
    lawful_basis: row.lawful_basis,
    basis_reason: row.basis_reason,
    drafted_by: row.drafted_by,
    approved_by: row.approved_by,
    approved_at: row.approved_at,
    valid_from: row.valid_from,
    valid_to: row.valid_to,
    terminated_by: row.terminated_by,
    terminate_reason: row.terminate_reason,
  };
}

export function writeRuleAudit(
  tx: Prisma.TransactionClient,
  actor: RuleActor,
  row: RuleRow,
  action: 'CREATE' | 'UPDATE',
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.userId,
      action,
      resource_type: 'sync.retention_rule',
      resource_id: row.id,
      changes: { state: row.state, version: row.version },
      status: 'success',
    },
  });
}
