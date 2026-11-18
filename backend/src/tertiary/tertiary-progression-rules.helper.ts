import { Prisma } from '@prisma/client';

/**
 * BPB-TERTIARY-ADMISSION-PROGRESSION D2 - pure progression-side rules (FR-008
 * to FR-011, FR-017). No Prisma access, no Nest, no clock. Every threshold,
 * band, duration and consequence arrives in a policy body; nothing here is a
 * default and no example value is a constant.
 */

// ------------------------------------------------------------------ dates

/** School-local calendar date (YYYY-MM-DD) of an instant (INV-TIME-001). */
export function schoolLocalDate(instant: Date, timezone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

/** A `@db.Date` value for a school-local calendar date string. */
export function dateOnly(local: string): Date {
  return new Date(`${local}T00:00:00.000Z`);
}

export function addCalendarDays(local: string, days: number): string {
  return new Date(dateOnly(local).getTime() + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

export function calendarDaysBetween(from: string, to: string): number {
  return Math.round(
    (dateOnly(to).getTime() - dateOnly(from).getTime()) / 86_400_000,
  );
}

// ------------------------------------------------------------------ FR-008

export interface StandingRule {
  calculation_version: string;
  outcomes: Partial<Record<string, string[]>>;
}

export interface StandingEvidence {
  calculation_version: string;
  calculated_value: string;
  source_ref: string;
}

export type StandingVerdict =
  | { ok: true }
  | {
      ok: false;
      code:
        | 'policy_missing'
        | 'calculation_mismatch'
        | 'outcome_not_in_rule'
        | 'evidence_incomplete';
    };

/**
 * `standingDecisionAllowed(rule, evidence)`: a GPA (or any value) with no
 * approved rule creates nothing. With the rule, the decision must name the
 * rule's calculation version, carry the calculated evidence and use an outcome
 * code the rule defines for that kind.
 */
export function standingDecisionAllowed(
  rule: StandingRule | null,
  evidence: Partial<StandingEvidence> | null,
  decision: { kind: string; outcome_code: string },
): StandingVerdict {
  if (!rule) return { ok: false, code: 'policy_missing' };
  if (
    !evidence ||
    typeof evidence.calculated_value !== 'string' ||
    evidence.calculated_value.trim() === '' ||
    typeof evidence.source_ref !== 'string' ||
    evidence.source_ref.trim() === ''
  ) {
    return { ok: false, code: 'evidence_incomplete' };
  }
  if (evidence.calculation_version !== rule.calculation_version) {
    return { ok: false, code: 'calculation_mismatch' };
  }
  if (!rule.outcomes[decision.kind]?.includes(decision.outcome_code)) {
    return { ok: false, code: 'outcome_not_in_rule' };
  }
  return { ok: true };
}

// ------------------------------------------------------------------ FR-009

export interface DeferralStatusFacts {
  state: 'DEFERRED' | 'ACTIVE';
  effective_from: string | null;
  effective_to: string | null;
  reason: string | null;
  consequences: unknown;
}

/**
 * `deferralVisibility(status, viewer)`: ordinary status reveals only the
 * minimal deferral state and interval. The reason and the consequence detail
 * appear only to a viewer holding the separate protected-reason grant.
 */
export function deferralVisibility(
  status: DeferralStatusFacts,
  viewer: { canReadProtected: boolean },
) {
  const minimal = {
    state: status.state,
    effective_from: status.effective_from,
    effective_to: status.effective_to,
  };
  return viewer.canReadProtected
    ? { ...minimal, reason: status.reason, consequences: status.consequences }
    : minimal;
}

/** Interval must be explicit and within the approved maximum; no default duration. */
export function deferralIntervalAllowed(
  from: string,
  to: string,
  policy: { max_interval_days: number },
): boolean {
  const days = calendarDaysBetween(from, to);
  return days > 0 && days <= policy.max_interval_days;
}

export type ReinstatementRefusal =
  'programme_withdrawn' | 'offering_not_open' | 'prerequisites_unmet';

/** Revalidate current availability and prerequisites; names every exact reason. */
export function reinstatementRefusals(
  offering: { status: string; published_to: Date | null } | null,
  prerequisites: { required: readonly string[]; satisfied: readonly string[] },
  now: Date,
): ReinstatementRefusal[] {
  const refusals: ReinstatementRefusal[] = [];
  if (!offering || offering.status !== 'published') {
    refusals.push('programme_withdrawn');
  } else if (
    offering.published_to !== null &&
    now.getTime() >= offering.published_to.getTime()
  ) {
    refusals.push('offering_not_open');
  }
  if (
    prerequisites.required.some((p) => !prerequisites.satisfied.includes(p))
  ) {
    refusals.push('prerequisites_unmet');
  }
  return refusals;
}

// ------------------------------------------------------------------ FR-010

/**
 * `clearanceMayRestrict(policy)`: an access restriction needs the exact
 * independent clearance policy for that kind. Without it the obligation stays
 * a record; it never suppresses an earned result or a learner right.
 */
export function clearanceMayRestrict(
  policy: { kinds: readonly string[]; minimum_impact: string } | null,
  kind: string,
  scope: string,
): boolean {
  return (
    policy !== null &&
    policy.kinds.includes(kind) &&
    scope === policy.minimum_impact
  );
}

// ------------------------------------------------------------------ FR-011

export interface AwardPolicyBody {
  scale_version: string;
  rounding_version: string;
  rounding_mode: 'half_up' | 'floor' | 'ceil';
  decimals: number;
  repeat_treatment: 'best' | 'latest' | 'average';
  boundaries: Array<{ class_code: string; min: string }>;
}

export interface CourseResult {
  course_ref: string;
  attempt_no: number;
  score: string;
  weight: string;
  scale_version: string;
  rounding_version: string;
}

export type ClassificationVerdict =
  | {
      ok: true;
      final_score: string;
      class_code: string;
      provenance: Array<{
        course_ref: string;
        treatment: string;
        counted: string;
        attempts: Array<{ attempt_no: number; score: string }>;
      }>;
    }
  | { ok: false; code: 'version_mixed' | 'no_results' };

const ROUNDING = {
  half_up: Prisma.Decimal.ROUND_HALF_UP,
  floor: Prisma.Decimal.ROUND_FLOOR,
  ceil: Prisma.Decimal.ROUND_CEIL,
} as const;

/**
 * `classifyAward(scores, scaleVersion)`: classify under the effective award
 * policy only. Results on any other scale or rounding version (an example band
 * set, a stale version, a missing version) are rejected as mixed. The repeat
 * treatment and rounding come from the policy; every attempt is kept as
 * provenance; a score exactly on a boundary takes that boundary's class.
 */
export function classifyAward(
  results: readonly CourseResult[],
  policy: AwardPolicyBody,
): ClassificationVerdict {
  if (results.length === 0) return { ok: false, code: 'no_results' };
  if (
    results.some(
      (r) =>
        r.scale_version !== policy.scale_version ||
        r.rounding_version !== policy.rounding_version,
    )
  ) {
    return { ok: false, code: 'version_mixed' };
  }
  const byCourse = new Map<string, CourseResult[]>();
  for (const result of results) {
    byCourse.set(result.course_ref, [
      ...(byCourse.get(result.course_ref) ?? []),
      result,
    ]);
  }
  let weighted = new Prisma.Decimal(0);
  let weights = new Prisma.Decimal(0);
  const provenance: Array<{
    course_ref: string;
    treatment: string;
    counted: string;
    attempts: Array<{ attempt_no: number; score: string }>;
  }> = [];
  for (const [course, attempts] of byCourse) {
    const counted = countedScore(attempts, policy.repeat_treatment);
    const weight = new Prisma.Decimal(attempts[attempts.length - 1].weight);
    weighted = weighted.plus(counted.times(weight));
    weights = weights.plus(weight);
    provenance.push({
      course_ref: course,
      treatment: policy.repeat_treatment,
      counted: counted.toString(),
      attempts: attempts.map((a) => ({
        attempt_no: a.attempt_no,
        score: a.score,
      })),
    });
  }
  const final = weighted
    .dividedBy(weights)
    .toDecimalPlaces(policy.decimals, ROUNDING[policy.rounding_mode]);
  const reached = policy.boundaries.filter((b) =>
    final.greaterThanOrEqualTo(new Prisma.Decimal(b.min)),
  );
  return {
    ok: true,
    final_score: final.toFixed(policy.decimals),
    class_code: reached[reached.length - 1]?.class_code ?? 'NOT_CLASSIFIED',
    provenance,
  };
}

function countedScore(
  attempts: readonly CourseResult[],
  treatment: AwardPolicyBody['repeat_treatment'],
): Prisma.Decimal {
  const scores = attempts.map((a) => new Prisma.Decimal(a.score));
  if (treatment === 'best') return Prisma.Decimal.max(...scores);
  if (treatment === 'average') {
    return scores
      .reduce((sum, s) => sum.plus(s), new Prisma.Decimal(0))
      .dividedBy(scores.length);
  }
  const latest = attempts.reduce((a, b) =>
    b.attempt_no > a.attempt_no ? b : a,
  );
  return new Prisma.Decimal(latest.score);
}
