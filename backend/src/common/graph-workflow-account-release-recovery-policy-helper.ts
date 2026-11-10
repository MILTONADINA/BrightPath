import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';

/**
 * BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY (feature 93) - pure decision functions.
 *
 * No I/O. Every lifecycle service delegates its decision here so the unit
 * spec can exercise each acceptance criterion without a database. No timing,
 * grace, notice or appeal value is defined in this file: they arrive only in a
 * signed SubscriptionPolicy version (O-93-1). With no policy version, past-due
 * cannot be entered.
 */

export type CollectionIntentStatus =
  'pending' | 'settled' | 'failed' | 'indeterminate';

export interface IntentFact {
  status: CollectionIntentStatus;
  amount: Prisma.Decimal.Value;
  currency: string;
  disputed?: boolean;
  method?: 'manual' | 'provider';
}

export interface PolicySnapshot {
  id: string;
  policy_version: number;
  grace_period_hours: number | null;
  skew_tolerance_seconds: number;
  outage_rule: 'extend_grace' | 'retain_access' | null;
  allows_immediate_cancel: boolean;
  minimum_rights: string[];
}

export type ProviderHealth = 'healthy' | 'outage' | 'unknown';

// ---------------------------------------------------------------- past-due

export type PastDueRefusal =
  | 'POLICY_ABSENT'
  | 'GRACE_UNDEFINED'
  | 'WITHIN_GRACE'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_INDETERMINATE'
  | 'DISPUTE_OPEN'
  | 'PROVIDER_OUTAGE'
  | 'EVIDENCE_REQUIRED'
  | 'NO_PERIOD_END'
  | 'STATE_NOT_ACTIVE';

export interface PastDueEntryInput {
  status: string;
  policy: PolicySnapshot | null;
  dbNow: Date;
  periodEnd: Date | null;
  intents: IntentFact[];
  providerHealth: ProviderHealth;
  nonCollectionEvidenceRef: string | null;
}

/**
 * FR-009: past-due is a recorded transition under a policy version with
 * evidence of non-collection. Elapsed time alone, a pending/indeterminate or
 * disputed payment, a provider outage (or unknown provider health) and clock
 * skew never enter past-due. All reasons are returned, not just the first.
 */
export function evaluatePastDueEntry(input: PastDueEntryInput): {
  allowed: boolean;
  refusals: PastDueRefusal[];
} {
  const refusals: PastDueRefusal[] = [];
  if (input.status !== 'active') refusals.push('STATE_NOT_ACTIVE');
  if (!input.policy) refusals.push('POLICY_ABSENT');
  else if (input.policy.grace_period_hours === null)
    refusals.push('GRACE_UNDEFINED');
  if (!input.periodEnd) refusals.push('NO_PERIOD_END');
  if (
    input.policy &&
    input.policy.grace_period_hours !== null &&
    input.periodEnd
  ) {
    const boundary =
      input.periodEnd.getTime() +
      input.policy.grace_period_hours * 3_600_000 +
      input.policy.skew_tolerance_seconds * 1000;
    if (input.dbNow.getTime() <= boundary) refusals.push('WITHIN_GRACE');
  }
  if (input.intents.some((i) => i.status === 'pending'))
    refusals.push('PAYMENT_PENDING');
  if (input.intents.some((i) => i.status === 'indeterminate'))
    refusals.push('PAYMENT_INDETERMINATE');
  if (input.intents.some((i) => i.disputed === true))
    refusals.push('DISPUTE_OPEN');
  // Unknown provider health is treated as an outage (fail-closed) whenever a
  // provider-method intent is involved; manual-only collection is unaffected.
  if (
    input.intents.some((i) => i.method === 'provider') &&
    input.providerHealth !== 'healthy'
  )
    refusals.push('PROVIDER_OUTAGE');
  if (!input.nonCollectionEvidenceRef) refusals.push('EVIDENCE_REQUIRED');
  return { allowed: refusals.length === 0, refusals };
}

/**
 * FR-009 exit: past-due is cleared only by recorded settlement evidence and
 * never while any intent is indeterminate (no fabricated settlement).
 */
export function evaluatePastDueExit(input: {
  status: string;
  intents: IntentFact[];
  settlementEvidenceRef: string | null;
}): { allowed: boolean; refusals: string[] } {
  const refusals: string[] = [];
  if (input.status !== 'past_due') refusals.push('STATE_NOT_PAST_DUE');
  if (input.intents.some((i) => i.status === 'indeterminate'))
    refusals.push('PAYMENT_INDETERMINATE');
  if (!input.intents.some((i) => i.status === 'settled'))
    refusals.push('SETTLEMENT_NOT_RECORDED');
  if (!input.settlementEvidenceRef) refusals.push('EVIDENCE_REQUIRED');
  return { allowed: refusals.length === 0, refusals };
}

// ---------------------------------------------------------- minimum rights

/**
 * FR-010 / O-93-2: operations a past-due, suspended or disputed tenant keeps.
 * The set is the decided default; a signed policy may only add to it.
 */
export const MINIMUM_RIGHTS_OPERATIONS: readonly string[] = [
  'auth.sign_in',
  'auth.recovery',
  'saas.billing.dispute',
  'saas.subscription.read',
  'tenant.records.read_own',
  'tenant.data_return.request',
  'safety.emergency_communications',
  'saas.collection_intent.reconcile',
];

export const RESTRICTED_STATUSES: readonly string[] = ['past_due', 'suspended'];

export function isRetainedDuringRestriction(
  operationId: string,
  policy: Pick<PolicySnapshot, 'minimum_rights'> | null,
): boolean {
  if (MINIMUM_RIGHTS_OPERATIONS.includes(operationId)) return true;
  return policy?.minimum_rights.includes(operationId) ?? false;
}

// ------------------------------------------------------------ cancellation

export type CancellationTimeRefusal =
  'EFFECTIVE_IN_PAST' | 'IMMEDIATE_NOT_PERMITTED';

/**
 * FR-011: cancellation is effective at an explicit instant. A past instant is
 * refused; an instant within the skew tolerance of now is "immediate" and only
 * allowed when the policy permits an immediate stop. Without a policy only a
 * future instant is accepted.
 */
export function validateCancellationEffectiveAt(
  effectiveAt: Date,
  dbNow: Date,
  policy: PolicySnapshot | null,
): CancellationTimeRefusal | null {
  const tolerance = (policy?.skew_tolerance_seconds ?? 0) * 1000;
  const delta = effectiveAt.getTime() - dbNow.getTime();
  if (delta < -tolerance) return 'EFFECTIVE_IN_PAST';
  if (delta <= tolerance && policy?.allows_immediate_cancel !== true)
    return 'IMMEDIATE_NOT_PERMITTED';
  return null;
}

export interface CurrencyConsequence {
  currency: string;
  settled: string;
  outstanding: string;
  refunded: string;
  forgiven: string;
}

/**
 * FR-011/FR-012 exact money: one entry per currency (never summed across
 * currencies). Outstanding = pending + indeterminate intents, which remain
 * reconcilable. Nothing is refunded or forgiven (BP-PAYMENT-REFUND-001 off).
 */
export function cancellationConsequences(
  intents: IntentFact[],
): CurrencyConsequence[] {
  const by = new Map<
    string,
    { settled: Prisma.Decimal; outstanding: Prisma.Decimal }
  >();
  for (const intent of intents) {
    const row = by.get(intent.currency) ?? {
      settled: new Prisma.Decimal(0),
      outstanding: new Prisma.Decimal(0),
    };
    const amount = new Prisma.Decimal(intent.amount);
    if (intent.status === 'settled') row.settled = row.settled.plus(amount);
    if (intent.status === 'pending' || intent.status === 'indeterminate')
      row.outstanding = row.outstanding.plus(amount);
    by.set(intent.currency, row);
  }
  return [...by.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, v]) => ({
      currency,
      settled: v.settled.toFixed(6),
      outstanding: v.outstanding.toFixed(6),
      refunded: '0.000000',
      forgiven: '0.000000',
    }));
}

// ------------------------------------------------------------ reactivation

export type ReactivationBlocker =
  | 'PROFILE_STALE'
  | 'INDETERMINATE_EFFECT'
  | 'EVIDENCE_EXPIRED'
  | 'QUOTA_EXCEEDED'
  | 'ARTIFACT_INCOMPATIBLE';

export interface ReactivationInput {
  priorProfileCurrent: boolean;
  indeterminateEffects: number;
  evidenceExpiresAt: Date | null;
  dbNow: Date;
  usage: { students: number; staff: number; storageBytes: number };
  limits: {
    students: number | null;
    staff: number | null;
    storageBytes: number | null;
  };
  artifactsCompatible: boolean;
}

/** FR-013: itemized blockers in a fixed order; empty means eligible. */
export function evaluateReactivationEligibility(
  input: ReactivationInput,
): ReactivationBlocker[] {
  const blockers: ReactivationBlocker[] = [];
  if (!input.priorProfileCurrent) blockers.push('PROFILE_STALE');
  if (input.indeterminateEffects > 0) blockers.push('INDETERMINATE_EFFECT');
  if (!input.evidenceExpiresAt || input.evidenceExpiresAt <= input.dbNow)
    blockers.push('EVIDENCE_EXPIRED');
  const over = (used: number, limit: number | null) =>
    limit !== null && used > limit;
  if (
    over(input.usage.students, input.limits.students) ||
    over(input.usage.staff, input.limits.staff) ||
    over(input.usage.storageBytes, input.limits.storageBytes)
  )
    blockers.push('QUOTA_EXCEEDED');
  if (!input.artifactsCompatible) blockers.push('ARTIFACT_INCOMPATIBLE');
  return blockers;
}

// --------------------------------------------------------------- renewals

export type RenewalRefusal =
  | 'TERM_NOT_CONTIGUOUS'
  | 'TERM_WINDOW_INVALID'
  | 'AMOUNT_INVALID'
  | 'STATE_NOT_RENEWABLE';

/**
 * FR-007: the next term is explicit and contiguous with the previous term (or
 * the current period end for the first recorded term). Term length is not
 * invented: the operator states start and end.
 */
export function evaluateRenewalRequest(input: {
  status: string;
  cancelAtPeriodEnd: boolean;
  previousEnd: Date | null;
  startsAt: Date;
  endsAt: Date;
  amount: string;
}): RenewalRefusal[] {
  const refusals: RenewalRefusal[] = [];
  if (input.status !== 'active' || input.cancelAtPeriodEnd)
    refusals.push('STATE_NOT_RENEWABLE');
  if (
    input.previousEnd &&
    input.startsAt.getTime() !== input.previousEnd.getTime()
  )
    refusals.push('TERM_NOT_CONTIGUOUS');
  if (input.endsAt.getTime() <= input.startsAt.getTime())
    refusals.push('TERM_WINDOW_INVALID');
  let amount: Prisma.Decimal | null = null;
  try {
    amount = new Prisma.Decimal(input.amount);
  } catch {
    amount = null;
  }
  if (!amount || amount.isNegative() || amount.decimalPlaces() > 6)
    refusals.push('AMOUNT_INVALID');
  return refusals;
}

/**
 * FR-008: a term becomes the service period only after its collection intent
 * is settled with evidence. Creation, invoice or provider acceptance alone
 * never renews.
 */
export function termActivatesOnReconcile(
  outcome: CollectionIntentStatus,
  evidenceRef: string | null,
): boolean {
  return outcome === 'settled' && !!evidenceRef;
}

/** Allowed collection-intent reconciliation edges (FR-012). */
export function canReconcileIntent(
  from: CollectionIntentStatus,
  to: CollectionIntentStatus,
): boolean {
  if (from === 'settled' || from === 'failed') return false;
  if (from === to) return false;
  return to === 'settled' || to === 'failed' || to === 'indeterminate';
}

// ------------------------------------------------------------ idempotency

/** Stable semantic digest of a request body for intent replay comparison. */
export function semanticDigest(value: unknown): string {
  return createHash('sha256').update(stableStringify(value)).digest('hex');
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
    .join(',')}}`;
}

/** Denial log fields: operation class and tenant hash only (no payload). */
export function tenantHash(tenantId: string | null | undefined): string {
  if (!tenantId) return 'none';
  return createHash('sha256').update(tenantId).digest('hex').slice(0, 16);
}
