import { ConductGateError } from './conduct-errors';
import type { ConductPolicyVersion } from './conduct-policy-version.policy';

/**
 * FR-007 / FR-012 / US-60.5 (BP-BLUEPRINT-0740-001, 0743-OUTCOME-EXECUTE-001).
 * Approval and execution are separate authorities. Execution applies only the
 * exact approved outcome of a current, substantiated finding and is refused
 * before any effect when permission, stay, overturn or rights gates fail.
 * A fine is exact decimal money on its own financial effect, never a sanction
 * field; counseling is support and is never an allowed sanction type.
 */
export interface OutcomeApproval {
  id: string;
  findingId: string;
  approverId: string;
  executorId: string | null;
  outcomeType: string;
  reason: string;
  localInterval: string;
  conditions: string | null;
  /** Money is never part of a sanction. Presence is refused. */
  fine?: unknown;
}

export interface FindingState {
  id: string;
  status: 'substantiated' | 'not_substantiated' | 'dismissed' | 'overturned';
}

export interface ExecutionContext {
  finding: FindingState;
  outcome: OutcomeApproval;
  /** Only the permitted outcome types are read from the policy in force. */
  policy: Pick<ConductPolicyVersion, 'allowedOutcomeTypes'>;
  executorHasPermission: boolean;
  stayActive: boolean;
  protectedRightsConflict: boolean;
}

/** Support outcomes: never a sanction, even when a policy lists them. */
const SUPPORT_OUTCOME_TYPES = ['counseling', 'counselling'];

/** Validate that an approved outcome may exist at all under the policy. */
function assertOutcomeApproval(
  outcome: OutcomeApproval,
  policy: Pick<ConductPolicyVersion, 'allowedOutcomeTypes'>,
): void {
  if (outcome.fine !== undefined) {
    throw new ConductGateError(
      'MONEY_ON_SANCTION',
      'Money is a separate financial effect and cannot sit on a sanction',
    );
  }
  if (outcome.approverId === outcome.executorId) {
    throw new ConductGateError(
      'SEPARATION_VIOLATION',
      'The approver cannot be the executor of the same outcome',
    );
  }
  if (
    SUPPORT_OUTCOME_TYPES.includes(outcome.outcomeType.trim().toLowerCase())
  ) {
    throw new ConductGateError(
      'OUTCOME_NOT_PERMITTED',
      'Counseling is support with its own authority, never a sanction',
    );
  }
  if (!policy.allowedOutcomeTypes.includes(outcome.outcomeType)) {
    throw new ConductGateError(
      'OUTCOME_NOT_PERMITTED',
      'Outcome type is not permitted by the current conduct policy',
    );
  }
  if (outcome.reason.trim() === '' || outcome.localInterval.trim() === '') {
    throw new ConductGateError(
      'OUTCOME_NOT_PERMITTED',
      'An outcome needs a reason and a local interval',
    );
  }
}

/** Gate execution: every refusal happens before any effect. */
export function assertExecutionAllowed(ctx: ExecutionContext): void {
  assertOutcomeApproval(ctx.outcome, ctx.policy);
  if (ctx.outcome.findingId !== ctx.finding.id) {
    throw new ConductGateError(
      'OUTCOME_NOT_FOR_FINDING',
      'The outcome was not approved for this finding',
    );
  }
  if (ctx.finding.status === 'overturned') {
    throw new ConductGateError(
      'FINDING_OVERTURNED',
      'An overturned finding cannot execute an outcome',
    );
  }
  if (ctx.finding.status !== 'substantiated') {
    throw new ConductGateError(
      'FINDING_NOT_VALID',
      'Only a substantiated finding can execute an outcome',
    );
  }
  if (!ctx.executorHasPermission) {
    throw new ConductGateError(
      'EXECUTION_NOT_PERMITTED',
      'The executor has no execution permission',
    );
  }
  if (ctx.stayActive) {
    throw new ConductGateError(
      'STAY_ACTIVE',
      'An active stay blocks execution',
    );
  }
  if (ctx.protectedRightsConflict) {
    throw new ConductGateError(
      'RIGHTS_CONFLICT',
      'A protected-rights conflict blocks execution',
    );
  }
}

/** Exact decimal money: a string of digits with at most two decimal places. */
const DECIMAL_MONEY = /^(0|[1-9]\d*)(\.\d{1,2})?$/;
const CURRENCY = /^[A-Z]{3}$/;

export interface FineObligation {
  amount: string;
  currency: string;
  findingId: string;
  approvalId: string;
}

/** A fine is its own obligation on a separately authorized financial effect. */
export function buildFineObligation(input: FineObligation): FineObligation {
  if (typeof input.amount !== 'string' || !DECIMAL_MONEY.test(input.amount)) {
    throw new ConductGateError(
      'MONEY_NOT_DECIMAL',
      'A fine must be an exact decimal string',
    );
  }
  if (!CURRENCY.test(input.currency)) {
    throw new ConductGateError('MONEY_NOT_DECIMAL', 'A fine needs a currency');
  }
  if (!/[1-9]/.test(input.amount)) {
    throw new ConductGateError('MONEY_NOT_DECIMAL', 'A fine must be positive');
  }
  return { ...input };
}
