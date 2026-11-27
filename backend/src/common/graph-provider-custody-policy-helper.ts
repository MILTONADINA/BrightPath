/**
 * BPB-PROVIDER-CUSTODY D2 - pure provider-operation decision policy
 * (non-activating).
 *
 * A provider name, installed SDK, settings row, secret placeholder or sandbox
 * PASS is a CANDIDATE, never support. An operation is admitted only by a
 * current, versioned decision for the EXACT country, currency, provider,
 * product version, account and catalogue operation, with current evidence.
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`).
 * It enables nothing and grants no authority by itself; services gather the
 * tenant-scoped facts and ask this module for the verdict.
 *
 * Spec: features/feature-73-provider-custody.md FR-013..FR-021, US-73.5,
 * US-73.6 (BP-INT-PROVIDER-001, BP-GATE-AC-001).
 */

// --------------------------------------------------------------- vocabulary

/** Closed decision status vocabulary (integration_provider_decisions.status). */
export const PROVIDER_DECISION_STATUSES = [
  'CANDIDATE',
  'SANDBOX_VERIFIED',
  'LIVE_APPROVED',
  'DISABLED',
  'SUPERSEDED',
  'INVALIDATED',
] as const;
export type ProviderDecisionStatus =
  (typeof PROVIDER_DECISION_STATUSES)[number];

/**
 * Projected operation status (FR-021). `ENABLED` exists in the vocabulary so
 * the rule that forbids it is testable; `deriveOperationStatus` can only yield
 * it when the signed release authority (ADR-007) is accepted AND enforced.
 */
export type ProviderOperationStatus =
  | 'CANDIDATE'
  | 'SANDBOX'
  | 'LIVE_PENDING_RELEASE'
  | 'ENABLED'
  | 'DISABLED'
  | 'NEEDS_REVALIDATION';

export type ProviderEnvironment = 'sandbox' | 'live';

/** Evidence kinds a decision cites (FR-013 matrix columns). */
export const PROVIDER_EVIDENCE_KINDS = [
  'account_contract',
  'callback_contract',
  'credential_custody',
  'money_semantics',
  'refund_authority',
  'reconciliation_runbook',
  'pricing',
  'purpose_approval',
  'health_signal',
  'audit_receipt_retention',
  'limits',
  'cost_ownership',
] as const;
export type ProviderEvidenceKind = (typeof PROVIDER_EVIDENCE_KINDS)[number];

/**
 * FR-013: the matrix columns an ENABLED provider operation must name. The
 * merchant/account owner and supported operation are the decision's exact
 * scope (account_ref, catalogue_operation_id); sandbox/live status is its
 * environment; the disable control is the DISABLED/INVALIDATED status. The
 * rest are evidence kinds the decision must require and carry.
 */
export const ENABLED_MATRIX_EVIDENCE: readonly ProviderEvidenceKind[] = [
  'account_contract',
  'credential_custody',
  'callback_contract',
  'money_semantics',
  'limits',
  'cost_ownership',
  'health_signal',
  'reconciliation_runbook',
];

/** FR-013: matrix columns a decision does not require evidence for. */
export function matrixGaps(
  d: Pick<ProviderOperationDecision, 'required_evidence'>,
): ProviderEvidenceKind[] {
  return ENABLED_MATRIX_EVIDENCE.filter(
    (k) => !d.required_evidence.includes(k),
  );
}

export interface ProviderEvidence {
  kind: ProviderEvidenceKind;
  digest: string;
  environment: ProviderEnvironment;
  valid_to: Date | null;
  revoked: boolean;
  /** Set when two sources disagree about the same fact. */
  contradicted?: boolean;
}

/** One versioned row of the country/currency/provider/capability matrix. */
export interface ProviderOperationDecision {
  id: string;
  catalogue_operation_id: string;
  provider: string;
  product_version: string;
  country: string;
  currency: string | null;
  account_ref: string;
  signing_key_ref: string | null;
  environment: ProviderEnvironment;
  status: ProviderDecisionStatus;
  valid_from: Date;
  valid_to: Date | null;
  evidence: readonly ProviderEvidence[];
  /** Evidence kinds this operation needs (from its catalogue row). */
  required_evidence: readonly ProviderEvidenceKind[];
  /** Purposes this operation admits (SMS / messaging, FR-017). */
  admitted_purposes?: readonly string[];
}

/** The exact operation a caller wants to start. */
export interface ProviderOperationRequest {
  catalogue_operation_id: string;
  provider: string;
  product_version: string;
  country: string;
  currency: string | null;
  account_ref: string;
  signing_key_ref: string | null;
  environment: ProviderEnvironment;
  purpose?: string;
  /** True when continuing an already initiated effect (FR-014 containment). */
  reconciliation_of_started_effect?: boolean;
}

export type ProviderDenialReason =
  | 'no_decision'
  | 'candidate_only'
  | 'operation_mismatch'
  | 'provider_mismatch'
  | 'country_mismatch'
  | 'currency_mismatch'
  | 'account_mismatch'
  | 'product_version_mismatch'
  | 'signing_key_mismatch'
  | 'environment_mismatch'
  | 'sandbox_only'
  | 'decision_disabled'
  | 'decision_invalidated'
  | 'decision_expired'
  | 'decision_not_yet_valid'
  | 'evidence_missing'
  | 'evidence_expired'
  | 'evidence_revoked'
  | 'evidence_contradicted'
  | 'evidence_sandbox_only'
  | 'purpose_not_admitted'
  | 'release_authority_absent';

export type ProviderCustodyVerdict =
  | { kind: 'allow'; decision_id: string; reconciliation_only: boolean }
  | { kind: 'deny'; reason: ProviderDenialReason; decision_id: string | null };

/** Working error-code labels (registered in error-codes.ts). */
export const PROVIDER_DENIAL_CODE = 'PROVIDER.OPERATION.NOT_ADMITTED';
export const PROVIDER_EVIDENCE_STALE_CODE = 'PROVIDER.EVIDENCE.STALE';

/**
 * ADR-007 is Proposed and its release-manifest enforcer is absent, so no
 * runtime may claim production ENABLED (FR-021). Kept as a constant so the
 * first activation must change this line in a reviewed change.
 */
export const RELEASE_AUTHORITY_ENFORCED = false as boolean;

// ---------------------------------------------------------------- matching

const EXACT_FIELDS: ReadonlyArray<
  [
    keyof ProviderOperationRequest & keyof ProviderOperationDecision,
    ProviderDenialReason,
  ]
> = [
  ['catalogue_operation_id', 'operation_mismatch'],
  ['provider', 'provider_mismatch'],
  ['country', 'country_mismatch'],
  ['currency', 'currency_mismatch'],
  ['account_ref', 'account_mismatch'],
  ['product_version', 'product_version_mismatch'],
  ['signing_key_ref', 'signing_key_mismatch'],
  ['environment', 'environment_mismatch'],
];

/** First exact-field mismatch between a request and a decision, or null. */
export function exactMismatch(
  req: ProviderOperationRequest,
  d: ProviderOperationDecision,
): ProviderDenialReason | null {
  for (const [field, reason] of EXACT_FIELDS) {
    if ((req[field] ?? null) !== (d[field] ?? null)) return reason;
  }
  return null;
}

function decisionStateDenial(
  d: ProviderOperationDecision,
  now: Date,
): ProviderDenialReason | null {
  if (d.status === 'CANDIDATE') return 'candidate_only';
  if (d.status === 'DISABLED') return 'decision_disabled';
  if (d.status === 'INVALIDATED' || d.status === 'SUPERSEDED') {
    return 'decision_invalidated';
  }
  if (d.valid_from.getTime() > now.getTime()) return 'decision_not_yet_valid';
  if (d.valid_to && d.valid_to.getTime() <= now.getTime()) {
    return 'decision_expired';
  }
  return null;
}

/** FR-014: the evidence-loss rule for one decision's required evidence. */
export function evidenceDenial(
  d: ProviderOperationDecision,
  now: Date,
): ProviderDenialReason | null {
  // FR-013: a decision that names no evidence can never be current.
  if (d.required_evidence.length === 0) return 'evidence_missing';
  for (const kind of d.required_evidence) {
    const ev = d.evidence.find((e) => e.kind === kind);
    if (!ev || !ev.digest) return 'evidence_missing';
    if (ev.revoked) return 'evidence_revoked';
    if (ev.contradicted) return 'evidence_contradicted';
    if (ev.valid_to && ev.valid_to.getTime() <= now.getTime()) {
      return 'evidence_expired';
    }
    if (d.environment === 'live' && ev.environment !== 'live') {
      return 'evidence_sandbox_only';
    }
  }
  return null;
}

/**
 * Decide one exact provider operation (FR-013..FR-020).
 *
 * - No matching decision, or only a CANDIDATE, denies (FR-019).
 * - Every exact field must match: an M-Pesa KES decision never admits MTN,
 *   another currency, a refund or a payout (FR-018).
 * - A sandbox decision never admits a live request (FR-016, FR-021).
 * - Missing/expired/revoked/contradicted/sandbox-only evidence denies NEW
 *   effects only; reconciliation of an already started effect stays allowed
 *   at least privilege while the decision itself still matches (FR-014).
 * - SMS: an unadmitted purpose or expired pricing denies dispatch (FR-017).
 */
export function decideProviderOperation(
  req: ProviderOperationRequest,
  decisions: readonly ProviderOperationDecision[],
  now: Date,
  releaseAuthorityEnforced: boolean = RELEASE_AUTHORITY_ENFORCED,
): ProviderCustodyVerdict {
  const sameOperation = decisions.filter(
    (d) =>
      d.catalogue_operation_id === req.catalogue_operation_id &&
      d.provider === req.provider,
  );
  if (sameOperation.length === 0) {
    return { kind: 'deny', reason: 'no_decision', decision_id: null };
  }
  let firstDenial: ProviderCustodyVerdict | null = null;
  for (const d of sameOperation) {
    const verdict = decideAgainst(req, d, now);
    if (
      verdict.kind === 'allow' &&
      req.environment === 'live' &&
      !releaseAuthorityEnforced &&
      !verdict.reconciliation_only
    ) {
      // FR-021: no live effect while ADR-007's enforcer is absent.
      return {
        kind: 'deny',
        reason: 'release_authority_absent',
        decision_id: d.id,
      };
    }
    if (
      verdict.kind === 'allow' &&
      req.environment === 'live' &&
      !verdict.reconciliation_only &&
      matrixGaps(d).length > 0
    ) {
      // FR-013: an enabled live operation must name every matrix column.
      firstDenial ??= {
        kind: 'deny',
        reason: 'evidence_missing',
        decision_id: d.id,
      };
      continue;
    }
    if (verdict.kind === 'allow') return verdict;
    firstDenial ??= verdict;
  }
  return firstDenial as ProviderCustodyVerdict;
}

function decideAgainst(
  req: ProviderOperationRequest,
  d: ProviderOperationDecision,
  now: Date,
): ProviderCustodyVerdict {
  const deny = (reason: ProviderDenialReason): ProviderCustodyVerdict => ({
    kind: 'deny',
    reason,
    decision_id: d.id,
  });
  const mismatch = exactMismatch(req, d);
  if (mismatch) return deny(mismatch);
  const state = decisionStateDenial(d, now);
  if (state) return deny(state);
  if (d.environment === 'live' && d.status !== 'LIVE_APPROVED') {
    return deny('sandbox_only');
  }
  if (d.admitted_purposes && !d.admitted_purposes.includes(req.purpose ?? '')) {
    return deny('purpose_not_admitted');
  }
  const ev = evidenceDenial(d, now);
  if (ev) {
    return req.reconciliation_of_started_effect
      ? { kind: 'allow', decision_id: d.id, reconciliation_only: true }
      : deny(ev);
  }
  return {
    kind: 'allow',
    decision_id: d.id,
    reconciliation_only: req.reconciliation_of_started_effect === true,
  };
}

// ---------------------------------------------------------- invalidation

/** The binding fields whose change invalidates a decision (FR-020). */
export interface ProviderBindingChange {
  provider: string;
  account_ref?: string;
  currency?: string | null;
  signing_key_ref?: string | null;
  product_version?: string;
}

/**
 * FR-020: ids of current decisions a change of account, currency, signing key
 * or API version invalidates. A decision whose bound value differs from the
 * changed value must be revalidated before any further effect.
 */
export function decisionsInvalidatedBy(
  change: ProviderBindingChange,
  decisions: readonly ProviderOperationDecision[],
): string[] {
  const live = decisions.filter(
    (d) =>
      d.provider === change.provider &&
      d.status !== 'INVALIDATED' &&
      d.status !== 'SUPERSEDED',
  );
  return live
    .filter(
      (d) =>
        (change.account_ref !== undefined &&
          change.account_ref !== d.account_ref) ||
        (change.currency !== undefined && change.currency !== d.currency) ||
        (change.signing_key_ref !== undefined &&
          change.signing_key_ref !== d.signing_key_ref) ||
        (change.product_version !== undefined &&
          change.product_version !== d.product_version),
    )
    .map((d) => d.id);
}

// ------------------------------------------------------------ status model

export interface ProviderStatusFacts {
  decision: ProviderOperationDecision | null;
  /** ADR-007 accepted AND its release-manifest enforcer present. */
  release_authority_enforced: boolean;
  /** The active signed profile admits this exact operation. */
  profile_admits_operation: boolean;
  now: Date;
}

/**
 * FR-021: an installed SDK, a secret placeholder or a sandbox PASS never
 * yields ENABLED. ENABLED requires a LIVE_APPROVED, current, evidenced
 * decision AND an enforced release authority that admits the operation.
 */
export function deriveOperationStatus(
  f: ProviderStatusFacts,
): ProviderOperationStatus {
  const d = f.decision;
  if (!d || d.status === 'CANDIDATE') return 'CANDIDATE';
  if (d.status === 'DISABLED') return 'DISABLED';
  if (d.status === 'INVALIDATED' || d.status === 'SUPERSEDED') {
    return 'NEEDS_REVALIDATION';
  }
  if (decisionStateDenial(d, f.now) || evidenceDenial(d, f.now)) {
    return 'NEEDS_REVALIDATION';
  }
  if (d.environment === 'sandbox' || d.status === 'SANDBOX_VERIFIED') {
    return 'SANDBOX';
  }
  if (!f.release_authority_enforced || !f.profile_admits_operation) {
    return 'LIVE_PENDING_RELEASE';
  }
  // FR-013: ENABLED requires every matrix column to be named.
  if (matrixGaps(d).length > 0) return 'NEEDS_REVALIDATION';
  return 'ENABLED';
}

/**
 * FR-019 / SC-006: operations a provider may advertise. Only operations whose
 * derived status is ENABLED are advertised; a candidate advertises nothing.
 */
export function advertisedOperations(
  decisions: readonly ProviderOperationDecision[],
  now: Date,
  releaseAuthorityEnforced: boolean = RELEASE_AUTHORITY_ENFORCED,
): string[] {
  return decisions
    .filter(
      (d) =>
        deriveOperationStatus({
          decision: d,
          release_authority_enforced: releaseAuthorityEnforced,
          profile_admits_operation: releaseAuthorityEnforced,
          now,
        }) === 'ENABLED',
    )
    .map((d) => d.catalogue_operation_id);
}
