import {
  FINANCE_CORRECTION_READ_CAPABILITIES,
  type FinanceAdjustmentsCapability,
} from '../common/capabilities/finance-adjustments.capabilities';

/**
 * Feature 18 operation catalogue (FR-003, FR-005, FR-008).
 *
 * Every operation declares its catalogue id, the register row it serves, its
 * capability, its durable idempotency contract and its release state. No row of
 * this feature is ENABLED: FIRST_SCHOOL_PORTAL_V1 is a DRAFT, ADR-007 is
 * Proposed and PROFILE-R1 is unsigned, so every operation answers the single
 * registered disabled response (O-53-4) before any domain read. There is no
 * environment switch, client flag or role label that can change `release`.
 */
export type IdempotencyContract = 'NONE' | 'ZERO_OR_ONE';
export type ReleaseState = 'DISABLED' | 'ENABLED';

/** BP_GLOBAL_AC_001..013 cell values (register columns). */
export type GlobalAcCell = 'APPLIES' | 'PENDING';

export interface FinanceAdjustmentsOperation {
  readonly id: string;
  readonly row: string;
  readonly method: 'GET' | 'POST';
  readonly path: string;
  readonly capability: FinanceAdjustmentsCapability;
  /**
   * Every capability that admits this operation (any one suffices); the
   * first is `capability`. Single-capability operations list only that one.
   */
  readonly capabilities: readonly FinanceAdjustmentsCapability[];
  readonly idempotency: IdempotencyContract;
  readonly release: ReleaseState;
  /** BP-GLOBAL-AC-001..013 in order. */
  readonly globalAc: readonly GlobalAcCell[];
}

const READ_CAP = FINANCE_CORRECTION_READ_CAPABILITIES;
const A = 'APPLIES' as const;
const P = 'PENDING' as const;
/** ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED: 001..004, 006..013 APPLIES; 005 PENDING. */
const PILOT: readonly GlobalAcCell[] = [A, A, A, A, P, A, A, A, A, A, A, A, A];
/** FULL_SCOPE_PROPOSAL_UNAPPROVED: 013 APPLIES; 001..012 PENDING. */
const FULL: readonly GlobalAcCell[] = [P, P, P, P, P, P, P, P, P, P, P, P, A];

function op(
  id: string,
  row: string,
  method: 'GET' | 'POST',
  path: string,
  capability: FinanceAdjustmentsCapability,
  globalAc: readonly GlobalAcCell[],
  alternates: readonly FinanceAdjustmentsCapability[] = [],
): FinanceAdjustmentsOperation {
  return Object.freeze({
    id,
    row,
    method,
    path,
    capability,
    capabilities: Object.freeze([capability, ...alternates.filter((c) => c !== capability)]),
    idempotency: method === 'GET' ? 'NONE' : 'ZERO_OR_ONE',
    release: 'DISABLED',
    globalAc,
  });
}

export const FINANCE_ADJUSTMENTS_OPERATIONS = Object.freeze([
  op('finance.settlement.record_manual', 'BP-FIN-MANUAL-SETTLEMENT-001', 'POST', '/finance/settlements/manual', 'finance.settlement.record', PILOT),
  op('finance.settlement.get', 'BP-FIN-MANUAL-SETTLEMENT-001', 'GET', '/finance/settlements/:id', 'finance.report.view', PILOT),
  op('finance.correction.prepare', 'BP-FIN-CORRECTION-001', 'POST', '/finance/corrections', 'finance.correction.append', PILOT),
  op('finance.correction.approve', 'BP-FIN-CORRECTION-001', 'POST', '/finance/corrections/:id/approve', 'finance.correction.approve', PILOT),
  // Read-only (idempotency NONE): the approver opens a correction someone else
  // prepared. Admitted by either correction capability; dark like every row.
  op('finance.correction.list', 'BP-FIN-CORRECTION-001', 'GET', '/finance/corrections', READ_CAP[0], PILOT, READ_CAP),
  op('finance.correction.get', 'BP-FIN-CORRECTION-001', 'GET', '/finance/corrections/:id', READ_CAP[0], PILOT, READ_CAP),
  op('finance.report.view', 'BP-FIN-VIEW-001', 'GET', '/finance/ledger-reports/:kind', 'finance.report.view', PILOT),
  op('finance.export.generate', 'BP-FIN-EXPORT-001', 'POST', '/finance/exports', 'finance.export.generate', PILOT),
  op('finance.export.retrieve', 'BP-FIN-EXPORT-001', 'GET', '/finance/exports/:id', 'finance.export.retrieve', PILOT),
  op('finance.export.revoke', 'BP-FIN-EXPORT-001', 'POST', '/finance/exports/:id/revoke', 'finance.export.generate', PILOT),
  op('finance.approval_policy.prepare', 'BP-FINANCE-APPROVAL-POLICY-001', 'POST', '/finance/approval-policies', 'finance.policy.threshold', FULL),
  op('finance.approval_policy.approve', 'BP-FINANCE-APPROVAL-POLICY-001', 'POST', '/finance/approval-policies/:id/approve', 'finance.policy.threshold', FULL),
  op('finance.collection_policy.prepare', 'BP-FINANCE-DEBT-ACTION-001', 'POST', '/finance/collection-policies', 'finance.policy.threshold', FULL),
  op('finance.plan_agreement.propose', 'BP-FINANCE-PAYMENT-PLAN-001', 'POST', '/finance/plan-agreements', 'finance.plan.agree', FULL),
  op('finance.plan_agreement.accept', 'BP-FINANCE-PAYMENT-PLAN-001', 'POST', '/finance/plan-agreements/:id/accept', 'finance.plan.agree', FULL),
  op('finance.plan_agreement.renegotiate', 'BP-FINANCE-PAYMENT-PLAN-001', 'POST', '/finance/plan-agreements/:id/renegotiate', 'finance.plan.agree', FULL),
  op('finance.plan_agreement.missed', 'BP-FINANCE-PAYMENT-PLAN-001', 'POST', '/finance/plan-agreements/:id/missed-installment', 'finance.plan.agree', FULL),
  op('aid.policy.publish', 'BP-AID-POLICY-001', 'POST', '/aid/policies', 'aid.policy.publish', PILOT),
  op('aid.application.submit', 'BP-AID-APPLICATION-001', 'POST', '/aid/applications', 'aid.application.review', PILOT),
  op('aid.decision.record', 'BP-AID-DECISION-001', 'POST', '/aid/decisions', 'aid.decision.record', PILOT),
  op('aid.credit.apply', 'BP-AID-CREDIT-001', 'POST', '/aid/credits', 'aid.credit.apply', PILOT),
  op('aid.appeal.submit', 'BP-AID-APPEAL-001', 'POST', '/aid/appeals', 'aid.decision.record', PILOT),
  op('aid.appeal.decide', 'BP-AID-APPEAL-001', 'POST', '/aid/appeals/:id/decide', 'aid.appeal.decide', PILOT),
] as const);

export type FinanceAdjustmentsOperationId =
  (typeof FINANCE_ADJUSTMENTS_OPERATIONS)[number]['id'];

const BY_ID = new Map<string, FinanceAdjustmentsOperation>(
  FINANCE_ADJUSTMENTS_OPERATIONS.map((o) => [o.id, o]),
);

export function findFinanceAdjustmentsOperation(
  id: string,
): FinanceAdjustmentsOperation | undefined {
  return BY_ID.get(id);
}

/**
 * Activation predicate: an operation is admissible only when its catalogue
 * release is ENABLED, no global-acceptance cell is PENDING (FR-008,
 * STRUCT-GLOBAL-AC-PENDING) and every legacy money writer is disposed
 * (FR-028). Today every input fails, so the answer is always false.
 */
export function isFinanceAdjustmentsOperationAdmitted(
  operation: FinanceAdjustmentsOperation,
  legacyWritersDisposed: boolean,
): boolean {
  if (operation.release !== 'ENABLED') return false;
  if (operation.globalAc.some((cell) => cell === 'PENDING')) return false;
  return legacyWritersDisposed;
}
