import {
  FINANCE_CORRECTION_READ_CAPABILITIES,
  type FinanceAdjustmentsCapability,
} from '../common/capabilities/finance-adjustments.capabilities';
import {
  financeAdjustmentsApplicabilityCells,
  type ApplicabilityValue,
} from './applicability/finance-adjustments-applicability.register';
import {
  NO_FINANCE_ADJUSTMENTS_PROFILE_ADMISSION,
  isFinanceAdjustmentsRowAdmitted,
  type FinanceAdjustmentsProfileAdmission,
} from './finance-adjustments-profile-admission';

/**
 * Feature 18 operation catalogue (FR-003, FR-005, FR-008).
 *
 * Every operation declares its catalogue id, the register row it serves, its
 * capability, its durable idempotency contract and its release state. No row of
 * this feature is ENABLED today: FIRST_SCHOOL_PORTAL_V1 is a DRAFT, ADR-007 is
 * Proposed and PROFILE-R1 is unsigned, so the startup release admission set is
 * empty and every operation answers the single registered disabled response
 * (O-53-4) before any domain read.
 *
 * `release` is not a compile-time literal. It is resolved per operation from
 * the same admission source the identity release gates use — the signed
 * staging profile manifest resolved once into RELEASE_ADMISSION_SET (ADR-007
 * section 2a, INV-AUTHZ-045) — so removing the profile entry removes the
 * admission and the route is refused again. Cells for the three
 * FIRST_SCHOOL_PORTAL_V1 rows come from the per-row applicability register
 * (applicability/finance-adjustments-applicability.register.ts); a signed
 * staging override applies only to a criterion that register row declares.
 * There is no environment switch, client flag or role label that can change
 * `release`.
 */
export type IdempotencyContract = 'NONE' | 'ZERO_OR_ONE';
export type ReleaseState = 'DISABLED' | 'ENABLED';

/** BP_GLOBAL_AC_001..013 cell values (register columns). */
export type GlobalAcCell = ApplicabilityValue;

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
  /** ENABLED only when the signed profile admits `row`. */
  readonly release: ReleaseState;
  /** BP-GLOBAL-AC-001..013 in order, after any signed staging override. */
  readonly globalAc: readonly GlobalAcCell[];
}

/** A declared operation before the profile and register resolve its state. */
interface OperationDefinition {
  readonly id: string;
  readonly row: string;
  readonly method: 'GET' | 'POST';
  readonly path: string;
  readonly capability: FinanceAdjustmentsCapability;
  readonly capabilities: readonly FinanceAdjustmentsCapability[];
  readonly idempotency: IdempotencyContract;
  /** Cells for a row the per-row register does not own. */
  readonly declaredGlobalAc: readonly GlobalAcCell[];
}

const READ_CAP = FINANCE_CORRECTION_READ_CAPABILITIES;
const A = 'APPLIES' as const;
const P = 'PENDING' as const;
/** ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED: 001..004, 006..013 APPLIES; 005 PENDING. */
const PILOT: readonly GlobalAcCell[] = [A, A, A, A, P, A, A, A, A, A, A, A, A];
/** FULL_SCOPE_PROPOSAL_UNAPPROVED: 013 APPLIES; 001..012 PENDING. */
const FULL: readonly GlobalAcCell[] = [P, P, P, P, P, P, P, P, P, P, P, P, A];

function define(
  id: string,
  row: string,
  method: 'GET' | 'POST',
  path: string,
  capability: FinanceAdjustmentsCapability,
  declaredGlobalAc: readonly GlobalAcCell[],
  alternates: readonly FinanceAdjustmentsCapability[] = [],
): OperationDefinition {
  return Object.freeze({
    id,
    row,
    method,
    path,
    capability,
    capabilities: Object.freeze([
      capability,
      ...alternates.filter((c) => c !== capability),
    ]),
    idempotency: method === 'GET' ? 'NONE' : 'ZERO_OR_ONE',
    declaredGlobalAc,
  });
}

const DEFINITIONS: readonly OperationDefinition[] = Object.freeze([
  define(
    'finance.settlement.record_manual',
    'BP-FIN-MANUAL-SETTLEMENT-001',
    'POST',
    '/finance/settlements/manual',
    'finance.settlement.record',
    PILOT,
  ),
  define(
    'finance.settlement.get',
    'BP-FIN-MANUAL-SETTLEMENT-001',
    'GET',
    '/finance/settlements/:id',
    'finance.report.view',
    PILOT,
  ),
  define(
    'finance.correction.prepare',
    'BP-FIN-CORRECTION-001',
    'POST',
    '/finance/corrections',
    'finance.correction.append',
    PILOT,
  ),
  define(
    'finance.correction.approve',
    'BP-FIN-CORRECTION-001',
    'POST',
    '/finance/corrections/:id/approve',
    'finance.correction.approve',
    PILOT,
  ),
  // Read-only (idempotency NONE): the approver opens a correction someone else
  // prepared. Admitted by either correction capability; dark unless admitted.
  define(
    'finance.correction.list',
    'BP-FIN-CORRECTION-001',
    'GET',
    '/finance/corrections',
    READ_CAP[0],
    PILOT,
    READ_CAP,
  ),
  define(
    'finance.correction.get',
    'BP-FIN-CORRECTION-001',
    'GET',
    '/finance/corrections/:id',
    READ_CAP[0],
    PILOT,
    READ_CAP,
  ),
  define(
    'finance.report.view',
    'BP-FIN-VIEW-001',
    'GET',
    '/finance/ledger-reports/:kind',
    'finance.report.view',
    PILOT,
  ),
  define(
    'finance.export.generate',
    'BP-FIN-EXPORT-001',
    'POST',
    '/finance/exports',
    'finance.export.generate',
    PILOT,
  ),
  define(
    'finance.export.retrieve',
    'BP-FIN-EXPORT-001',
    'GET',
    '/finance/exports/:id',
    'finance.export.retrieve',
    PILOT,
  ),
  define(
    'finance.export.revoke',
    'BP-FIN-EXPORT-001',
    'POST',
    '/finance/exports/:id/revoke',
    'finance.export.generate',
    PILOT,
  ),
  define(
    'finance.approval_policy.prepare',
    'BP-FINANCE-APPROVAL-POLICY-001',
    'POST',
    '/finance/approval-policies',
    'finance.policy.threshold',
    FULL,
  ),
  define(
    'finance.approval_policy.approve',
    'BP-FINANCE-APPROVAL-POLICY-001',
    'POST',
    '/finance/approval-policies/:id/approve',
    'finance.policy.threshold',
    FULL,
  ),
  define(
    'finance.collection_policy.prepare',
    'BP-FINANCE-DEBT-ACTION-001',
    'POST',
    '/finance/collection-policies',
    'finance.policy.threshold',
    FULL,
  ),
  define(
    'finance.plan_agreement.propose',
    'BP-FINANCE-PAYMENT-PLAN-001',
    'POST',
    '/finance/plan-agreements',
    'finance.plan.agree',
    FULL,
  ),
  define(
    'finance.plan_agreement.accept',
    'BP-FINANCE-PAYMENT-PLAN-001',
    'POST',
    '/finance/plan-agreements/:id/accept',
    'finance.plan.agree',
    FULL,
  ),
  define(
    'finance.plan_agreement.renegotiate',
    'BP-FINANCE-PAYMENT-PLAN-001',
    'POST',
    '/finance/plan-agreements/:id/renegotiate',
    'finance.plan.agree',
    FULL,
  ),
  define(
    'finance.plan_agreement.missed',
    'BP-FINANCE-PAYMENT-PLAN-001',
    'POST',
    '/finance/plan-agreements/:id/missed-installment',
    'finance.plan.agree',
    FULL,
  ),
  define(
    'finance.plan_referral.create',
    'BP-FINANCE-PAYMENT-PLAN-001',
    'POST',
    '/finance/plan-agreements/:id/referrals',
    'finance.plan.agree',
    FULL,
  ),
  define(
    'finance.plan_referral.revoke',
    'BP-FINANCE-PAYMENT-PLAN-001',
    'POST',
    '/finance/plan-referrals/:id/revoke',
    'finance.plan.agree',
    FULL,
  ),
  define(
    'finance.plan_referral.read',
    'BP-FINANCE-PAYMENT-PLAN-001',
    'GET',
    '/finance/plan-referrals/:id',
    'finance.plan.referral.read',
    FULL,
  ),
  define(
    'aid.policy.publish',
    'BP-AID-POLICY-001',
    'POST',
    '/aid/policies',
    'aid.policy.publish',
    PILOT,
  ),
  define(
    'aid.application.submit',
    'BP-AID-APPLICATION-001',
    'POST',
    '/aid/applications',
    'aid.application.review',
    PILOT,
  ),
  define(
    'aid.decision.record',
    'BP-AID-DECISION-001',
    'POST',
    '/aid/decisions',
    'aid.decision.record',
    PILOT,
  ),
  define(
    'aid.credit.apply',
    'BP-AID-CREDIT-001',
    'POST',
    '/aid/credits',
    'aid.credit.apply',
    PILOT,
  ),
  define(
    'aid.award.sponsor_link',
    'BP-AID-CREDIT-001',
    'POST',
    '/aid/decisions/:id/sponsorships',
    'aid.decision.record',
    PILOT,
  ),
  define(
    'aid.award.sponsor_link_revoke',
    'BP-AID-CREDIT-001',
    'POST',
    '/aid/sponsorships/:id/revoke',
    'aid.decision.record',
    PILOT,
  ),
  define(
    'aid.credit.sponsor_read',
    'BP-AID-CREDIT-001',
    'GET',
    '/aid/sponsor-credits',
    'aid.credit.sponsor.read',
    PILOT,
  ),
  define(
    'aid.appeal.submit',
    'BP-AID-APPEAL-001',
    'POST',
    '/aid/appeals',
    'aid.decision.record',
    PILOT,
  ),
  define(
    'aid.appeal.decide',
    'BP-AID-APPEAL-001',
    'POST',
    '/aid/appeals/:id/decide',
    'aid.appeal.decide',
    PILOT,
  ),
] as const);

/**
 * Resolves one declared operation against the signed profile admission and the
 * per-row register. The register wins for the rows it owns; the declared spec
 * table stays in force for every other row.
 */
function resolve(
  definition: OperationDefinition,
  admission: FinanceAdjustmentsProfileAdmission,
): FinanceAdjustmentsOperation {
  const registered = financeAdjustmentsApplicabilityCells(
    definition.row,
    admission.cellOverrides,
  );
  return Object.freeze({
    id: definition.id,
    row: definition.row,
    method: definition.method,
    path: definition.path,
    capability: definition.capability,
    capabilities: definition.capabilities,
    idempotency: definition.idempotency,
    release: isFinanceAdjustmentsRowAdmitted(definition.row, admission)
      ? 'ENABLED'
      : 'DISABLED',
    globalAc: registered ?? definition.declaredGlobalAc,
  });
}

/** The catalogue as one profile admission resolves it. */
export function financeAdjustmentsOperations(
  admission: FinanceAdjustmentsProfileAdmission = NO_FINANCE_ADJUSTMENTS_PROFILE_ADMISSION,
): readonly FinanceAdjustmentsOperation[] {
  return Object.freeze(
    DEFINITIONS.map((definition) => resolve(definition, admission)),
  );
}

/** The no-profile view: every operation DISABLED, register cells unchanged. */
export const FINANCE_ADJUSTMENTS_OPERATIONS = financeAdjustmentsOperations();

export type FinanceAdjustmentsOperationId = (typeof DEFINITIONS)[number]['id'];

const BY_ID = new Map<string, OperationDefinition>(
  DEFINITIONS.map((definition) => [definition.id, definition]),
);

export function findFinanceAdjustmentsOperation(
  id: string,
  admission: FinanceAdjustmentsProfileAdmission = NO_FINANCE_ADJUSTMENTS_PROFILE_ADMISSION,
): FinanceAdjustmentsOperation | undefined {
  const definition = BY_ID.get(id);
  return definition ? resolve(definition, admission) : undefined;
}

/**
 * Activation predicate: an operation is admissible only when the signed
 * profile admits its row (release ENABLED), no global-acceptance cell is
 * PENDING after signed overrides (FR-008, STRUCT-GLOBAL-AC-PENDING) and every
 * legacy money writer is disposed (FR-028). Today every input fails, so the
 * answer is always false.
 */
export function isFinanceAdjustmentsOperationAdmitted(
  operation: FinanceAdjustmentsOperation,
  legacyWritersDisposed: boolean,
): boolean {
  if (operation.release !== 'ENABLED') return false;
  if (operation.globalAc.some((cell) => cell === 'PENDING')) return false;
  return legacyWritersDisposed;
}
