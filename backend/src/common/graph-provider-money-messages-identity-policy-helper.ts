/**
 * BPB-PROVIDER-MONEY-MESSAGES-IDENTITY D2 - pure operation-separation policy.
 *
 * Refund, payout, recurring mandate, card tokenization, mobile payment prompt
 * and inbound collection are DIFFERENT provider operations. Each is admitted
 * only by an exact decision naming provider, account, environment, country,
 * currency and tenant/school scope, inside its validity window. Proving one
 * operation never admits a sibling (FR-001, FR-003, FR-005, FR-007, FR-009).
 * The same exact-key rule covers messaging channels and identity factors
 * (FR-015), so approving one channel or factor never admits another.
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`),
 * no network. It grants nothing by itself; services gather the facts from
 * tenant- and school-scoped queries and ask this module for the verdict.
 *
 * Spec: features/feature-75-provider-money-messages-identity.md.
 */
import { createHash } from 'crypto';

// --------------------------------------------------------------- vocabulary

/** Closed money-operation vocabulary (Data Model: provider_operation_decisions). */
export const MONEY_OPERATIONS = [
  'COLLECTION',
  'REFUND',
  'PAYOUT',
  'MANDATE',
  'TOKENIZE',
  'PROMPT',
] as const;
export type MoneyOperation = (typeof MONEY_OPERATIONS)[number];

/** The four operations this feature creates; collection/refund pre-exist. */
export const SEPARATED_OPERATIONS = [
  'MANDATE',
  'PAYOUT',
  'PROMPT',
  'TOKENIZE',
] as const;
export type SeparatedOperation = (typeof SEPARATED_OPERATIONS)[number];

/** FR-015 messaging channels named by the spec. */
export const MESSAGING_CHANNELS = ['SMS', 'EMAIL', 'WHATSAPP', 'PUSH'] as const;
export type MessagingChannel = (typeof MESSAGING_CHANNELS)[number];

export type ProviderOperationFamily = 'MONEY' | 'MESSAGING' | 'IDENTITY';

/**
 * One exact operation key. Identity factor types are NOT a closed list here:
 * SECURITY_SPEC 1.6 says the release profile names the enabled provider factor
 * types, so the factor id is carried verbatim and compared exactly.
 */
export interface ProviderOperationKey {
  readonly family: ProviderOperationFamily;
  /** MONEY: a MoneyOperation; MESSAGING: a channel; IDENTITY: a factor type. */
  readonly operation: string;
}

export const operationKeyId = (key: ProviderOperationKey): string =>
  `${key.family}:${key.operation}`;

export type ProviderEnvironment = 'SANDBOX' | 'LIVE';

/** A versioned admission row, as read from provider_operation_decisions. */
export interface ProviderOperationDecisionFacts {
  readonly id: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly family: ProviderOperationFamily;
  readonly operation: string;
  readonly provider: string;
  readonly accountRef: string;
  readonly environment: ProviderEnvironment;
  readonly country: string;
  readonly currency: string | null;
  readonly validFrom: Date;
  readonly validTo: Date;
  readonly revokedAt: Date | null;
}

/** What the caller asks to do, derived server-side (never trusted from a client). */
export interface ProviderOperationRequest {
  readonly key: ProviderOperationKey;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly provider: string;
  readonly accountRef: string;
  readonly environment: ProviderEnvironment;
  readonly country: string;
  /** Required for MONEY operations; null for messaging and identity. */
  readonly currency: string | null;
}

export type OperationDenialReason =
  | 'operation_not_admitted'
  | 'provider_account_mismatch'
  | 'scope_mismatch'
  | 'environment_mismatch'
  | 'country_mismatch'
  | 'currency_mismatch'
  | 'authority_stale'
  | 'authority_revoked';

/** Working error labels; status per the API Requirements table. */
export const OPERATION_DENIALS: Readonly<
  Record<OperationDenialReason, { status: 403 | 409; label: string }>
> = {
  operation_not_admitted: { status: 403, label: 'OPERATION_NOT_ADMITTED' },
  provider_account_mismatch: {
    status: 403,
    label: 'PROVIDER_ACCOUNT_MISMATCH',
  },
  scope_mismatch: { status: 403, label: 'OPERATION_NOT_ADMITTED' },
  environment_mismatch: { status: 403, label: 'OPERATION_NOT_ADMITTED' },
  country_mismatch: { status: 403, label: 'OPERATION_NOT_ADMITTED' },
  currency_mismatch: { status: 403, label: 'OPERATION_NOT_ADMITTED' },
  authority_stale: { status: 409, label: 'AUTHORITY_STALE' },
  authority_revoked: { status: 409, label: 'AUTHORITY_STALE' },
};

/** OperationSeparationDecision (Key Entities): allow or deny-before-effect. */
export type OperationSeparationDecision =
  | { readonly outcome: 'allow'; readonly decisionId: string }
  | { readonly outcome: 'deny'; readonly reason: OperationDenialReason };

// --------------------------------------------------------------- admission

const sameKey = (
  d: ProviderOperationDecisionFacts,
  key: ProviderOperationKey,
): boolean => d.family === key.family && d.operation === key.operation;

const upper = (v: string | null): string | null =>
  v === null ? null : v.trim().toUpperCase();

/**
 * Evaluate one request against the decisions on record. Only a decision for
 * the EXACT operation key is considered at all, so a collection or refund
 * decision can never admit a mandate, payout, prompt or tokenization, and an
 * SMS decision can never admit WhatsApp. Among exact-key candidates the most
 * specific mismatch is reported so operators see why it was refused.
 */
export function admitProviderOperation(
  request: ProviderOperationRequest,
  decisions: readonly ProviderOperationDecisionFacts[],
  now: Date,
): OperationSeparationDecision {
  const candidates = decisions.filter((d) => sameKey(d, request.key));
  if (candidates.length === 0) {
    return { outcome: 'deny', reason: 'operation_not_admitted' };
  }
  // TOKENIZE carries no amount, so its decisions are currency-free (migration
  // CHECK: family <> 'MONEY' OR operation = 'TOKENIZE' OR currency IS NOT NULL);
  // the exact comparison below still requires decision.currency === null.
  if (
    request.key.family === 'MONEY' &&
    request.key.operation !== 'TOKENIZE' &&
    !request.currency
  ) {
    return { outcome: 'deny', reason: 'currency_mismatch' };
  }
  let worst: OperationDenialReason = 'operation_not_admitted';
  const rank: OperationDenialReason[] = [
    'operation_not_admitted',
    'scope_mismatch',
    'provider_account_mismatch',
    'environment_mismatch',
    'country_mismatch',
    'currency_mismatch',
    'authority_revoked',
    'authority_stale',
  ];
  const note = (reason: OperationDenialReason): void => {
    if (rank.indexOf(reason) > rank.indexOf(worst)) worst = reason;
  };
  for (const d of candidates) {
    if (
      d.tenantId !== request.tenantId ||
      d.organizationId !== request.organizationId
    ) {
      note('scope_mismatch');
      continue;
    }
    if (
      d.provider !== request.provider ||
      d.accountRef !== request.accountRef
    ) {
      note('provider_account_mismatch');
      continue;
    }
    if (d.environment !== request.environment) {
      note('environment_mismatch');
      continue;
    }
    if (upper(d.country) !== upper(request.country)) {
      note('country_mismatch');
      continue;
    }
    if (upper(d.currency) !== upper(request.currency)) {
      note('currency_mismatch');
      continue;
    }
    // Written as negated "still current" tests so an Invalid Date (NaN) on the
    // clock or on any validity bound fails CLOSED: every NaN comparison is
    // false, so the old `<=` / `<` / `>=` form silently admitted (FR-009).
    const nowMs = now.getTime();
    if (d.revokedAt !== null && !(d.revokedAt.getTime() > nowMs)) {
      note('authority_revoked');
      continue;
    }
    if (!(nowMs >= d.validFrom.getTime() && nowMs < d.validTo.getTime())) {
      note('authority_stale');
      continue;
    }
    return { outcome: 'allow', decisionId: d.id };
  }
  return { outcome: 'deny', reason: worst };
}

/**
 * FR-014 / INV-AUTHZ-008: before every DELAYED effect the authority is
 * re-derived from the current decisions, and it must still be the SAME
 * decision the intent was admitted under (a re-issued decision is a new
 * approval and needs a new intent).
 */
export function revalidateBeforeDelayedEffect(
  request: ProviderOperationRequest,
  admittedDecisionId: string,
  currentDecisions: readonly ProviderOperationDecisionFacts[],
  now: Date,
): OperationSeparationDecision {
  const verdict = admitProviderOperation(request, currentDecisions, now);
  if (verdict.outcome === 'deny') return verdict;
  if (verdict.decisionId !== admittedDecisionId) {
    return { outcome: 'deny', reason: 'authority_stale' };
  }
  return verdict;
}

// ------------------------------------------------------------ state machine

/** Declared states (Screen Requirements chips; Unknown = indeterminate). */
export type OperationState =
  | 'REQUESTED'
  | 'AWAITING_PROVIDER'
  | 'INDETERMINATE'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'REVOKED';

const TERMINAL: ReadonlySet<OperationState> = new Set<OperationState>([
  'SUCCEEDED',
  'FAILED',
  'REVOKED',
]);

const COMMON_TRANSITIONS: Readonly<Record<OperationState, OperationState[]>> = {
  REQUESTED: ['AWAITING_PROVIDER', 'FAILED'],
  AWAITING_PROVIDER: ['SUCCEEDED', 'FAILED', 'INDETERMINATE'],
  INDETERMINATE: ['SUCCEEDED', 'FAILED'],
  SUCCEEDED: [],
  FAILED: [],
  REVOKED: [],
};

/**
 * Per-operation machines. A mandate is the only operation with a standing
 * effect, so only it leaves SUCCEEDED (to REVOKED: "the mandate enters a
 * revocation path" when entitlement lapses).
 */
export const OPERATION_STATE_MACHINES: Readonly<
  Record<SeparatedOperation, Readonly<Record<OperationState, OperationState[]>>>
> = {
  MANDATE: { ...COMMON_TRANSITIONS, SUCCEEDED: ['REVOKED'] },
  PAYOUT: COMMON_TRANSITIONS,
  PROMPT: COMMON_TRANSITIONS,
  TOKENIZE: { ...COMMON_TRANSITIONS, SUCCEEDED: ['REVOKED'] },
};

export function canTransition(
  operation: SeparatedOperation,
  from: OperationState,
  to: OperationState,
): boolean {
  return OPERATION_STATE_MACHINES[operation][from].includes(to);
}

/** Settled: no provider outcome is pending (a SUCCEEDED mandate may still be revoked). */
export const isTerminalState = (state: OperationState): boolean =>
  TERMINAL.has(state);

/** Non-terminal states that block a second PROMPT for the same obligation. */
export const PENDING_STATES: readonly OperationState[] = [
  'REQUESTED',
  'AWAITING_PROVIDER',
  'INDETERMINATE',
];

/**
 * FR-006: may the provider be asked to act (again) for an intent in `state`?
 * Only a fresh REQUESTED intent dispatches. AWAITING_PROVIDER and
 * INDETERMINATE are already sent - re-sending would be a duplicate prompt,
 * payout or mandate - so they reconcile by provider QUERY, never by resend.
 */
export const mayDispatch = (state: OperationState): boolean =>
  state === 'REQUESTED';

/** A post-send timeout keeps the outcome unknown; it is never "failed". */
export const stateAfterPostSendTimeout = (): OperationState => 'INDETERMINATE';

// ---------------------------------------------------------------- identity

/** Effect-defining inputs (FR-012): amount, currency, payer, invoice, account. */
export interface OperationEffectInputs {
  readonly operation: SeparatedOperation;
  readonly organizationId: string;
  readonly provider: string;
  readonly accountRef: string;
  readonly amountMinor: string | null;
  readonly currency: string | null;
  readonly payerId: string | null;
  readonly recipientRef: string | null;
  readonly obligationRef: string | null;
}

/** Canonical, order-independent digest; any changed input is a new intent. */
export function operationInputDigest(inputs: OperationEffectInputs): string {
  const canonical = JSON.stringify([
    'bpb-provider-operation-v1',
    inputs.operation,
    inputs.organizationId,
    inputs.provider,
    inputs.accountRef,
    inputs.amountMinor,
    inputs.currency === null ? null : inputs.currency.toUpperCase(),
    inputs.payerId,
    inputs.recipientRef,
    inputs.obligationRef,
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}

export type IntentReplayVerdict =
  | { readonly kind: 'new' }
  | { readonly kind: 'replay' }
  | { readonly kind: 'conflict' };

/** Same intent_id + same digest replays; same intent_id + other digest is 409. */
export function classifyIntentReplay(
  existing: { inputDigest: string; operation: string } | null,
  incomingDigest: string,
  incomingOperation: SeparatedOperation,
): IntentReplayVerdict {
  if (!existing) return { kind: 'new' };
  if (
    existing.inputDigest !== incomingDigest ||
    existing.operation !== incomingOperation
  ) {
    return { kind: 'conflict' };
  }
  return { kind: 'replay' };
}

/** Distinct identity namespaces (FR-012): never compare across them. */
export const IDENTITY_NAMESPACES = {
  intent: 'op-intent',
  effect: 'op-effect',
  providerReference: 'provider-ref',
} as const;

export const namespacedId = (
  namespace: keyof typeof IDENTITY_NAMESPACES,
  id: string,
): string => `${IDENTITY_NAMESPACES[namespace]}:${id}`;

// ------------------------------------------------------------------- money

/** FR-013: exact integer minor units as a string; no float ever. */
export const MINOR_UNITS = /^(?:0|[1-9]\d{0,17})$/;

export function isExactMinorUnits(value: unknown): value is string {
  return typeof value === 'string' && MINOR_UNITS.test(value);
}

/** Positive exact minor-unit amount, as BigInt, or null when not exact. */
export function parsePositiveMinorUnits(value: unknown): bigint | null {
  if (!isExactMinorUnits(value)) return null;
  const parsed = BigInt(value);
  return parsed > 0n ? parsed : null;
}

/**
 * The provider must report the same currency and account it was admitted
 * for (Edge Cases: "deny and quarantine, never convert").
 */
export function providerResultMatchesDecision(
  expected: { accountRef: string; currency: string | null },
  reported: { accountRef: string; currency: string | null },
): boolean {
  return (
    expected.accountRef === reported.accountRef &&
    upper(expected.currency) === upper(reported.currency)
  );
}
