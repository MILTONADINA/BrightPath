/**
 * Work, time and leave policy (feature 43, BPA-WORK-AND-LEAVE).
 *
 * Pure, framework-free domain rules. Nothing here reads a database, a clock or
 * the environment: every function takes the facts it needs and either returns a
 * plan or throws a {@link WlPolicyError}. `staff/work-and-leave.helper.ts` and
 * the leave services own persistence and translate these errors to HTTP; the
 * migration repeats the structural rules (CHECK, EXCLUDE, append-only and
 * ledger-guard triggers) so a direct-SQL bypass hits the same walls.
 *
 * Invariants encoded here:
 *  - employment terms and schedules are effective-dated versions: a change is a
 *    compare-and-swap on the base version and never rewrites a prior version;
 *  - a missing, failed or disputed capture is unresolved evidence, never
 *    absence or misconduct (there is no "absent" state in the model);
 *  - only MANUAL capture is built; QR, CARD, LOCATION and BIOMETRIC stay
 *    refused as not admitted, and the replay/binding rules a future channel
 *    must follow are fixed here;
 *  - a timesheet is approved only by a human who is not its subject, after an
 *    explicit review of disputes, leave overlap, unresolved days and staleness;
 *  - leave balances are the exact decimal SUM of an append-only ledger;
 *  - an assessment records exact criteria and source versions and can commit no
 *    pay, promotion, discipline or termination effect;
 *  - payroll admits only approved, non-superseded versions.
 *
 * Policy-only rules (the profile that enables them builds their runtime input;
 * until then they are proved on these pure functions, and the structural
 * guarantee is the absence of any route or table write):
 *  - evaluateQrScan / evaluateCardRead: QR and card capture are not built
 *    (O-43-1b), so no scan or card read reaches them;
 *  - interpretUnavailableReading: a denied, missing or failed reading is a GAP
 *    for every channel; the only channel built (MANUAL) has no reading to fail;
 *  - the payroll cutoff of planLeaveDecision: the cutoff is a fact of the frozen
 *    payroll cohort (BPA-PAYROLL), so the pipeline passes no cutoff yet.
 * Wired at runtime: assertScheduleIsPlanOnly (publish), assertNoEmploymentEffect
 * (assessments) and the ledger reconciliation behind the divergence signal
 * (findLedgerMismatches / leaveDivergenceSignal, every balance read).
 */
import { createHash } from 'node:crypto';

// ───────────────────────────── errors and signals ─────────────────────────────

export type WlStatus = 400 | 403 | 404 | 409 | 422;

/** Operational signals (counters/gauges in the observability section). */
export const WL_SIGNALS = {
  CONFLICTING_TERMS: 'conflicting_effective_terms',
  FOREIGN_TERM_VERSION: 'overlapping_or_foreign_employment_version',
  UNRESOLVED_CAPTURE: 'unresolved_time_capture_or_unauthorized_monitoring',
  LEAVE_MISMATCH: 'leave_balance_conflict_or_cutoff_mismatch',
  OPAQUE_ADVERSE: 'opaque_adverse_inference_or_blocked_response',
} as const;
export type WlSignal = (typeof WL_SIGNALS)[keyof typeof WL_SIGNALS];

/**
 * Working error labels (DOMAIN.CATEGORY.SPECIFIC). Feature 53 registers them in
 * the shared error-code registry; until then they travel in the response body.
 * RELEASE.OPERATION.DISABLED is the final registered name for an unadmitted
 * operation (decision DC-5).
 */
export const WL_CODES = {
  DISABLED: 'RELEASE.OPERATION.DISABLED',
  AUTHORITY_UNAVAILABLE: 'RELEASE.AUTHORITY.UNAVAILABLE',
  NOT_FOUND: 'EMPLOYMENT.RESOURCE.NOT_FOUND',
  FORBIDDEN: 'EMPLOYMENT.ACCESS.DENIED',
  PAYLOAD_INVALID: 'EMPLOYMENT.PAYLOAD.INVALID',
  DATE_INVALID: 'EMPLOYMENT.DATE.INVALID',
  INTENT_CONFLICT: 'EMPLOYMENT.INTENT.CONFLICT',
  TERMS_STALE_BASE: 'EMPLOYMENT.TERMS.STALE_BASE',
  TERMS_OVERLAP: 'EMPLOYMENT.TERMS.OVERLAP',
  TERMS_NOT_FOUND: 'EMPLOYMENT.TERMS.NOT_FOUND',
  TERMS_ALREADY_CORRECTED: 'EMPLOYMENT.TERMS.ALREADY_CORRECTED',
  TERMS_CORRECTION_DATES: 'EMPLOYMENT.TERMS.CORRECTION_DATES',
  TERMS_SELF_CHANGE: 'EMPLOYMENT.TERMS.SELF_CHANGE',
  COMPENSATION_VERSIONED: 'EMPLOYMENT.COMPENSATION.USE_TERMS_ROUTE',
  NOTICE_ALREADY_BOUND: 'EMPLOYMENT.NOTICE.ALREADY_BOUND',
  SCHEDULE_STALE_BASE: 'EMPLOYMENT.SCHEDULE.STALE_BASE',
  SCHEDULE_OVERLAP: 'EMPLOYMENT.SCHEDULE.OVERLAP',
  SCHEDULE_NOT_FOUND: 'EMPLOYMENT.SCHEDULE.NOT_FOUND',
  SCHEDULE_NOT_DRAFT: 'EMPLOYMENT.SCHEDULE.NOT_DRAFT',
  SCHEDULE_SHIFT_INVALID: 'EMPLOYMENT.SCHEDULE.SHIFT_INVALID',
  SCHEDULE_NOTICE_REQUIRED: 'EMPLOYMENT.SCHEDULE.NOTICE_REQUIRED',
  SCHEDULE_NOT_EVIDENCE: 'EMPLOYMENT.SCHEDULE.NOT_EVIDENCE',
  MONITORING_FIELD: 'TIME.CAPTURE.MONITORING_FIELD',
  APPROVAL_REQUIRED: 'TIME.CAPABILITY.APPROVAL_REQUIRED',
  NOT_BUILT: 'TIME.CAPABILITY.NOT_BUILT',
  UNCERTAINTY_INVALID: 'TIME.MANUAL.UNCERTAINTY_INVALID',
  OBSERVATION_INVALID: 'TIME.OBSERVATION.INVALID',
  OBSERVATION_IN_FUTURE: 'TIME.OBSERVATION.IN_FUTURE',
  OBSERVATION_ALREADY_CORRECTED: 'TIME.OBSERVATION.ALREADY_CORRECTED',
  TIMESHEET_SELF_APPROVAL: 'EMPLOYMENT.TIMESHEET.SELF_APPROVAL',
  TIMESHEET_REVIEW_REQUIRED: 'EMPLOYMENT.TIMESHEET.REVIEW_REQUIRED',
  TIMESHEET_STALE: 'EMPLOYMENT.TIMESHEET.STALE_VERSION',
  TIMESHEET_ALREADY_APPROVED: 'EMPLOYMENT.TIMESHEET.ALREADY_APPROVED',
  TIMESHEET_EXISTS: 'EMPLOYMENT.TIMESHEET.EXISTS',
  TIMESHEET_PERIOD_INVALID: 'EMPLOYMENT.TIMESHEET.PERIOD_INVALID',
  TIMESHEET_CORRECTION_INVALID: 'EMPLOYMENT.TIMESHEET.CORRECTION_INVALID',
  POLICY_STALE_BASE: 'LEAVE.POLICY.STALE_BASE',
  POLICY_OVERLAP: 'LEAVE.POLICY.OVERLAP',
  LEAVE_STALE_VERSION: 'LEAVE.REQUEST.STALE_VERSION',
  LEAVE_TYPE_UNKNOWN: 'LEAVE.TYPE.NOT_IN_POLICY',
  LEAVE_EVIDENCE_INVALID: 'LEAVE.EVIDENCE.INVALID',
  CAPABILITY_CHANNEL_INVALID: 'TIME.CAPABILITY.CHANNEL_INVALID',
  ASSESSMENT_ID_REQUIRED: 'PERFORMANCE.ASSESSMENT.ID_REQUIRED',
  CRITERIA_STALE_BASE: 'PERFORMANCE.CRITERIA.STALE_BASE',
  LEAVE_DAYS_INVALID: 'LEAVE.DAYS.INVALID',
  LEAVE_DECISION_INVALID: 'LEAVE.DECISION.INVALID',
  LEAVE_PARTIAL_INVALID: 'LEAVE.DECISION.PARTIAL_INVALID',
  LEAVE_REASON_REQUIRED: 'LEAVE.DECISION.REASON_REQUIRED',
  LEAVE_SELF_DECISION: 'LEAVE.DECISION.SELF_APPROVAL',
  LEAVE_NOT_DESIGNATED: 'LEAVE.DECISION.NOT_DESIGNATED',
  LEDGER_SELF_POSTING: 'LEAVE.LEDGER.SELF_POSTING',
  LEAVE_BALANCE_INSUFFICIENT: 'LEAVE.BALANCE.INSUFFICIENT',
  LEAVE_TERMINAL: 'LEAVE.REQUEST.TERMINAL',
  PURPOSE_NOT_PERMITTED: 'PERFORMANCE.PURPOSE.NOT_PERMITTED',
  ASSESSMENT_CONFLICT: 'PERFORMANCE.ASSESSMENT.CONFLICT',
  ASSESSMENT_STALE: 'PERFORMANCE.ASSESSMENT.STALE_VERSION',
  CRITERIA_STALE: 'PERFORMANCE.CRITERIA.STALE',
  EVIDENCE_STALE: 'PERFORMANCE.EVIDENCE.STALE',
  SOURCE_FORBIDDEN: 'PERFORMANCE.SOURCE.FORBIDDEN',
  SOURCE_NOT_PERMITTED: 'PERFORMANCE.SOURCE.NOT_PERMITTED',
  SCOPE_NOT_FOUND: 'PERFORMANCE.SCOPE.NOT_FOUND',
  REASONS_REQUIRED: 'PERFORMANCE.REASONS.REQUIRED',
  RATINGS_INVALID: 'PERFORMANCE.RATINGS.INVALID',
  EFFECT_NOT_ADMITTED: 'PERFORMANCE.EFFECT.NOT_ADMITTED',
  PAYROLL_UNAPPROVED: 'PAYROLL.INPUT.UNAPPROVED_SOURCE',
  PAYROLL_QUANTITY_INVALID: 'PAYROLL.INPUT.QUANTITY_INVALID',
  PAYROLL_CONFLICTING: 'PAYROLL.INPUT.CONFLICTING_VERSIONS',
  PAYROLL_SCOPE: 'PAYROLL.INPUT.SCOPE',
  PAYROLL_DUPLICATE: 'PAYROLL.INPUT.DUPLICATE',
  PAYROLL_ADJUSTS_UNKNOWN: 'PAYROLL.INPUT.ADJUSTS_UNKNOWN',
  PAYROLL_COHORT_NOT_FROZEN: 'PAYROLL.INPUT.COHORT_NOT_FROZEN',
} as const;

/**
 * A refusal decided by policy. `details` is safe to return to the caller;
 * `internal` is for the log line only (it can name the reason a not-admitted
 * answer stays byte-identical to the client).
 */
export class WlPolicyError extends Error {
  constructor(
    readonly code: string,
    readonly status: WlStatus,
    message: string,
    readonly details: Record<string, unknown> = {},
    readonly signal: WlSignal | null = null,
    readonly internal: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'WlPolicyError';
  }
}

const NOT_ADMITTED_MESSAGE = 'This operation is not available.';

function notAdmitted(internal: Record<string, unknown>): WlPolicyError {
  return new WlPolicyError(
    WL_CODES.DISABLED,
    404,
    NOT_ADMITTED_MESSAGE,
    {},
    null,
    internal,
  );
}

// ──────────────────────────────── primitives ────────────────────────────────

/** Stable JSON: object keys sorted, undefined dropped, Dates as ISO strings. */
function stableJson(value: unknown): string {
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1)); // keys are unique, so never equal
    return `{${entries
      .map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/** Semantic digest binding an intent_id to what the caller actually asked for. */
export function requestDigest(value: unknown): string {
  return createHash('sha256').update(stableJson(value)).digest('hex');
}

/** Replay of the same intent keeps one effect; a changed request is a conflict. */
export function classifyReplay(
  existingDigest: string | null,
  digest: string,
): 'NEW' | 'REPLAY' {
  if (existingDigest === null) return 'NEW';
  if (existingDigest === digest) return 'REPLAY';
  throw new WlPolicyError(
    WL_CODES.INTENT_CONFLICT,
    409,
    'This intent was already used for a different request.',
  );
}

/**
 * SQLSTATE of a database refusal as Prisma 7 with the pg driver adapter reports
 * it: P2002 for a unique violation, P2039 wrapping the original code (23P01
 * exclusion, 23514 check, 23000 append-only trigger) for everything else.
 */
export function dbErrorCode(error: unknown): string | null {
  const e = error as {
    code?: unknown;
    meta?: { driverAdapterError?: { cause?: { originalCode?: unknown } } };
  } | null;
  const original = e?.meta?.driverAdapterError?.cause?.originalCode;
  if (typeof original === 'string') return original;
  return typeof e?.code === 'string' ? e.code : null;
}

/** Column names of a unique violation (empty when the error is not one). */
export function uniqueViolationFields(error: unknown): string[] {
  const e = error as {
    code?: unknown;
    meta?: {
      target?: unknown;
      driverAdapterError?: { cause?: { constraint?: { fields?: unknown } } };
    };
  } | null;
  if (e?.code !== 'P2002') return [];
  const fields = e.meta?.driverAdapterError?.cause?.constraint?.fields;
  const target = e.meta?.target;
  const list = Array.isArray(fields)
    ? fields
    : Array.isArray(target)
      ? target
      : [];
  return list.filter((f): f is string => typeof f === 'string');
}

/**
 * Whether a failed effect may have lost to a concurrent request that committed
 * the same intent: any unique or exclusion violation (Postgres reports the
 * version, period or intent constraint in an order the caller does not control)
 * or a policy refusal read as a stale base (409).
 */
export function mayHaveLostToTwin(error: unknown): boolean {
  if (uniqueViolationFields(error).length > 0) return true;
  const sqlstate = dbErrorCode(error);
  if (sqlstate === '23505' || sqlstate === '23P01') return true;
  if (error instanceof WlPolicyError) return error.status === 409;
  // Framework-free: any HTTP-shaped refusal (WorkLeaveException) that reads 409.
  const http = error as { getStatus?: () => number } | null;
  return typeof http?.getStatus === 'function' && http.getStatus() === 409;
}

/**
 * Run an effect; when it lost to a concurrent request that committed the same
 * intent, return what that request committed: re-read by (tenant_id, intent_id)
 * on any lost-race failure. A lookup that finds nothing leaves the original
 * refusal untouched.
 */
export async function replayOnRace<T>(
  attempt: () => Promise<T>,
  lookup: () => Promise<T | null>,
): Promise<T> {
  try {
    return await attempt();
  } catch (error) {
    if (mayHaveLostToTwin(error)) {
      const committed = await lookup();
      if (committed) return committed;
    }
    throw error;
  }
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** School-local calendar day, `YYYY-MM-DD`, validated as a real date. */
export function assertIsoDate(value: unknown): string {
  if (typeof value === 'string' && ISO_DATE.test(value)) {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    ) {
      return value;
    }
  }
  throw new WlPolicyError(
    WL_CODES.DATE_INVALID,
    400,
    'Dates must be real calendar days in YYYY-MM-DD form.',
  );
}

export function addDays(date: string, days: number): string {
  const base = new Date(`${assertIsoDate(date)}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

/** `@db.Date` columns are calendar days stored at UTC midnight. */
export function toDbDate(isoDay: string): Date {
  return new Date(`${assertIsoDate(isoDay)}T00:00:00.000Z`);
}

export function fromDbDate(value: Date | null | undefined): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

/** School-local calendar day of an instant in the tenant's IANA timezone. */
export function localDay(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(instant);
}

/** Every day of a period, inclusive, as school-local calendar days. */
export function daysBetween(
  start: string,
  end: string,
  maxDays = 62,
): string[] {
  const from = assertIsoDate(start);
  const to = assertIsoDate(end);
  const span = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  if (!(span >= 0) || span + 1 > maxDays) {
    throw new WlPolicyError(
      WL_CODES.TIMESHEET_PERIOD_INVALID,
      422,
      `A period runs from one day to at most ${maxDays} days.`,
    );
  }
  return Array.from({ length: span + 1 }, (_, i) => addDays(from, i));
}

/** ISO weekday of a school-local day: Monday = 1 ... Sunday = 7. */
function isoWeekday(date: string): number {
  const day = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return ((day + 6) % 7) + 1;
}

const cleanText = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

// ───────────────────────── employment terms (FR-001/002) ─────────────────────────

export interface TermVersionView {
  id: string;
  version: number;
  effective_from: string;
  effective_to: string | null;
  superseded_by_id: string | null;
}

export interface TermChangeRequest {
  /** The version the caller based the edit on (0 for the first version). */
  expected_version: number;
  effective_from?: string;
  effective_to?: string | null;
  /** Set to correct an earlier version instead of changing the terms. */
  corrects_version?: number;
  reason: string;
  notice_ref?: string | null;
}

export interface TermChangePlan {
  version: number;
  prior_version_id: string | null;
  corrects_version_id: string | null;
  /** The corrected version is marked superseded; it is never rewritten. */
  supersede: { id: string } | null;
  /** The only change a prior version may receive: its end date closes. */
  close_prior: { id: string; effective_to: string } | null;
  effective_from: string;
  effective_to: string | null;
}

const latestOf = <T extends { version: number }>(
  rows: readonly T[],
): T | null =>
  rows.reduce<T | null>(
    (best, row) => (best === null || row.version > best.version ? row : best),
    null,
  );

/** Compare-and-swap an edit onto the term history and decide what it creates. */
export function planTermChange(
  history: readonly TermVersionView[],
  request: TermChangeRequest,
): TermChangePlan {
  const latest = latestOf(history);
  const currentVersion = latest?.version ?? 0;
  if (request.expected_version !== currentVersion) {
    throw new WlPolicyError(
      WL_CODES.TERMS_STALE_BASE,
      409,
      'The employment terms changed after you opened them.',
      {
        expected_version: request.expected_version,
        current_version: currentVersion,
        current_term_version_id: latest?.id ?? null,
      },
    );
  }
  const live = history.filter((row) => row.superseded_by_id === null);

  if (request.corrects_version !== undefined) {
    const target = history.find((r) => r.version === request.corrects_version);
    if (!target) {
      throw new WlPolicyError(
        WL_CODES.TERMS_NOT_FOUND,
        404,
        'The version to correct does not exist.',
      );
    }
    if (target.superseded_by_id !== null) {
      throw new WlPolicyError(
        WL_CODES.TERMS_ALREADY_CORRECTED,
        409,
        'That version was already corrected; correct its replacement.',
        { superseded_by_id: target.superseded_by_id },
      );
    }
    if (
      request.effective_from !== undefined &&
      request.effective_from !== target.effective_from
    ) {
      throw new WlPolicyError(
        WL_CODES.TERMS_CORRECTION_DATES,
        422,
        'A correction keeps the effective dates of the version it corrects.',
      );
    }
    return {
      version: currentVersion + 1,
      prior_version_id: target.id,
      corrects_version_id: target.id,
      supersede: { id: target.id },
      close_prior: null,
      effective_from: target.effective_from,
      effective_to: target.effective_to,
    };
  }

  const from = assertIsoDate(request.effective_from);
  const to =
    request.effective_to === undefined || request.effective_to === null
      ? null
      : assertIsoDate(request.effective_to);
  if (to !== null && to < from) {
    throw new WlPolicyError(
      WL_CODES.DATE_INVALID,
      400,
      'The effective end date is before the start date.',
    );
  }
  const head = live.reduce<TermVersionView | null>(
    (best, row) =>
      best === null || row.effective_from > best.effective_from ? row : best,
    null,
  );
  let closePrior: TermChangePlan['close_prior'] = null;
  if (head) {
    const overlaps =
      from <= head.effective_from ||
      (head.effective_to !== null && from <= head.effective_to);
    if (overlaps) {
      throw new WlPolicyError(
        WL_CODES.TERMS_OVERLAP,
        409,
        'The new terms overlap an effective version; correct that version instead.',
        { conflicting_version: head.version },
        WL_SIGNALS.CONFLICTING_TERMS,
      );
    }
    if (head.effective_to === null) {
      closePrior = { id: head.id, effective_to: addDays(from, -1) };
    }
  }
  return {
    version: currentVersion + 1,
    prior_version_id: head?.id ?? null,
    corrects_version_id: null,
    supersede: null,
    close_prior: closePrior,
    effective_from: from,
    effective_to: to,
  };
}

/** Bind the employee notice or acceptance to the exact version, once per kind. */
export function bindNoticeToVersion(
  history: readonly TermVersionView[],
  version: number,
  existingKinds: readonly string[],
  kind: 'NOTICE' | 'ACCEPTANCE',
): { term_version_id: string; version: number; kind: 'NOTICE' | 'ACCEPTANCE' } {
  const target = history.find((row) => row.version === version);
  if (!target) {
    throw new WlPolicyError(
      WL_CODES.TERMS_NOT_FOUND,
      404,
      'That terms version does not exist.',
    );
  }
  if (target.superseded_by_id !== null) {
    throw new WlPolicyError(
      WL_CODES.TERMS_ALREADY_CORRECTED,
      409,
      'That version was corrected; bind the notice to the correcting version.',
      { superseded_by_id: target.superseded_by_id },
    );
  }
  if (existingKinds.includes(kind)) {
    throw new WlPolicyError(
      WL_CODES.NOTICE_ALREADY_BOUND,
      409,
      'This version already carries that notice.',
    );
  }
  return { term_version_id: target.id, version: target.version, kind };
}

// ─────────────────────────── work schedules (FR-003) ───────────────────────────

export interface ShiftInput {
  weekday: number;
  starts_at: string;
  ends_at: string;
}

export interface ScheduleVersionView {
  id: string;
  version: number;
  effective_from: string;
  effective_to: string | null;
  status: 'DRAFT' | 'PUBLISHED';
  shifts: readonly ShiftInput[];
}

const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_SHIFTS = 28;

const clockMinutes = (hhmm: string): number =>
  Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

function assertShifts(shifts: readonly ShiftInput[]): void {
  const bad = (): never => {
    throw new WlPolicyError(
      WL_CODES.SCHEDULE_SHIFT_INVALID,
      422,
      'Each shift needs a weekday 1-7 and a start before its end (HH:MM).',
    );
  };
  if (!Array.isArray(shifts) || shifts.length > MAX_SHIFTS) bad();
  for (const shift of shifts) {
    const weekdayOk =
      Number.isInteger(shift.weekday) &&
      shift.weekday >= 1 &&
      shift.weekday <= 7;
    const timesOk =
      CLOCK_TIME.test(shift.starts_at) && CLOCK_TIME.test(shift.ends_at);
    if (
      !weekdayOk ||
      !timesOk ||
      clockMinutes(shift.ends_at) <= clockMinutes(shift.starts_at)
    ) {
      bad();
    }
  }
}

/** A schedule is a versioned plan: drafting it creates no evidence of any kind. */
export function planScheduleDraft(
  history: readonly ScheduleVersionView[],
  request: {
    expected_version: number;
    effective_from: string;
    shifts: readonly ShiftInput[];
  },
): {
  version: number;
  prior_version_id: string | null;
  status: 'DRAFT';
  effective_from: string;
} {
  const from = assertIsoDate(request.effective_from);
  assertShifts(request.shifts);
  const latest = latestOf(history);
  const currentVersion = latest?.version ?? 0;
  if (request.expected_version !== currentVersion) {
    throw new WlPolicyError(
      WL_CODES.SCHEDULE_STALE_BASE,
      409,
      'The schedule changed after you opened it.',
      {
        expected_version: request.expected_version,
        current_version: currentVersion,
      },
    );
  }
  const head = publishedHead(history);
  if (head && from <= head.effective_from) {
    throw new WlPolicyError(
      WL_CODES.SCHEDULE_OVERLAP,
      409,
      'A new schedule must start after the schedule in force.',
      { conflicting_version: head.version },
    );
  }
  return {
    version: currentVersion + 1,
    prior_version_id: head?.id ?? null,
    status: 'DRAFT',
    effective_from: from,
  };
}

function publishedHead(
  history: readonly ScheduleVersionView[],
): ScheduleVersionView | null {
  return history
    .filter((row) => row.status === 'PUBLISHED')
    .reduce<ScheduleVersionView | null>(
      (best, row) =>
        best === null || row.effective_from > best.effective_from ? row : best,
      null,
    );
}

export interface ScheduleSideEffects {
  time_observations: number;
  timesheets: number;
  leave_decisions: number;
  payroll_input_count: number;
}

/** Publishing keeps the prior schedule for its dates and records the notice. */
export function planSchedulePublish(
  history: readonly ScheduleVersionView[],
  version: number,
  request: { notice_ref: string },
): {
  publish: { id: string };
  close_prior: { id: string; effective_to: string } | null;
  notice: { recorded: true; notice_ref: string };
  side_effects: ScheduleSideEffects;
} {
  const target = history.find((row) => row.version === version);
  if (!target) {
    throw new WlPolicyError(
      WL_CODES.SCHEDULE_NOT_FOUND,
      404,
      'That schedule version does not exist.',
    );
  }
  if (target.status !== 'DRAFT') {
    throw new WlPolicyError(
      WL_CODES.SCHEDULE_NOT_DRAFT,
      409,
      'Only a draft schedule can be published.',
    );
  }
  const noticeRef = cleanText(request.notice_ref);
  if (noticeRef === '') {
    throw new WlPolicyError(
      WL_CODES.SCHEDULE_NOTICE_REQUIRED,
      422,
      'Publishing a schedule records the employee notice reference.',
    );
  }
  const prior = publishedHead(history);
  let closePrior: { id: string; effective_to: string } | null = null;
  if (prior) {
    const overlaps =
      target.effective_from <= prior.effective_from ||
      (prior.effective_to !== null &&
        target.effective_from <= prior.effective_to);
    if (overlaps) {
      throw new WlPolicyError(
        WL_CODES.SCHEDULE_OVERLAP,
        409,
        'This schedule overlaps the schedule in force.',
        { conflicting_version: prior.version },
      );
    }
    if (prior.effective_to === null) {
      closePrior = {
        id: prior.id,
        effective_to: addDays(target.effective_from, -1),
      };
    }
  }
  return {
    publish: { id: target.id },
    close_prior: closePrior,
    notice: { recorded: true, notice_ref: noticeRef },
    side_effects: {
      time_observations: 0,
      timesheets: 0,
      leave_decisions: 0,
      payroll_input_count: 0,
    },
  };
}

export function assertScheduleIsPlanOnly(effects: ScheduleSideEffects): void {
  if (Object.values(effects).some((count) => count !== 0)) {
    throw new WlPolicyError(
      WL_CODES.SCHEDULE_NOT_EVIDENCE,
      422,
      'A schedule is planned work; it is never a clock event, timesheet, leave decision or payroll input.',
    );
  }
}

/** Planned minutes on a school-local day from the published schedule in force. */
export function scheduledMinutesOn(
  date: string,
  history: readonly ScheduleVersionView[],
): number {
  const weekday = isoWeekday(assertIsoDate(date));
  const inForce = history.find(
    (row) =>
      row.status === 'PUBLISHED' &&
      row.effective_from <= date &&
      (row.effective_to === null || date <= row.effective_to),
  );
  if (!inForce) return 0;
  return inForce.shifts
    .filter((shift) => shift.weekday === weekday)
    .reduce(
      (sum, shift) =>
        sum + clockMinutes(shift.ends_at) - clockMinutes(shift.starts_at),
      0,
    );
}

// ─────────────────────── capture channels and evidence (FR-004..009) ───────────────────────

export const CAPTURE_CHANNELS = [
  'MANUAL',
  'QR',
  'CARD',
  'LOCATION',
  'BIOMETRIC',
] as const;
export type CaptureChannel = (typeof CAPTURE_CHANNELS)[number];

/** Owner decision O-43-1(b): only manual entry is built in this release. */
export const BUILT_CHANNELS: readonly CaptureChannel[] = ['MANUAL'];

/** Channels that need an impact assessment and an accessible alternative. */
export const APPROVAL_REQUIRED_CHANNELS: readonly CaptureChannel[] = [
  'LOCATION',
  'BIOMETRIC',
];

export interface CapabilityView {
  channel: CaptureChannel;
  enabled: boolean;
  impact_assessment_id: string | null;
  accessible_alternative_id: string | null;
}

const hasApprovals = (cap: {
  impact_assessment_id: string | null;
  accessible_alternative_id: string | null;
}): boolean =>
  cleanText(cap.impact_assessment_id) !== '' &&
  cleanText(cap.accessible_alternative_id) !== '';

/**
 * Admit a capture operation for a channel. Absence of a grant, a disabled
 * grant, an unbuilt channel and missing approvals all answer the same
 * not-admitted refusal, so the response never says which one applied.
 */
export function admitCaptureChannel(
  channel: CaptureChannel,
  capability: CapabilityView | null,
  built: readonly CaptureChannel[] = BUILT_CHANNELS,
): void {
  if (!capability || !capability.enabled) {
    throw notAdmitted({ channel, reason: 'NO_GRANT' });
  }
  if (!built.includes(channel)) {
    throw notAdmitted({ channel, reason: 'NOT_BUILT' });
  }
  if (
    APPROVAL_REQUIRED_CHANNELS.includes(channel) &&
    !hasApprovals(capability)
  ) {
    throw notAdmitted({ channel, reason: 'APPROVALS_MISSING' });
  }
}

/** Validate a capability change before it is stored (the CHECK repeats this). */
export function assertCapabilityConfig(
  channel: CaptureChannel,
  config: {
    enabled: boolean;
    impact_assessment_id: string | null;
    accessible_alternative_id: string | null;
  },
): typeof config {
  const normalized = {
    enabled: config.enabled === true,
    impact_assessment_id: cleanText(config.impact_assessment_id) || null,
    accessible_alternative_id:
      cleanText(config.accessible_alternative_id) || null,
  };
  if (!normalized.enabled) return normalized;
  if (
    APPROVAL_REQUIRED_CHANNELS.includes(channel) &&
    !hasApprovals(normalized)
  ) {
    throw new WlPolicyError(
      WL_CODES.APPROVAL_REQUIRED,
      422,
      'Turning this capture method on needs a privacy impact assessment and an accessible alternative.',
      { channel },
    );
  }
  if (!BUILT_CHANNELS.includes(channel)) {
    throw new WlPolicyError(
      WL_CODES.NOT_BUILT,
      422,
      'This capture method is not available in this release.',
      { channel },
    );
  }
  return normalized;
}

/** Staff-record fields that must never carry raw biometric material. */
export const STAFF_RECORD_FORBIDDEN_FIELDS = [
  'biometric_template',
  'fingerprint',
  'face_template',
  'face_embedding',
  'iris_scan',
  'voiceprint',
] as const;

const MONITORING_KEYS = new Set([
  'lat',
  'latitude',
  'lng',
  'lon',
  'longitude',
  'location',
  'gps',
  'geo',
  'geolocation',
  'coordinates',
  'coords',
  'position',
  'biometric',
  'biometrics',
  'biometric_template',
  'fingerprint',
  'face',
  'face_template',
  'face_embedding',
  'faceprint',
  'iris',
  'iris_scan',
  'voiceprint',
  'voice_template',
  'template',
  'embedding',
]);

/** Ordinary attendance and staff payloads request and store no monitoring data. */
export function assertNoMonitoringFields(
  payload: Record<string, unknown>,
): void {
  if (
    payload === null ||
    typeof payload !== 'object' ||
    Array.isArray(payload)
  ) {
    throw new WlPolicyError(
      WL_CODES.PAYLOAD_INVALID,
      400,
      'The request body must be an object.',
    );
  }
  for (const key of Object.keys(payload)) {
    const normalized = key.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    if (MONITORING_KEYS.has(normalized)) {
      throw new WlPolicyError(
        WL_CODES.MONITORING_FIELD,
        400,
        'Location and biometric data are not collected by ordinary attendance.',
        { field: key },
      );
    }
  }
}

/** A denied, missing or failed reading is a gap: no absence, no adverse outcome. */
export function interpretUnavailableReading(
  channel: CaptureChannel,
  outcome: 'DENIED' | 'MISSING' | 'FAILED',
): {
  state: 'GAP';
  infers_absence: false;
  adverse_outcome: false;
  misconduct_evidence: false;
} {
  void channel;
  void outcome;
  return {
    state: 'GAP',
    infers_absence: false,
    adverse_outcome: false,
    misconduct_evidence: false,
  };
}

/** The unauthorized-monitoring signal: an enabled channel without approvals. */
export function monitoringSignal(capability: CapabilityView): WlSignal | null {
  return APPROVAL_REQUIRED_CHANNELS.includes(capability.channel) &&
    capability.enabled &&
    !hasApprovals(capability)
    ? WL_SIGNALS.UNRESOLVED_CAPTURE
    : null;
}

export interface ObservationView {
  id: string;
  state: 'ACCEPTED' | 'DISPUTED' | 'GAP';
  source: CaptureChannel;
  corrects_id: string | null;
}

/** Observations not replaced by a correction; the originals stay on record. */
export function currentObservations<
  T extends { id: string; corrects_id: string | null },
>(all: readonly T[]): T[] {
  const corrected = new Set(
    all.map((o) => o.corrects_id).filter((id): id is string => id !== null),
  );
  return all.filter((o) => !corrected.has(o.id));
}

const MAX_UNCERTAINTY_SECONDS = 7 * 24 * 60 * 60;

const asInstant = (value: Date | string): Date => {
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new WlPolicyError(
      WL_CODES.OBSERVATION_INVALID,
      400,
      'The observation time is not a valid instant.',
    );
  }
  return parsed;
};

/** A manual entry records who entered it, its source and its time uncertainty. */
export function planManualObservation(input: {
  entered_by: string;
  subject_user_id: string | null;
  observed_at: Date | string;
  now: Date | string;
  uncertainty_seconds: number;
  corrects: { id: string; superseded_by: string | null } | null;
}): {
  source: 'MANUAL';
  entered_by: string;
  subject_user_id: string | null;
  observed_at: Date;
  uncertainty_seconds: number;
  state: 'ACCEPTED';
  corrects_id: string | null;
} {
  if (cleanText(input.entered_by) === '') {
    throw new WlPolicyError(
      WL_CODES.OBSERVATION_INVALID,
      400,
      'A manual entry records who entered it.',
    );
  }
  const seconds = input.uncertainty_seconds;
  if (
    !Number.isInteger(seconds) ||
    seconds < 0 ||
    seconds > MAX_UNCERTAINTY_SECONDS
  ) {
    throw new WlPolicyError(
      WL_CODES.UNCERTAINTY_INVALID,
      422,
      'State how uncertain the time is, in whole seconds (at most 7 days).',
    );
  }
  const observedAt = asInstant(input.observed_at);
  if (observedAt.getTime() > asInstant(input.now).getTime()) {
    throw new WlPolicyError(
      WL_CODES.OBSERVATION_IN_FUTURE,
      422,
      'An observation cannot be dated after the server time.',
    );
  }
  if (input.corrects && input.corrects.superseded_by !== null) {
    throw new WlPolicyError(
      WL_CODES.OBSERVATION_ALREADY_CORRECTED,
      409,
      'That entry was already corrected; correct its replacement.',
      { superseded_by: input.corrects.superseded_by },
    );
  }
  return {
    source: 'MANUAL',
    entered_by: input.entered_by,
    subject_user_id: input.subject_user_id,
    observed_at: observedAt,
    uncertainty_seconds: seconds,
    state: 'ACCEPTED',
    corrects_id: input.corrects?.id ?? null,
  };
}

export const DAY_EVIDENCE_STATUSES = [
  'UNRESOLVED',
  'OBSERVED',
  'DISPUTED',
  'ON_LEAVE',
  'APPROVED',
  'NOT_SCHEDULED',
] as const;
export type DayEvidenceStatus = (typeof DAY_EVIDENCE_STATUSES)[number];

export interface DayEvidenceInput {
  date: string;
  scheduled: boolean;
  observations: readonly ObservationView[];
  leave: { request_id: string; state: string } | null;
  approved_entry: { minutes: number } | null;
  payroll_input: boolean;
}

export interface DayEvidence {
  date: string;
  status: DayEvidenceStatus;
  label: string;
  /** There is no absent state: the field exists so callers can assert it. */
  absent: false;
  layers: {
    scheduled: boolean;
    observed: boolean;
    leave: boolean;
    approved: boolean;
    payroll: boolean;
  };
  observation_ids: string[];
  disputed_observation_ids: string[];
  leave_request_id: string | null;
  actions: string[];
}

const LABELS: Record<DayEvidenceStatus, string> = {
  UNRESOLVED: 'Time evidence unresolved',
  OBSERVED: 'Clock event recorded',
  DISPUTED: 'Time evidence disputed',
  ON_LEAVE: 'On approved leave',
  APPROVED: 'Approved timesheet',
  NOT_SCHEDULED: 'Not scheduled',
};

const LEAVE_COUNTS = ['approved', 'partially_approved'];

/**
 * Keep scheduled work, observed capture, approved timesheet, leave and payroll
 * input distinct, and never turn a gap into absence.
 */
export function classifyDayEvidence(input: DayEvidenceInput): DayEvidence {
  const current = currentObservations(input.observations);
  const accepted = current.filter((o) => o.state === 'ACCEPTED');
  const disputed = current.filter((o) => o.state === 'DISPUTED');
  const onLeave =
    input.leave !== null && LEAVE_COUNTS.includes(input.leave.state);

  let status: DayEvidenceStatus;
  if (input.approved_entry) status = 'APPROVED';
  else if (onLeave) status = 'ON_LEAVE';
  else if (accepted.length > 0) status = 'OBSERVED';
  else if (disputed.length > 0) status = 'DISPUTED';
  else if (input.scheduled) status = 'UNRESOLVED';
  else status = 'NOT_SCHEDULED';

  const actions =
    status === 'UNRESOLVED'
      ? ['ADD_MANUAL_ENTRY']
      : status === 'DISPUTED'
        ? ['REVIEW_DISPUTE']
        : [];
  return {
    date: input.date,
    status,
    label: LABELS[status],
    absent: false,
    layers: {
      scheduled: input.scheduled,
      observed: accepted.length > 0,
      leave: onLeave,
      approved: input.approved_entry !== null,
      payroll: input.payroll_input,
    },
    observation_ids: accepted.map((o) => o.id),
    disputed_observation_ids: disputed.map((o) => o.id),
    leave_request_id: onLeave && input.leave ? input.leave.request_id : null,
    actions,
  };
}

// The rules a future QR / card channel must follow. Neither channel is built
// (decision O-43-1(b)); admission above refuses them, so these functions have no
// production caller yet and exist so the replay, binding and reassignment rules
// are fixed and tested before anyone builds the capture path.

export interface CaptureEvaluation {
  trusted: boolean;
  state: 'ACCEPTED' | 'DISPUTED';
  reason: string;
  creates_trusted_event: boolean;
  /** A failure is an observation gap, never misconduct proof. */
  observation_gap: boolean;
  misconduct_evidence: false;
  audit: { event: string; reason: string; staff_id: string };
}

function evaluation(reason: string, staffId: string): CaptureEvaluation {
  const ok = reason === 'OK';
  return {
    trusted: ok,
    state: ok ? 'ACCEPTED' : 'DISPUTED',
    reason,
    creates_trusted_event: ok,
    observation_gap: !ok,
    misconduct_evidence: false,
    audit: {
      event: ok ? 'time.observation.recorded' : 'time.observation.disputed',
      reason,
      staff_id: staffId,
    },
  };
}

export function evaluateQrScan(input: {
  scan: { token_hash: string; device_id: string; claimed_staff_id: string };
  binding: { staff_id: string; device_id: string } | null;
  seen_token_hashes: readonly string[];
}): CaptureEvaluation {
  const { scan, binding } = input;
  let reason = 'OK';
  if (input.seen_token_hashes.includes(scan.token_hash)) reason = 'REPLAYED';
  else if (!binding) reason = 'NO_BINDING';
  else if (binding.staff_id !== scan.claimed_staff_id) reason = 'WRONG_PERSON';
  else if (binding.device_id !== scan.device_id) reason = 'WRONG_DEVICE';
  return evaluation(reason, scan.claimed_staff_id);
}

export function evaluateCardRead(input: {
  read: { card_ref: string; claimed_staff_id: string; read_hash: string };
  bindings: readonly {
    card_ref: string;
    staff_id: string;
    state: 'ACTIVE' | 'REVOKED';
  }[];
  seen_read_hashes: readonly string[];
}): CaptureEvaluation & {
  identity_reviewable: boolean;
  is_approved_timesheet: false;
  is_payroll_amount: false;
} {
  const { read } = input;
  const forCard = input.bindings.filter((b) => b.card_ref === read.card_ref);
  const active = forCard.filter((b) => b.state === 'ACTIVE');
  let reason = 'OK';
  if (forCard.length === 0) reason = 'UNKNOWN_CARD';
  else if (active.length > 1) reason = 'DUPLICATE_CARD';
  else if (active.length === 0) reason = 'REVOKED_CARD';
  else if (active[0].staff_id !== read.claimed_staff_id) reason = 'REASSIGNED';
  else if (input.seen_read_hashes.includes(read.read_hash)) reason = 'REPLAYED';
  return {
    ...evaluation(reason, read.claimed_staff_id),
    identity_reviewable: reason !== 'OK',
    is_approved_timesheet: false,
    is_payroll_amount: false,
  };
}

// ───────────────────────────── timesheets (FR-010) ─────────────────────────────

export interface TimesheetFlags {
  disputed_entries: boolean;
  leave_overlap: boolean;
  unresolved_days: number;
}

export interface TimesheetEntry {
  date: string;
  status: DayEvidenceStatus;
  observation_ids: string[];
  leave_request_id: string | null;
  scheduled_minutes: number;
  proposed_minutes: number;
  approved_minutes: number | null;
}

/**
 * Compute a draft from the day evidence. Events and schedule totals only ever
 * produce proposals on an unapproved draft: the draft has no approver and no
 * approval time, and gaps, disputes and leave get no proposed minutes.
 */
export function buildTimesheetDraft(
  days: readonly DayEvidence[],
  scheduledMinutesByDate: Record<string, number> = {},
): {
  state: 'DRAFT';
  approved_by: null;
  approved_at: null;
  entries: TimesheetEntry[];
  flags: TimesheetFlags;
} {
  const entries = days.map((day): TimesheetEntry => {
    const scheduled = scheduledMinutesByDate[day.date] ?? 0;
    return {
      date: day.date,
      status: day.status,
      observation_ids: day.observation_ids,
      leave_request_id: day.leave_request_id,
      scheduled_minutes: scheduled,
      proposed_minutes: day.status === 'OBSERVED' ? scheduled : 0,
      approved_minutes: null,
    };
  });
  return {
    state: 'DRAFT',
    approved_by: null,
    approved_at: null,
    entries,
    flags: {
      disputed_entries: days.some((d) => d.status === 'DISPUTED'),
      leave_overlap: days.some((d) => d.layers.leave),
      unresolved_days: days.filter((d) => d.status === 'UNRESOLVED').length,
    },
  };
}

export function approvedMinutesTotal(
  entries: readonly { approved_minutes: number | null }[],
): number {
  return entries.reduce((sum, e) => sum + (e.approved_minutes ?? 0), 0);
}

export interface TimesheetReview {
  disputed_entries?: boolean;
  leave_overlap?: boolean;
  unresolved_days?: boolean;
}

/** A human decision on the current version: approve or correct, never derive. */
export function planTimesheetDecision(
  current: {
    version: number;
    state: 'DRAFT' | 'CORRECTED' | 'APPROVED';
    flags: TimesheetFlags;
    subject_user_id: string;
  },
  request: {
    kind: 'APPROVE' | 'CORRECT';
    expected_version: number;
    actor_user_id: string;
    review: TimesheetReview;
  },
): {
  next_version: number;
  next_state: 'APPROVED' | 'CORRECTED';
  prior_version: number;
  approved_by: string | null;
  preserves_original_entries: true;
  reviewed: TimesheetReview;
} {
  if (request.actor_user_id === current.subject_user_id) {
    throw new WlPolicyError(
      WL_CODES.TIMESHEET_SELF_APPROVAL,
      403,
      'You cannot approve or correct your own timesheet.',
    );
  }
  if (request.expected_version !== current.version) {
    throw new WlPolicyError(
      WL_CODES.TIMESHEET_STALE,
      409,
      'The timesheet changed after you opened it; review the new version.',
      {
        expected_version: request.expected_version,
        current_version: current.version,
      },
    );
  }
  if (request.kind === 'APPROVE') {
    if (current.state === 'APPROVED') {
      throw new WlPolicyError(
        WL_CODES.TIMESHEET_ALREADY_APPROVED,
        409,
        'This timesheet version is already approved.',
      );
    }
    const missing: string[] = [];
    if (current.flags.disputed_entries && !request.review.disputed_entries) {
      missing.push('disputed_entries');
    }
    if (current.flags.leave_overlap && !request.review.leave_overlap) {
      missing.push('leave_overlap');
    }
    if (current.flags.unresolved_days > 0 && !request.review.unresolved_days) {
      missing.push('unresolved_days');
    }
    if (missing.length > 0) {
      throw new WlPolicyError(
        WL_CODES.TIMESHEET_REVIEW_REQUIRED,
        422,
        'Disputed entries, leave overlap and unresolved days need an explicit review.',
        { missing },
      );
    }
  }
  const approving = request.kind === 'APPROVE';
  return {
    next_version: current.version + 1,
    next_state: approving ? 'APPROVED' : 'CORRECTED',
    prior_version: current.version,
    approved_by: approving ? request.actor_user_id : null,
    preserves_original_entries: true,
    reviewed: request.review,
  };
}

// ───────────────────────────── leave (FR-011/012) ─────────────────────────────

/** Days are exact decimals with two places, held as integer hundredths. */
const SIGNED_DAYS = /^-?\d{1,4}(\.\d{1,2})?$/;
const UNSIGNED_DAYS = /^\d{1,4}(\.\d{1,2})?$/;

function toHundredths(text: string): number {
  const negative = text.startsWith('-');
  const [whole, fraction = ''] = text.replace('-', '').split('.');
  const value = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return negative ? -value : value;
}

export function parseDays(value: string | number): number {
  const text = typeof value === 'number' ? String(value) : value;
  if (!UNSIGNED_DAYS.test(text)) {
    throw new WlPolicyError(
      WL_CODES.LEAVE_DAYS_INVALID,
      422,
      'Leave days are exact decimals with at most two places.',
    );
  }
  return toHundredths(text);
}

function parseSignedDays(value: string): number {
  if (!SIGNED_DAYS.test(value)) {
    throw new WlPolicyError(
      WL_CODES.LEAVE_DAYS_INVALID,
      422,
      'Leave days are exact decimals with at most two places.',
    );
  }
  return toHundredths(value);
}

export function formatDays(hundredths: number): string {
  const sign = hundredths < 0 ? '-' : '';
  const abs = Math.abs(hundredths);
  return `${sign}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

export type LedgerEntryType =
  'OPENING_LEGACY' | 'ACCRUAL' | 'ADJUSTMENT' | 'DEBIT' | 'REFUND' | 'EXPIRY';

/** The balance is a SUM of the append-only ledger, never a stored remainder. */
export function computeLedgerBalance(
  entries: readonly { entry_type: string; days: string }[],
): { hundredths: number; days: string } {
  const hundredths = entries.reduce(
    (sum, e) => sum + parseSignedDays(e.days),
    0,
  );
  return { hundredths, days: formatDays(hundredths) };
}

/** Balance from a database SUM (exact decimal text, null when no entries). */
export function balanceFromSum(sum: string | null): {
  hundredths: number;
  days: string;
} {
  const hundredths = sum === null ? 0 : parseSignedDays(sum);
  return { hundredths, days: formatDays(hundredths) };
}

/** A leave policy version supplied by the employer: CAS, no overlap, close the prior. */
export function planPolicyVersion(
  history: readonly {
    id: string;
    version: number;
    effective_from: string;
    effective_to: string | null;
  }[],
  request: { expected_version: number; effective_from: string },
): {
  version: number;
  effective_from: string;
  close_prior: { id: string; effective_to: string } | null;
} {
  const from = assertIsoDate(request.effective_from);
  const latest = latestOf(history);
  const current = latest?.version ?? 0;
  if (request.expected_version !== current) {
    throw new WlPolicyError(
      WL_CODES.POLICY_STALE_BASE,
      409,
      'The leave policy changed after you opened it.',
      { expected_version: request.expected_version, current_version: current },
    );
  }
  if (!latest) return { version: 1, effective_from: from, close_prior: null };
  const overlaps =
    from <= latest.effective_from ||
    (latest.effective_to !== null && from <= latest.effective_to);
  if (overlaps) {
    throw new WlPolicyError(
      WL_CODES.POLICY_OVERLAP,
      409,
      'A new leave policy must start after the one in force.',
      { conflicting_version: latest.version },
    );
  }
  return {
    version: current + 1,
    effective_from: from,
    close_prior:
      latest.effective_to === null
        ? { id: latest.id, effective_to: addDays(from, -1) }
        : null,
  };
}

/** What a manual ledger posting may be: accruals follow the policy, the rest are manual acts. */
export function planLedgerPost(input: {
  entry_type: 'ACCRUAL' | 'ADJUSTMENT' | 'EXPIRY';
  days: string;
  policy_has_type: boolean;
}): {
  entry_type: 'ACCRUAL' | 'ADJUSTMENT' | 'EXPIRY';
  days: string;
  provenance: 'POLICY' | 'MANUAL';
} {
  const signed = parseSignedDays(input.days);
  if (
    signed === 0 ||
    (input.entry_type === 'ACCRUAL' && signed < 0) ||
    (input.entry_type === 'EXPIRY' && signed > 0)
  ) {
    throw new WlPolicyError(
      WL_CODES.LEAVE_DAYS_INVALID,
      422,
      'An accrual adds days, an expiry removes them, and no entry is zero.',
    );
  }
  if (input.entry_type === 'ACCRUAL' && !input.policy_has_type) {
    throw new WlPolicyError(
      WL_CODES.LEAVE_TYPE_UNKNOWN,
      422,
      'Accruals follow a leave policy version that defines the leave type.',
    );
  }
  return {
    entry_type: input.entry_type,
    days: formatDays(signed),
    provenance: input.entry_type === 'ACCRUAL' ? 'POLICY' : 'MANUAL',
  };
}

export interface LeaveDecisionInput {
  decision: 'APPROVED' | 'PARTIAL' | 'REJECTED';
  requested_days: string;
  approved_days?: string;
  balance_days: string;
  half_days_allowed: boolean;
  reason?: string;
  requester_user_id: string;
  decider_user_id: string;
  cutoff_passed: boolean;
}

export interface LeaveDecisionPlan {
  request_state: 'approved' | 'partially_approved' | 'rejected';
  approved_days: string;
  /** The denied or still-pending remainder of a partial decision. */
  remainder_days: string;
  ledger_entry: { entry_type: 'DEBIT'; days: string } | null;
  effective_at_cutoff: boolean;
}

const DECISIONS = ['APPROVED', 'PARTIAL', 'REJECTED'];

function assertDayGranularity(
  hundredths: number,
  halfDaysAllowed: boolean,
): void {
  if (!halfDaysAllowed && hundredths % 100 !== 0) {
    throw new WlPolicyError(
      WL_CODES.LEAVE_DAYS_INVALID,
      422,
      'The effective policy does not allow part days.',
    );
  }
}

/**
 * Decide one request against the exact balance. The caller commits the
 * decision, the version bump and the ledger entry in one transaction, so a race
 * on the last day leaves one approval and a loser who sees the new balance.
 */
export function planLeaveDecision(
  input: LeaveDecisionInput,
): LeaveDecisionPlan {
  if (!DECISIONS.includes(input.decision)) {
    throw new WlPolicyError(
      WL_CODES.LEAVE_DECISION_INVALID,
      400,
      'The decision must be APPROVED, PARTIAL or REJECTED.',
    );
  }
  if (input.decider_user_id === input.requester_user_id) {
    throw new WlPolicyError(
      WL_CODES.LEAVE_SELF_DECISION,
      403,
      'You cannot decide your own leave request.',
    );
  }
  const requested = parseDays(input.requested_days);
  if (requested <= 0) {
    throw new WlPolicyError(
      WL_CODES.LEAVE_DAYS_INVALID,
      422,
      'A leave request covers at least some leave.',
    );
  }
  assertDayGranularity(requested, input.half_days_allowed);
  const reason = cleanText(input.reason);

  if (input.decision === 'REJECTED') {
    if (reason === '') {
      throw new WlPolicyError(
        WL_CODES.LEAVE_REASON_REQUIRED,
        422,
        'A rejection or partial approval states its reason.',
      );
    }
    return {
      request_state: 'rejected',
      approved_days: formatDays(0),
      remainder_days: formatDays(requested),
      ledger_entry: null,
      effective_at_cutoff: input.cutoff_passed,
    };
  }

  let approved = requested;
  if (input.decision === 'PARTIAL') {
    if (reason === '') {
      throw new WlPolicyError(
        WL_CODES.LEAVE_REASON_REQUIRED,
        422,
        'A rejection or partial approval states its reason.',
      );
    }
    approved =
      input.approved_days === undefined ? 0 : parseDays(input.approved_days);
    if (approved <= 0 || approved >= requested) {
      throw new WlPolicyError(
        WL_CODES.LEAVE_PARTIAL_INVALID,
        422,
        'A partial approval grants some, but not all, of the requested days.',
        { requested_days: formatDays(requested) },
      );
    }
    assertDayGranularity(approved, input.half_days_allowed);
  }

  const available = parseSignedDays(input.balance_days);
  if (available < approved) {
    throw new WlPolicyError(
      WL_CODES.LEAVE_BALANCE_INSUFFICIENT,
      409,
      'There is not enough leave left for this request.',
      {
        balance_days: formatDays(available),
        requested_days: formatDays(approved),
      },
      WL_SIGNALS.LEAVE_MISMATCH,
    );
  }
  return {
    request_state:
      input.decision === 'APPROVED' ? 'approved' : 'partially_approved',
    approved_days: formatDays(approved),
    remainder_days: formatDays(requested - approved),
    ledger_entry: { entry_type: 'DEBIT', days: formatDays(-approved) },
    effective_at_cutoff: input.cutoff_passed,
  };
}

/** Cancel a request: refund what was debited, once. */
export function planLeaveCancel(current: {
  state: string;
  decided_days: string | null;
}): {
  request_state: 'cancelled';
  refund: { entry_type: 'REFUND'; days: string } | null;
} {
  if (current.state === 'cancelled' || current.state === 'rejected') {
    throw new WlPolicyError(
      WL_CODES.LEAVE_TERMINAL,
      409,
      'This request is already closed.',
    );
  }
  if (current.state === 'approved' || current.state === 'partially_approved') {
    // An approved request always carries its decided days: a missing value is
    // an inconsistent record, refused outright rather than read as zero.
    if (current.decided_days === null) {
      throw new WlPolicyError(
        WL_CODES.LEAVE_DAYS_INVALID,
        422,
        'An approved request has no decided days.',
      );
    }
    const decided = parseDays(current.decided_days);
    return {
      request_state: 'cancelled',
      refund: { entry_type: 'REFUND', days: formatDays(decided) },
    };
  }
  return { request_state: 'cancelled', refund: null };
}

export type LeaveViewer = 'SELF' | 'DECIDER' | 'MANAGER' | 'PAYROLL';

export type LeaveRow = Record<string, unknown> & { status: string };

/** Fields an ordinary manager may see: category and dates, never the reason. */
export const LEAVE_MANAGER_FIELDS = [
  'id',
  'staff_id',
  'staff',
  'created_at',
  'leave_type',
  'reason_category',
  'start_date',
  'end_date',
  'status',
  'requested_days',
  'decided_days',
  'version',
] as const;

/** Fields payroll may see: category, dates and the approved portion only. */
export const LEAVE_PAYROLL_FIELDS = [
  'id',
  'staff_id',
  'staff',
  'leave_type',
  'start_date',
  'end_date',
  'status',
] as const;

/** Project a request for who is reading it (field-level minimum necessary). */
export function projectLeaveRequest(
  row: LeaveRow,
  viewer: LeaveViewer,
): Record<string, unknown> {
  if (viewer === 'SELF' || viewer === 'DECIDER') return { ...row };
  const allowed: readonly string[] =
    viewer === 'MANAGER' ? LEAVE_MANAGER_FIELDS : LEAVE_PAYROLL_FIELDS;
  const view: Record<string, unknown> = {};
  for (const field of allowed) {
    if (field in row) view[field] = row[field];
  }
  if (viewer === 'PAYROLL' && LEAVE_COUNTS.includes(row.status)) {
    view.decided_days = row.decided_days;
  }
  return view;
}

/** Decisions whose ledger debit is missing or differs: the cutoff mismatch. */
export function findLedgerMismatches(
  decisions: readonly {
    leave_request_version_id: string;
    approved_days: string;
  }[],
  entries: readonly {
    leave_request_version_id: string | null;
    entry_type: string;
    days: string;
  }[],
): string[] {
  return decisions
    .filter((decision) => {
      const approved = parseDays(decision.approved_days);
      if (approved === 0) return false;
      const debited = entries
        .filter(
          (e) =>
            e.leave_request_version_id === decision.leave_request_version_id &&
            e.entry_type === 'DEBIT',
        )
        .reduce((sum, e) => sum + parseSignedDays(e.days), 0);
      return debited !== -approved;
    })
    .map((decision) => decision.leave_request_version_id);
}

export function leaveDivergenceSignal(
  mismatches: readonly string[],
): WlSignal | null {
  return mismatches.length > 0 ? WL_SIGNALS.LEAVE_MISMATCH : null;
}

/** A paper emergency record becomes a leave request exactly once. */
export function planEmergencyReconcile(record: {
  reconciled_request_id: string | null;
}): { create_request: boolean; request_id: string | null } {
  return record.reconciled_request_id === null
    ? { create_request: true, request_id: null }
    : { create_request: false, request_id: record.reconciled_request_id };
}

// ─────────────────────────── performance (FR-013/014) ───────────────────────────

export const ASSESSMENT_PURPOSES = ['PERFORMANCE_REVIEW', 'DEVELOPMENT'];

/** Never permitted as an assessment input, whatever a criterion lists. */
export const FORBIDDEN_ASSESSMENT_SOURCES = [
  'HEALTH',
  'PROTECTED_TRAIT',
  'OPAQUE_ANALYTIC',
];

export interface AssessmentEffects {
  pay: unknown;
  promotion: unknown;
  discipline: unknown;
  termination: unknown;
}

export interface AssessmentPlanInput {
  subject: { staff_id: string; user_id: string; organization_id: string };
  assessor: { user_id: string; organization_ids: readonly string[] };
  purpose: string;
  criteria: {
    id: string;
    version: number;
    current_version: number;
    permitted_sources: readonly string[];
    /** The criterion codes the requested criteria version publishes. */
    codes: readonly string[];
  };
  sources: readonly {
    kind: string;
    id: string;
    version: number;
    current_version: number;
    /**
     * True when the server found this exact record in the employee's scope and
     * read its current version; false for a kind that has no versioned store,
     * whose id and version are only what the caller asserted.
     */
    verified: boolean;
  }[];
  ratings: Record<string, number | string>;
  reasons: string;
  expected_version: number;
  current_version: number;
  corrects_version: number | null;
  declared_conflict: boolean;
}

export interface AssessmentPlan {
  version: number;
  criteria_id: string;
  criteria_version: number;
  source_versions: {
    kind: string;
    id: string;
    version: number;
    verified: boolean;
  }[];
  ratings: Record<string, number | string>;
  reasons: string;
  corrects_version: number | null;
  conflict_check: { passed: true; checks: string[] };
  effects: { pay: null; promotion: null; discipline: null; termination: null };
}

/** An assessment can never commit an employment effect on its own. */
export function assertNoEmploymentEffect(effects: AssessmentEffects): void {
  if (Object.values(effects).some((effect) => effect !== null)) {
    throw new WlPolicyError(
      WL_CODES.EFFECT_NOT_ADMITTED,
      422,
      'Pay, promotion, discipline and termination need their own admitted human decisions.',
      {},
      WL_SIGNALS.OPAQUE_ADVERSE,
    );
  }
}

/** A rating is a short scale value or label; the whole set is bounded. */
export const MAX_RATINGS = 50;
export const MAX_RATING_NUMBER = 1000;
export const MAX_RATING_TEXT = 100;

/**
 * Ratings must rate the published criteria of THIS assessment: a non-empty,
 * bounded object whose keys are criterion codes of the requested criteria
 * version and whose values are a finite number or a short plain label. An
 * unknown criterion, a nested value or an unbounded payload is refused, so the
 * record can only ever say what the criteria published.
 */
export function assertRatings(
  ratings: unknown,
  criterionCodes: readonly string[],
): Record<string, number | string> {
  const invalid = (
    reason: string,
    details: Record<string, unknown> = {},
  ): WlPolicyError =>
    new WlPolicyError(
      WL_CODES.RATINGS_INVALID,
      422,
      'Ratings must rate the published criteria of this assessment.',
      { reason, ...details },
    );
  if (
    ratings === null ||
    typeof ratings !== 'object' ||
    Array.isArray(ratings)
  ) {
    throw invalid('NOT_AN_OBJECT');
  }
  const entries = Object.entries(ratings as Record<string, unknown>);
  if (entries.length === 0) throw invalid('EMPTY');
  if (entries.length > MAX_RATINGS) throw invalid('TOO_MANY');
  for (const [code, value] of entries) {
    if (!criterionCodes.includes(code)) {
      throw invalid('UNKNOWN_CRITERION', { criterion: code.slice(0, 50) });
    }
    const number =
      typeof value === 'number' &&
      Number.isFinite(value) &&
      Math.abs(value) <= MAX_RATING_NUMBER;
    const label =
      typeof value === 'string' &&
      value.trim().length > 0 &&
      value.length <= MAX_RATING_TEXT &&
      !/\p{Cc}/u.test(value);
    if (!number && !label) throw invalid('INVALID_VALUE', { criterion: code });
  }
  return ratings as Record<string, number | string>;
}

export function planAssessment(input: AssessmentPlanInput): AssessmentPlan {
  const { subject, assessor, criteria } = input;
  if (!assessor.organization_ids.includes(subject.organization_id)) {
    throw new WlPolicyError(
      WL_CODES.SCOPE_NOT_FOUND,
      404,
      'That employee was not found.',
    );
  }
  if (!ASSESSMENT_PURPOSES.includes(input.purpose)) {
    throw new WlPolicyError(
      WL_CODES.PURPOSE_NOT_PERMITTED,
      422,
      'An assessment is for performance review or development only.',
    );
  }
  if (assessor.user_id === subject.user_id || input.declared_conflict) {
    throw new WlPolicyError(
      WL_CODES.ASSESSMENT_CONFLICT,
      409,
      'A conflicted assessor cannot record this assessment; assign another assessor.',
    );
  }
  if (criteria.version !== criteria.current_version) {
    throw new WlPolicyError(
      WL_CODES.CRITERIA_STALE,
      409,
      'The criteria were republished; review the current version.',
      {
        requested_version: criteria.version,
        current_version: criteria.current_version,
      },
    );
  }
  for (const source of input.sources) {
    if (FORBIDDEN_ASSESSMENT_SOURCES.includes(source.kind)) {
      throw new WlPolicyError(
        WL_CODES.SOURCE_FORBIDDEN,
        422,
        'That kind of data is never an assessment input.',
        { kind: source.kind },
      );
    }
    if (!criteria.permitted_sources.includes(source.kind)) {
      throw new WlPolicyError(
        WL_CODES.SOURCE_NOT_PERMITTED,
        422,
        'The published criteria do not declare that evidence.',
        { kind: source.kind },
      );
    }
    if (source.version !== source.current_version) {
      throw new WlPolicyError(
        WL_CODES.EVIDENCE_STALE,
        409,
        'The evidence changed; review the current version.',
        {
          kind: source.kind,
          requested_version: source.version,
          current_version: source.current_version,
        },
      );
    }
  }
  if (cleanText(input.reasons) === '') {
    throw new WlPolicyError(
      WL_CODES.REASONS_REQUIRED,
      422,
      'An assessment records its reasons.',
    );
  }
  const ratings = assertRatings(input.ratings, criteria.codes);
  const staleCorrection =
    input.corrects_version !== null &&
    (input.corrects_version < 1 ||
      input.corrects_version > input.current_version);
  if (input.expected_version !== input.current_version || staleCorrection) {
    throw new WlPolicyError(
      WL_CODES.ASSESSMENT_STALE,
      409,
      'The assessment changed after you opened it; review the latest version.',
      {
        expected_version: input.expected_version,
        current_version: input.current_version,
      },
    );
  }
  return {
    version: input.current_version + 1,
    criteria_id: criteria.id,
    criteria_version: criteria.version,
    source_versions: input.sources.map(({ kind, id, version, verified }) => ({
      kind,
      id,
      version,
      verified,
    })),
    ratings,
    reasons: input.reasons,
    corrects_version: input.corrects_version,
    conflict_check: {
      passed: true,
      checks: [
        'scope',
        'purpose',
        'assessor_is_not_subject',
        'declared_conflict',
      ],
    },
    effects: {
      pay: null,
      promotion: null,
      discipline: null,
      termination: null,
    },
  };
}

/** What a stored assessment shows to the employee (and, read-only, the assessor). */
export function employeeAssessmentView(
  stored: AssessmentPlan & {
    subject_user_id: string;
    assessor_user_id: string;
  },
  viewerUserId: string,
): {
  evidence: {
    kind: string;
    id: string;
    version: number;
    verified: boolean;
  }[];
  criteria_version: number;
  reasons: string;
  ratings: Record<string, number | string>;
  can_respond: boolean;
  can_appeal: boolean;
} {
  const subject = viewerUserId === stored.subject_user_id;
  if (!subject && viewerUserId !== stored.assessor_user_id) {
    throw new WlPolicyError(
      WL_CODES.SCOPE_NOT_FOUND,
      404,
      'That assessment was not found.',
    );
  }
  return {
    evidence: stored.source_versions,
    criteria_version: stored.criteria_version,
    reasons: stored.reasons,
    ratings: stored.ratings,
    can_respond: subject,
    can_appeal: subject,
  };
}

// ───────────────────────────── payroll input (FR-015) ─────────────────────────────

export interface PayrollSource {
  kind: 'TIMESHEET' | 'LEAVE';
  id: string;
  state: string;
  staff_id: string;
  superseded: boolean;
  quantity: string;
  unit: 'MINUTES' | 'DAYS';
}

export interface PayrollInputView {
  id: string;
  cohort_id: string;
  staff_id: string;
  source_kind: 'TIMESHEET' | 'LEAVE';
  adjusts_id: string | null;
}

const APPROVED_STATES: Record<PayrollSource['kind'], readonly string[]> = {
  TIMESHEET: ['APPROVED'],
  LEAVE: ['APPROVED', 'PARTIAL'],
};

/** The unit each source kind is measured in (the table CHECK repeats this). */
const SOURCE_UNIT: Record<PayrollSource['kind'], PayrollSource['unit']> = {
  TIMESHEET: 'MINUTES',
  LEAVE: 'DAYS',
};

/** A period is at most 62 days (daysBetween), so a timesheet is at most this many minutes. */
export const MAX_PAYROLL_MINUTES = 62 * 24 * 60;

const WHOLE_MINUTES = /^[1-9]\d{0,4}$/;

/**
 * The approved quantity in hundredths, validated for the unit it is measured
 * in: minutes are a positive whole number up to a full 62-day period, days are
 * the exact two-place decimal of the leave ledger. The leave-days pattern must
 * not be reused for minutes: a normal month is above 10,000 minutes.
 */
function payrollQuantity(source: PayrollSource): number {
  const invalid = (): never => {
    throw new WlPolicyError(
      WL_CODES.PAYROLL_QUANTITY_INVALID,
      422,
      'The approved quantity is not one payroll can admit.',
      { unit: source.unit },
    );
  };
  if (source.unit !== SOURCE_UNIT[source.kind]) return invalid();
  if (source.unit === 'MINUTES') {
    if (!WHOLE_MINUTES.test(source.quantity)) return invalid();
    const minutes = Number(source.quantity);
    return minutes > MAX_PAYROLL_MINUTES ? invalid() : minutes * 100;
  }
  if (!UNSIGNED_DAYS.test(source.quantity)) return invalid();
  const days = toHundredths(source.quantity);
  return days <= 0 ? invalid() : days;
}

/** Admit an approved, current source version into a cohort, or an adjustment. */
export function planPayrollTimeInput(input: {
  cohort_id: string;
  staff_id: string;
  source: PayrollSource;
  existing: readonly PayrollInputView[];
  adjusts_id: string | null;
}): {
  source_kind: PayrollSource['kind'];
  source_id: string;
  unit: PayrollSource['unit'];
  quantity: string;
  adjusts_id: string | null;
  is_adjustment: boolean;
} {
  const { source } = input;
  const unapproved = (): never => {
    throw new WlPolicyError(
      WL_CODES.PAYROLL_UNAPPROVED,
      422,
      'Only an approved, versioned timesheet or leave decision can enter payroll.',
    );
  };
  if (!(source.kind in APPROVED_STATES)) unapproved();
  if (!APPROVED_STATES[source.kind].includes(source.state)) unapproved();
  if (source.staff_id !== input.staff_id) {
    throw new WlPolicyError(
      WL_CODES.PAYROLL_SCOPE,
      404,
      'That source was not found for this employee.',
    );
  }
  if (source.superseded) {
    throw new WlPolicyError(
      WL_CODES.PAYROLL_CONFLICTING,
      422,
      'That source version was superseded; use its current version.',
    );
  }
  const quantity = payrollQuantity(source);

  const sameSlot = (row: PayrollInputView): boolean =>
    row.cohort_id === input.cohort_id &&
    row.staff_id === input.staff_id &&
    row.source_kind === source.kind;

  if (input.adjusts_id === null) {
    if (
      input.existing.some((row) => sameSlot(row) && row.adjusts_id === null)
    ) {
      throw new WlPolicyError(
        WL_CODES.PAYROLL_DUPLICATE,
        409,
        'This employee already has an input of this kind in the cohort; record an adjustment.',
      );
    }
  } else if (
    !input.existing.some((row) => row.id === input.adjusts_id && sameSlot(row))
  ) {
    throw new WlPolicyError(
      WL_CODES.PAYROLL_ADJUSTS_UNKNOWN,
      404,
      'The input to adjust was not found in this cohort.',
    );
  }
  return {
    source_kind: source.kind,
    source_id: source.id,
    unit: source.unit,
    quantity: formatDays(quantity),
    adjusts_id: input.adjusts_id,
    is_adjustment: input.adjusts_id !== null,
  };
}
