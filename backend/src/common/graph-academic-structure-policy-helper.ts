/**
 * BPA-ACADEMIC-STRUCTURE D2 - policy-input and target-contract boundary (non-activating).
 *
 * Pure verdict functions for core-school assessment policy and definitions:
 * exact decimal parsing (strings only, never JavaScript numbers), maximum and
 * score validation, status semantics (blank is never zero), weight-set
 * validation (refuse on overlap or gap, never normalise), a closed catalogue of
 * named rounding policies, policy-version and base-version compare-and-set
 * checks, calendar-date validation, recomputation that ignores client outputs,
 * and the core-school boundary that refuses parent-id activation.
 *
 * Deliberately has NO I/O: no Prisma client calls, no Nest, no clock, no
 * network. It enables no route, operation or job and grants no authority.
 * Scales, weights, pass marks and rounding values are data supplied by the
 * school's signed written policy (LB-07-ACADEMIC); nothing here supplies a
 * default for them. The only rounding rule in the catalogue is the platform's
 * existing printed-score rule (report-cards.helpers.ts, half-up at two places),
 * named explicitly so a policy version can select it.
 *
 * Spec: features/feature-02-academic-structure.md (FR-001..FR-007, US-02.1..3).
 * Refusal codes are WORKING LABELS; registration in error-codes.ts is feature 53.
 */
import { Prisma } from '@prisma/client';

// ------------------------------------------------------------------ verdicts

export type AcademicStructureRefusal =
  | 'NUMERIC_INVALID'
  | 'MAX_NOT_POSITIVE'
  | 'SCORE_OUT_OF_RANGE'
  | 'WEIGHT_INVALID'
  | 'WEIGHT_MISSING'
  | 'WEIGHT_POLICY_MISMATCH'
  | 'COMPONENT_UNKNOWN'
  | 'WEIGHTS_OVERLAP'
  | 'WEIGHTS_INCOMPLETE'
  | 'POLICY_REQUIRED_TOTAL_MISSING'
  | 'ROUNDING_POLICY_UNKNOWN'
  | 'STATUS_UNDEFINED'
  | 'DATE_INVALID'
  | 'UNIT_REQUIRED'
  | 'NO_ASSIGNMENT'
  | 'COLLISION'
  | 'POLICY_STALE'
  | 'ASSESSMENT_POLICY_NOT_CONFIGURED'
  | 'STALE_BASE_VERSION'
  | 'IDEMPOTENCY_KEY_REUSED'
  | 'CORE_SCHOOL_OUTCOME_NOT_ENABLED'
  | 'RESPONSIBLE_ACTOR_INVALID';

export type Verdict<T> =
  { ok: true; value: T } | { ok: false; refusal: AcademicStructureRefusal };

export const ok = <T>(value: T): Verdict<T> => ({ ok: true, value });
export const refuse = (refusal: AcademicStructureRefusal): Verdict<never> => ({
  ok: false,
  refusal,
});

// ------------------------------------------------------------ exact decimals

/** Optional minus, integer part, up to four fraction digits (numeric(12,4) / numeric(7,4)). */
const EXACT_DECIMAL = /^-?(0|[1-9]\d*)(\.\d{1,4})?$/;

/**
 * Accepts only a decimal STRING. A JavaScript number, exponent form, empty
 * string or more than four fraction digits is refused: binary floats must
 * never reach the arithmetic.
 */
export function parseExactDecimal(input: unknown): Verdict<Prisma.Decimal> {
  if (typeof input !== 'string' || !EXACT_DECIMAL.test(input)) {
    return refuse('NUMERIC_INVALID');
  }
  return ok(new Prisma.Decimal(input));
}

/** A maximum must be an exact decimal strictly greater than zero. */
export function validateMaximum(input: unknown): Verdict<Prisma.Decimal> {
  const parsed = parseExactDecimal(input);
  if (!parsed.ok) return parsed;
  if (parsed.value.lte(0)) return refuse('MAX_NOT_POSITIVE');
  return parsed;
}

/** A weight is an exact percentage in the half-open range (0, 100]. */
export function validateWeight(input: unknown): Verdict<Prisma.Decimal> {
  const parsed = parseExactDecimal(input);
  if (!parsed.ok) return refuse('WEIGHT_INVALID');
  if (parsed.value.lte(0) || parsed.value.gt(100)) {
    return refuse('WEIGHT_INVALID');
  }
  return parsed;
}

/** Valid calendar date in YYYY-MM-DD form (no time zone, no rollover such as 2026-02-30). */
export function parseCalendarDate(input: unknown): Verdict<string> {
  if (typeof input !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return refuse('DATE_INVALID');
  }
  const [y, m, d] = input.split('-').map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() !== m - 1 ||
    probe.getUTCDate() !== d
  ) {
    return refuse('DATE_INVALID');
  }
  return ok(input);
}

// ------------------------------------------------------------ score statuses

/**
 * BLANK is "not entered": it is neither zero nor absent nor complete.
 * ABSENT, EXEMPT, ACCOMMODATED and NOT_ASSESSED are explicit statuses whose
 * treatment must be named by the policy; they never coerce to zero.
 */
export type ScoreStatus =
  'ENTERED' | 'BLANK' | 'ABSENT' | 'EXEMPT' | 'ACCOMMODATED' | 'NOT_ASSESSED';

export type PolicyStatusSemantics = Partial<
  Record<Exclude<ScoreStatus, 'ENTERED' | 'BLANK'>, 'EXCLUDED'>
>;

export type ScoreOutcome =
  | { kind: 'ENTERED'; score: Prisma.Decimal }
  | { kind: 'NOT_ENTERED' }
  | { kind: 'NOT_COUNTED'; status: ScoreStatus };

export interface ScoreInput {
  status: ScoreStatus;
  score?: unknown;
}

/**
 * Interprets one score against its maximum under the policy's status semantics.
 * A non-entered status with no explicit policy entry is refused, not defaulted.
 */
export function evaluateScore(
  input: ScoreInput,
  maximum: Prisma.Decimal,
  statusSemantics: PolicyStatusSemantics,
): Verdict<ScoreOutcome> {
  if (input.status === 'BLANK') return ok({ kind: 'NOT_ENTERED' });
  if (input.status === 'ENTERED') {
    const score = parseExactDecimal(input.score);
    if (!score.ok) return score;
    if (score.value.lt(0) || score.value.gt(maximum)) {
      return refuse('SCORE_OUT_OF_RANGE');
    }
    return ok({ kind: 'ENTERED', score: score.value });
  }
  if (statusSemantics[input.status] === 'EXCLUDED') {
    return ok({ kind: 'NOT_COUNTED', status: input.status });
  }
  return refuse('STATUS_UNDEFINED');
}

// ------------------------------------------------------------------ weights

export interface WeightDefinition {
  component_key: string;
  weight: unknown;
}

export interface ResolvedWeight {
  component_key: string;
  weight: Prisma.Decimal;
}

/**
 * Validates a complete weight set against the policy's required total (a
 * policy value, never assumed here). Duplicate keys and totals above the
 * required total are overlap; totals below it are gaps. Both refuse; neither
 * is silently normalised.
 */
export function validateWeightSet(
  definitions: WeightDefinition[],
  requiredTotal: unknown,
): Verdict<ResolvedWeight[]> {
  const required = parseExactDecimal(requiredTotal);
  if (!required.ok || required.value.lte(0)) {
    return refuse('POLICY_REQUIRED_TOTAL_MISSING');
  }
  const seen = new Set<string>();
  const resolved: ResolvedWeight[] = [];
  let total = new Prisma.Decimal(0);
  for (const definition of definitions) {
    if (seen.has(definition.component_key)) return refuse('WEIGHTS_OVERLAP');
    seen.add(definition.component_key);
    const weight = validateWeight(definition.weight);
    if (!weight.ok) return weight;
    total = total.add(weight.value);
    resolved.push({
      component_key: definition.component_key,
      weight: weight.value,
    });
  }
  if (total.gt(required.value)) return refuse('WEIGHTS_OVERLAP');
  if (total.lt(required.value)) return refuse('WEIGHTS_INCOMPLETE');
  return ok(resolved);
}

/** Exactly one weight for the component; zero or several refuse the calculation. */
export function resolveComponentWeight(
  weights: ResolvedWeight[],
  componentKey: string,
): Verdict<Prisma.Decimal> {
  const matches = weights.filter((w) => w.component_key === componentKey);
  if (matches.length === 0) return refuse('WEIGHT_MISSING');
  if (matches.length > 1) return refuse('WEIGHTS_OVERLAP');
  return ok(matches[0].weight);
}

// ---------------------------------------------------------------- arithmetic

/**
 * Retained contribution before any policy rounding:
 * score * weight / maximum, computed in decimal. 17 of 20 at 30 is exactly 25.5.
 */
export function computeContribution(
  score: Prisma.Decimal,
  maximum: Prisma.Decimal,
  weight: Prisma.Decimal,
): Prisma.Decimal {
  return score.mul(weight).div(maximum);
}

/** Closed catalogue of named rounding policies (O-02-1). Extending it is a governed change. */
export const NAMED_ROUNDING_POLICIES = {
  HALF_UP_2DP: { decimalPlaces: 2, mode: Prisma.Decimal.ROUND_HALF_UP },
} as const;

export type NamedRoundingPolicy = keyof typeof NAMED_ROUNDING_POLICIES;

export function isNamedRoundingPolicy(policyName: string): boolean {
  return Object.prototype.hasOwnProperty.call(
    NAMED_ROUNDING_POLICIES,
    policyName,
  );
}

export function applyNamedRounding(
  value: Prisma.Decimal,
  policyName: string,
): Verdict<Prisma.Decimal> {
  if (!isNamedRoundingPolicy(policyName)) {
    return refuse('ROUNDING_POLICY_UNKNOWN');
  }
  const policy = NAMED_ROUNDING_POLICIES[policyName as NamedRoundingPolicy];
  return ok(value.toDecimalPlaces(policy.decimalPlaces, policy.mode));
}

// ------------------------------------------------------ compare-and-set / stale

/** A result is bound to the policy version it was computed under; a different current version refuses. */
export function checkPolicyBinding(
  boundPolicyVersionId: string,
  currentPolicyVersionId: string,
): Verdict<null> {
  return boundPolicyVersionId === currentPolicyVersionId
    ? ok(null)
    : refuse('POLICY_STALE');
}

/** Compare-and-set on a version counter: the authored base must equal the current version. */
export function checkBaseVersion(
  authoredBaseVersion: number,
  currentVersion: number,
): Verdict<null> {
  return authoredBaseVersion === currentVersion
    ? ok(null)
    : refuse('STALE_BASE_VERSION');
}

// ------------------------------------------------- recomputation (client-blind)

/** Response-only properties a client may send but which never become authority (SC-004). */
export const CLIENT_OUTPUT_KEYS = [
  'total',
  'letter',
  'letter_grade',
  'contribution',
  'percentage',
] as const;

/** Copy of a request body without client-calculated outputs. */
export function stripClientOutputs(
  body: Record<string, unknown>,
): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...body };
  for (const key of CLIENT_OUTPUT_KEYS) delete copy[key];
  return copy;
}

// --------------------------------------------------- core-school boundary

export const CORE_SCHOOL_OUTCOMES = [
  'REGISTRATION',
  'GPA',
  'RANK',
  'PROGRESSION',
  'COMPETENCY',
] as const;
export type CoreSchoolOutcome = (typeof CORE_SCHOOL_OUTCOMES)[number];

/** The one atomic contract id each outcome may select (closed map, no wildcard). */
export const CORE_SCHOOL_OUTCOME_CONTRACT: Readonly<
  Record<CoreSchoolOutcome, string>
> = {
  REGISTRATION: 'CONTRACT-REGISTRATION',
  GPA: 'CONTRACT-GPA',
  RANK: 'CONTRACT-RANK',
  PROGRESSION: 'CONTRACT-PROGRESSION',
  COMPETENCY: 'CONTRACT-COMPETENCY',
};

export interface CoreSchoolOutcomeRequest {
  outcome: CoreSchoolOutcome;
  /** A core-school parent id is never an activation source (BP-BLUEPRINT-0172-001). */
  source_kind: 'CORE_SCHOOL_PARENT' | 'ATOMIC_CONTRACT';
  atomic_contract_id?: string;
}

/**
 * Each outcome needs its own atomic contract id, enabled by the release
 * profile. A parent family id, a contract id that belongs to a different
 * outcome, or a contract id that is not enabled, is refused.
 */
export function evaluateCoreSchoolOutcome(
  request: CoreSchoolOutcomeRequest,
  enabledContractIds: ReadonlySet<string>,
): Verdict<null> {
  if (request.source_kind !== 'ATOMIC_CONTRACT') {
    return refuse('CORE_SCHOOL_OUTCOME_NOT_ENABLED');
  }
  if (
    request.atomic_contract_id !==
      CORE_SCHOOL_OUTCOME_CONTRACT[request.outcome] ||
    !enabledContractIds.has(request.atomic_contract_id)
  ) {
    return refuse('CORE_SCHOOL_OUTCOME_NOT_ENABLED');
  }
  return ok(null);
}
