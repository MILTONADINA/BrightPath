/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL D2 - lifecycle, instant, finance and tax rules
 * (pure, no I/O). Companion to graph-alumni-contribution-model-policy-helper.ts.
 *
 * Spec: features/feature-44-alumni-contribution-model.md FR-001, FR-005..FR-009.
 * No caller may treat an offer as settlement, custody or completion; no
 * money is received without an exact finance reference of the same currency;
 * no tax treatment is established by an offer, an estimate or a flag.
 */

import type { ContributionFamily } from '../common/graph-alumni-contribution-model-policy-helper';

// ----------------------------------------------------------------- lifecycle

/**
 * Three independent state machines (FR-001). No state name is shared as a
 * "completed" or "received" status across families.
 */
const LIFECYCLE_STATES: Record<ContributionFamily, readonly string[]> = {
  finance: ['OFFERED', 'RECEIVED_SETTLED', 'ALLOCATED', 'LEGACY_UNVERIFIED'],
  in_kind: ['OFFERED', 'ACCEPTED', 'CUSTODY_CONFIRMED', 'CORRECTED'],
  engagement: ['OFFERED', 'SCHEDULED', 'COMPLETED_EVIDENCED'],
};

/**
 * Every state some family declares, for read filters only. A state named here
 * still belongs to its own family's lifecycle; this list creates no shared
 * status and is never used to write a state.
 */
export const DECLARED_LIFECYCLE_STATES: readonly string[] = [
  ...new Set(Object.values(LIFECYCLE_STATES).flat()),
];

/**
 * Allowed transitions per family (FR-001). A transition never crosses
 * families, and no family can reach a state that belongs to another family's
 * lifecycle. LEGACY_UNVERIFIED is terminal: it is never promoted to money.
 */
const LIFECYCLE_TRANSITIONS: Record<
  ContributionFamily,
  Readonly<Record<string, readonly string[]>>
> = {
  finance: {
    OFFERED: ['RECEIVED_SETTLED'],
    RECEIVED_SETTLED: ['ALLOCATED'],
    ALLOCATED: [],
    LEGACY_UNVERIFIED: [],
  },
  in_kind: {
    OFFERED: ['ACCEPTED'],
    ACCEPTED: ['CUSTODY_CONFIRMED', 'CORRECTED'],
    CUSTODY_CONFIRMED: ['CORRECTED'],
    CORRECTED: ['CORRECTED'],
  },
  engagement: {
    OFFERED: ['SCHEDULED'],
    SCHEDULED: ['COMPLETED_EVIDENCED'],
    COMPLETED_EVIDENCED: [],
  },
};

/** True only for a transition the family's own lifecycle declares. */
export function canTransition(
  family: ContributionFamily,
  from: string,
  to: string,
): boolean {
  return LIFECYCLE_TRANSITIONS[family][from]?.includes(to) ?? false;
}

/**
 * Returns `state` only when the family's own lifecycle declares it. A write
 * that names a state from another family's lifecycle (or an undeclared one)
 * fails loudly instead of persisting an unknown state.
 */
export function lifecycleStateFor(
  family: ContributionFamily,
  state: string,
): string {
  if (!LIFECYCLE_STATES[family].includes(state)) {
    throw new Error(`undeclared lifecycle state for ${family}: ${state}`);
  }
  return state;
}

export interface LifecycleProjection {
  state: 'OFFERED';
  settled: false;
  custody: false;
  completed: false;
  monetary_amount: null;
}

/** An offer, whatever its family, projects to no settlement, custody or completion. */
export function projectOffer(_family: ContributionFamily): LifecycleProjection {
  return {
    state: 'OFFERED',
    settled: false,
    custody: false,
    completed: false,
    monetary_amount: null,
  };
}

// ------------------------------------------------------------------ instants

export interface AuthoritativeInstant {
  /** Value in the school's local calendar, as written by the source. */
  local: string;
  timezone_calendar_version: string;
  source: string;
}

export interface InstantRow {
  offer_at?: AuthoritativeInstant | null;
  receipt_at?: AuthoritativeInstant | null;
  acceptance_at?: AuthoritativeInstant | null;
  allocation_at?: AuthoritativeInstant | null;
  service_completed_at?: AuthoritativeInstant | null;
  created_at?: string;
}

export const INSTANT_FIELDS = [
  'offer_at',
  'receipt_at',
  'acceptance_at',
  'allocation_at',
  'service_completed_at',
] as const;

export type InstantField = (typeof INSTANT_FIELDS)[number];

/**
 * Projects the five authoritative instants separately. A missing instant is
 * null; it is never filled from the offer instant or the row `created_at`
 * (FR-007). The accepted and completed fields are only ever their own source.
 */
export function projectInstants(
  row: InstantRow,
): Record<(typeof INSTANT_FIELDS)[number], AuthoritativeInstant | null> {
  return {
    offer_at: row.offer_at ?? null,
    receipt_at: row.receipt_at ?? null,
    acceptance_at: row.acceptance_at ?? null,
    allocation_at: row.allocation_at ?? null,
    service_completed_at: row.service_completed_at ?? null,
  };
}

// ------------------------------------------------------------------- finance

/**
 * Ledger statuses a settlement can report. `reversed` and `refunded` are
 * ledger corrections: the alumni projection follows them (the claim stops
 * counting) and the stored contribution record is never edited.
 */
export type FinanceSettlementStatus =
  | 'settled'
  | 'pending'
  | 'reversed'
  | 'refunded';

export interface FinanceSettlementFacts {
  currency: string;
  status: FinanceSettlementStatus;
  /**
   * Exact settled amount as the ledger states it: a decimal string (for
   * example "5000.00"), never a JS number. Read only; alumni never stores it.
   */
  amount: string;
  /** Ledger instant the settlement became settled (UTC). */
  settled_at: Date;
}

/** Ledger statuses that correct an earlier settlement (Edge Cases). */
export function isLedgerCorrected(
  settlement: FinanceSettlementFacts | null,
): boolean {
  return settlement?.status === 'reversed' || settlement?.status === 'refunded';
}

/** Exact-money string: non-negative digits with at most 4 decimals. */
const EXACT_MONEY = /^\d{1,18}(\.\d{1,4})?$/;
const CURRENCY_CODE = /^[A-Z]{3}$/;

/**
 * True when the ledger facts are well-formed enough to count: an exact-money
 * amount, an ISO-4217-shaped currency and a valid settled_at instant.
 */
export function settlementFactsWellFormed(
  settlement: FinanceSettlementFacts,
): boolean {
  return (
    typeof settlement.amount === 'string' &&
    EXACT_MONEY.test(settlement.amount) &&
    CURRENCY_CODE.test(settlement.currency) &&
    settlement.settled_at instanceof Date &&
    !Number.isNaN(settlement.settled_at.getTime())
  );
}

export interface FinanceClaimVerdict {
  proved: boolean;
  received_money_created: boolean;
  receipt_allowed: boolean;
  /** Emitted once by the caller when proved is false. */
  signal: 'finance_reference_unreconciled' | null;
}

/**
 * A claim is proved only when the referenced exact finance settlement exists,
 * is settled and carries the same currency as the claim. Anything else leaves
 * the claim unproved: no received money, no receipt, no donation total change.
 */
export function reconcileFinanceClaim(
  claimCurrency: string,
  settlement: FinanceSettlementFacts | null,
): FinanceClaimVerdict {
  const proved =
    settlement !== null &&
    settlement.status === 'settled' &&
    settlement.currency === claimCurrency &&
    settlementFactsWellFormed(settlement);
  return {
    proved,
    received_money_created: proved,
    receipt_allowed: proved,
    signal: proved ? null : 'finance_reference_unreconciled',
  };
}

/**
 * A finance reference other than the settlement (FR-006): restricted-purpose
 * allocation, recurring mandate or correction/refund. `null` means the
 * reference does not resolve in the tenant's finance ledger.
 */
export interface FinanceReferenceFacts {
  currency: string;
  /**
   * Instant the ledger allocated the money (restricted-purpose allocation
   * only). The finance link refuses an allocation without it (FR-007).
   */
  allocated_at?: Date | null;
}

export interface FinanceReferencesVerdict {
  proved: boolean;
  /** `contribution_currency_incompatible` or `finance_reference_unreconciled`. */
  code:
    | 'contribution_currency_incompatible'
    | 'finance_reference_unreconciled'
    | null;
}

/**
 * FR-006: every supplied reference must resolve to the authentic ledger and
 * carry the claim currency. An unresolved reference leaves the claim unproved;
 * a resolved reference of another currency is an incompatibility. Only a
 * claim with all references proved may raise totals or create received money.
 */
export function reconcileFinanceReferences(
  claimCurrency: string,
  references: ReadonlyArray<FinanceReferenceFacts | null>,
): FinanceReferencesVerdict {
  if (references.some((ref) => ref === null)) {
    return { proved: false, code: 'finance_reference_unreconciled' };
  }
  if (references.some((ref) => ref?.currency !== claimCurrency)) {
    return { proved: false, code: 'contribution_currency_incompatible' };
  }
  return { proved: true, code: null };
}

// ----------------------------------------------------------------------- tax

export type TaxTreatment = 'not_determined';

/**
 * BrightPath computes no tax (LB-07-FINANCE). Tax treatment is always
 * `not_determined` here; only an external, separately approved authority
 * output could change it, and no such authority exists in this build.
 */
export function taxTreatmentFor(
  _offer: Readonly<Record<string, unknown>>,
): TaxTreatment {
  return 'not_determined';
}

export type AcceptanceVerdict =
  | { ok: true; policy_version_id: string }
  | { ok: false; code: 'valuation_policy_required'; status: 409 };

/**
 * In-kind acceptance needs an approved valuation/acceptance policy version
 * configured for the school; an estimate or a flag is not a substitute.
 */
export function verifyAcceptancePolicy(
  approvedPolicyVersionId: string | null,
): AcceptanceVerdict {
  if (!approvedPolicyVersionId) {
    return { ok: false, code: 'valuation_policy_required', status: 409 };
  }
  return { ok: true, policy_version_id: approvedPolicyVersionId };
}
