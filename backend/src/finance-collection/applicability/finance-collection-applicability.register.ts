/**
 * FR-008 (BP-GLOBAL-AC-013): exactly one explicit applicability cell per
 * feature-19 requirement row and per global acceptance criterion
 * BP_GLOBAL_AC_001..013, transcribed from
 * features/feature-19-finance-collection.md, "Global acceptance
 * applicability". A PENDING cell is an open owner/reviewer disposition (LB-06)
 * that blocks activation of its row; it is never read as satisfied. No cell is
 * `N/A` in the spec, so the vocabulary here has no `N/A` value: adding one
 * requires a recorded review decision, not an edit to this file alone.
 */
import {
  FINANCE_COLLECTION_PENDING_CELLS,
  financeCollectionRowActivatable,
  type GlobalAcceptanceCell,
} from '../finance-collection-activation.register';

export type ApplicabilityValue = 'APPLIES' | 'PENDING';

export type FinanceCollectionRecordKind =
  | 'ATOMIC_REQUIREMENT'
  | 'CONTROL_PREREQUISITE';

export type FinanceCollectionProfile =
  | 'PILOT_TEMPLATE_UNAPPROVED'
  | 'FULL_SCOPE_PROPOSAL_UNAPPROVED';

export interface FinanceCollectionApplicabilityRow {
  readonly recordKind: FinanceCollectionRecordKind;
  readonly profile: FinanceCollectionProfile;
  readonly cells: Readonly<Record<GlobalAcceptanceCell, ApplicabilityValue>>;
}

export const GLOBAL_ACCEPTANCE_CRITERIA: readonly GlobalAcceptanceCell[] =
  Object.freeze(
    Array.from(
      { length: 13 },
      (_, i) =>
        `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}` as GlobalAcceptanceCell,
    ),
  );

/** Builds a full 13-cell row: every listed criterion PENDING, others APPLIES. */
function row(
  recordKind: FinanceCollectionRecordKind,
  profile: FinanceCollectionProfile,
  pending: readonly number[],
): FinanceCollectionApplicabilityRow {
  const cells = {} as Record<GlobalAcceptanceCell, ApplicabilityValue>;
  GLOBAL_ACCEPTANCE_CRITERIA.forEach((criterion, index) => {
    cells[criterion] = pending.includes(index + 1) ? 'PENDING' : 'APPLIES';
  });
  return Object.freeze({ recordKind, profile, cells: Object.freeze(cells) });
}

const ONE_TO_TWELVE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

// Spec table row 1: APPLIES 001..004, 006..013; PENDING 005.
const pilotAc005 = () =>
  row('ATOMIC_REQUIREMENT', 'PILOT_TEMPLATE_UNAPPROVED', [5]);
// Spec table row 4: APPLIES 001..004, 006..007, 010..013; PENDING 005, 008..009.
const pilotProvider = () =>
  row('ATOMIC_REQUIREMENT', 'PILOT_TEMPLATE_UNAPPROVED', [5, 8, 9]);
// Spec table row 2: APPLIES 013; PENDING 001..012.
const fullScopeAtomic = () =>
  row('ATOMIC_REQUIREMENT', 'FULL_SCOPE_PROPOSAL_UNAPPROVED', ONE_TO_TWELVE);
// Spec table row 3: CONTROL_PREREQUISITE; APPLIES 013; PENDING 001..012.
const fullScopeControl = () =>
  row('CONTROL_PREREQUISITE', 'FULL_SCOPE_PROPOSAL_UNAPPROVED', ONE_TO_TWELVE);

export const FINANCE_COLLECTION_APPLICABILITY: Readonly<
  Record<string, FinanceCollectionApplicabilityRow>
> = Object.freeze({
  'BP-FEE-ITEM-001': pilotAc005(),
  'BP-INVOICE-CREDIT-001': pilotAc005(),
  'BP-INVOICE-ISSUE-001': pilotAc005(),
  'BP-PAYMENT-ALLOCATE-001': pilotAc005(),
  'BP-PAYMENT-DISPUTE-001': pilotAc005(),
  'BP-PAYMENT-INITIATE-001': pilotAc005(),
  'BP-PAYMENT-REFUND-001': pilotAc005(),
  'BP-PAYMENT-REVERSAL-001': pilotAc005(),
  'BP-FEE-POLICY-DRAFT-001': fullScopeAtomic(),
  'BP-FEE-POLICY-PUBLISH-001': fullScopeAtomic(),
  'BP-INVOICE-WAIVER-001': fullScopeAtomic(),
  'BP-PAYMENT-SETTLE-001': fullScopeAtomic(),
  'BP-FINANCE-DUE-POLICY-001': fullScopeControl(),
  'BP-PAYMENT-ACCESSIBLE-UX-001': fullScopeControl(),
  'BP-PAYMENT-CALLBACK-001': pilotProvider(),
  'BP-PAYMENT-RECONCILE-001': pilotProvider(),
});

export type ApplicabilityRefusal =
  | 'UNKNOWN_ROW'
  | 'INCOMPLETE_ROW'
  | 'PENDING_CELL'
  | 'ACTIVATION_REGISTER_PENDING'
  | 'REGISTERS_DISAGREE';

export interface ApplicabilityDecision {
  readonly activatable: boolean;
  readonly refusal: ApplicabilityRefusal | null;
  readonly pendingCells: readonly GlobalAcceptanceCell[];
}

/** The PENDING criteria of one row, in criterion order; unknown rows yield []. */
export function financeCollectionPendingCriteria(
  requirementId: string,
): GlobalAcceptanceCell[] {
  const entry = FINANCE_COLLECTION_APPLICABILITY[requirementId];
  if (!entry) return [];
  return GLOBAL_ACCEPTANCE_CRITERIA.filter(
    (criterion) => entry.cells[criterion] === 'PENDING',
  );
}

function sameCells(
  a: readonly GlobalAcceptanceCell[],
  b: readonly GlobalAcceptanceCell[],
): boolean {
  if (a.length !== b.length) return false;
  const sortedB = [...b].sort();
  return [...a].sort().every((cell, i) => cell === sortedB[i]);
}

/**
 * Deny-by-default activation decision for one row. A row is activatable only
 * when it is known to both registers, carries exactly one value for each of
 * the 13 criteria, has no PENDING cell, both registers agree on its PENDING
 * set, and the FR-030 activation register also admits it. Any other shape
 * refuses; the first failing reason is returned.
 */
export function financeCollectionApplicabilityDecision(
  requirementId: string,
): ApplicabilityDecision {
  const entry = FINANCE_COLLECTION_APPLICABILITY[requirementId];
  const activationPending = FINANCE_COLLECTION_PENDING_CELLS[requirementId];
  if (!entry || !Array.isArray(activationPending)) {
    return { activatable: false, refusal: 'UNKNOWN_ROW', pendingCells: [] };
  }
  const keys = Object.keys(entry.cells);
  const complete =
    keys.length === GLOBAL_ACCEPTANCE_CRITERIA.length &&
    GLOBAL_ACCEPTANCE_CRITERIA.every(
      (criterion) =>
        entry.cells[criterion] === 'APPLIES' ||
        entry.cells[criterion] === 'PENDING',
    );
  const pendingCells = financeCollectionPendingCriteria(requirementId);
  if (!complete) {
    return { activatable: false, refusal: 'INCOMPLETE_ROW', pendingCells };
  }
  if (!sameCells(pendingCells, activationPending)) {
    return { activatable: false, refusal: 'REGISTERS_DISAGREE', pendingCells };
  }
  if (pendingCells.length > 0) {
    return { activatable: false, refusal: 'PENDING_CELL', pendingCells };
  }
  if (!financeCollectionRowActivatable(requirementId)) {
    return {
      activatable: false,
      refusal: 'ACTIVATION_REGISTER_PENDING',
      pendingCells,
    };
  }
  return { activatable: true, refusal: null, pendingCells };
}

/** Boolean form consumed by the activation check; unknown rows fail closed. */
export function financeCollectionRowApplicable(requirementId: string): boolean {
  return financeCollectionApplicabilityDecision(requirementId).activatable;
}
