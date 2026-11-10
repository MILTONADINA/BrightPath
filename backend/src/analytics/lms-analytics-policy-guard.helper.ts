import {
  ConflictException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import {
  ANALYTICS_FIELD_DENIED,
  applyFieldAllowlist,
  findForbiddenFields,
  FieldAllowlistResult,
} from './lms-analytics-recognition.helper';

/**
 * Feature 63 response, collection and decision guards (FR-002, FR-004, FR-006).
 *
 * Pure policy plus one small counter. No Prisma, no HTTP. Callers are the
 * analytics services that build a response, collect a field or use an
 * engagement signal.
 */

const logger = new Logger('LmsAnalyticsPolicy');

/**
 * FR-002: fail closed when an analytics payload carries a quality, rank,
 * percentile, sentiment or risk-level field. The error names the surface only,
 * never the field values and never learner identifiers.
 */
export function assertAnalyticsResponseShape<T>(
  payload: T,
  surface: string,
): T {
  const hits = findForbiddenFields(payload);
  if (hits.length > 0) {
    logger.warn(
      `analytics response refused surface=${surface} forbiddenFields=${hits.length}`,
    );
    throw new InternalServerErrorException({
      code: 'ANALYTICS.RESPONSE.FORBIDDEN_FIELD',
      surface,
    });
  }
  return payload;
}

/**
 * FR-004: counts denied (non-allowlisted) fields per surface. Only counts are
 * kept; field names and values are not retained in memory after the call.
 */
export class AnalyticsFieldDenialCounter {
  private readonly counts = new Map<string, number>();

  record(surface: string, deniedFields: readonly string[]): void {
    if (deniedFields.length === 0) return;
    this.counts.set(
      surface,
      (this.counts.get(surface) ?? 0) + deniedFields.length,
    );
    logger.warn(
      `${ANALYTICS_FIELD_DENIED} surface=${surface} count=${deniedFields.length}`,
    );
  }

  countFor(surface: string): number {
    return this.counts.get(surface) ?? 0;
  }

  total(): number {
    let sum = 0;
    for (const value of this.counts.values()) sum += value;
    return sum;
  }
}

export interface CollectionState {
  /** True once a school has withdrawn the policy for this collection. */
  withdrawn: boolean;
}

/**
 * FR-004: keeps only allowlisted fields. A denied field is counted under
 * `analytics_field_denied`. A withdrawn collection keeps nothing and is not
 * counted as denial, because nothing was attempted against the allowlist.
 */
export function collectAllowlistedFields(
  surface: string,
  input: Record<string, unknown>,
  allowlist: readonly string[],
  state: CollectionState,
  counter: AnalyticsFieldDenialCounter,
): Record<string, unknown> {
  const result: FieldAllowlistResult = applyFieldAllowlist(
    input,
    allowlist,
    state.withdrawn,
  );
  if (!state.withdrawn) counter.record(surface, result.denied);
  return result.kept;
}

export type PurgeAction = 'DELETE' | 'RECONCILE';

export interface WithdrawalPurgeStep {
  projection: string;
  action: PurgeAction;
}

/**
 * FR-004 CTO decision (2026-11-09, features/feature-63 lines 56, 93): on policy
 * withdrawal collection and projections stop at once. Indicator values and
 * their copies (contests, cues derived from values) are DELETED: they are
 * short-lived and no retention period is invented. Recognition awards and
 * audience history are RECONCILED: removed from the audience view while the
 * award and prior audience history stay for the lawful record.
 */
export const WITHDRAWAL_PROJECTION_ACTIONS: Readonly<
  Record<string, PurgeAction>
> = {
  participation_indicator_values: 'DELETE',
  participation_contests: 'DELETE',
  support_cues: 'DELETE',
  recognition_awards: 'RECONCILE',
  recognition_audience_history: 'RECONCILE',
};

/**
 * Builds the purge plan for a withdrawal. Every projection must be registered;
 * an unregistered projection has no decided action and is refused rather than
 * defaulted (no invented retention rule).
 */
export function planWithdrawalPurge(
  projections: readonly string[],
): WithdrawalPurgeStep[] {
  return projections.map((projection) => {
    const action = Object.prototype.hasOwnProperty.call(
      WITHDRAWAL_PROJECTION_ACTIONS,
      projection,
    )
      ? WITHDRAWAL_PROJECTION_ACTIONS[projection]
      : undefined;
    if (action === undefined) {
      throw new InternalServerErrorException({
        code: 'ANALYTICS.WITHDRAWAL.PROJECTION_UNREGISTERED',
      });
    }
    return { projection, action };
  });
}

/** FR-004 / LB-07: the collection is configured per school by a signed version. */
export const PARTICIPATION_COLLECTION = 'participation.indicators';

export type CollectionAvailability = 'ACTIVE' | 'WITHDRAWN' | 'NOT_CONFIGURED';

/**
 * FR-004 / LB-07: collection runs only under a configured, unwithdrawn policy
 * version. A missing or withdrawn version stops the collection immediately; no
 * default is assumed.
 */
export function assertCollectionActive(state: CollectionAvailability): void {
  if (state === 'ACTIVE') return;
  throw new ConflictException({
    code:
      state === 'WITHDRAWN'
        ? 'ANALYTICS.COLLECTION.WITHDRAWN'
        : 'ANALYTICS.COLLECTION.NOT_CONFIGURED',
  });
}

/** Engagement signal use categories (FR-006). */
const ENGAGEMENT_HIGH_IMPACT_USES = [
  'AT_RISK_STATE',
  'SUSPENSION',
  'GRADE_CHANGE',
  'PLACEMENT',
  'REFERRAL',
  'FEE_ACTION',
  'LEARNER_NOTIFICATION',
  'GUARDIAN_NOTIFICATION',
] as const;

export type EngagementUse =
  (typeof ENGAGEMENT_HIGH_IMPACT_USES)[number] | 'CUE_SUGGEST';

export interface EngagementUseRequest {
  origin: 'AUTOMATIC' | 'HUMAN_REVIEW';
  useKind: EngagementUse;
  cueState: 'SUGGESTED' | 'UNDER_REVIEW' | 'CONFIRMED_BY_HUMAN' | 'DISMISSED';
  /** True only when a source other than the engagement cue supports the decision. */
  hasIndependentEvidence: boolean;
}

export type EngagementUseDecision =
  | { allowed: true }
  | {
      allowed: false;
      code:
        | 'ENGAGEMENT_AUTOMATIC_USE_FORBIDDEN'
        | 'ENGAGEMENT_HUMAN_CONFIRMATION_REQUIRED'
        | 'ENGAGEMENT_CUE_SOLE_BASIS';
    };

/**
 * FR-006: low or incomplete engagement never creates an at-risk state, a
 * high-impact decision input or a notification automatically. The only
 * automatic output is a SUGGESTED cue. A high-impact use needs a human
 * confirmation and evidence that is not the cue alone.
 */
export function evaluateEngagementUse(
  request: EngagementUseRequest,
): EngagementUseDecision {
  if (request.useKind === 'CUE_SUGGEST') {
    return request.cueState === 'SUGGESTED'
      ? { allowed: true }
      : {
          allowed: false,
          code: 'ENGAGEMENT_HUMAN_CONFIRMATION_REQUIRED',
        };
  }
  if (request.origin === 'AUTOMATIC') {
    return { allowed: false, code: 'ENGAGEMENT_AUTOMATIC_USE_FORBIDDEN' };
  }
  if (request.cueState !== 'CONFIRMED_BY_HUMAN') {
    return { allowed: false, code: 'ENGAGEMENT_HUMAN_CONFIRMATION_REQUIRED' };
  }
  if (!request.hasIndependentEvidence) {
    return { allowed: false, code: 'ENGAGEMENT_CUE_SOLE_BASIS' };
  }
  return { allowed: true };
}
