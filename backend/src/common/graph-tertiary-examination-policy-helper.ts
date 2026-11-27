/**
 * BPB-TERTIARY-EXAMINATION D2 - pure policy verdicts (non-activating).
 *
 * The 21 policy functions named by features/feature-87-tertiary-examination.md
 * (API Requirements, "Policy functions (D2 helper, pure)"). Each one returns a
 * verdict instead of throwing, and delegates to the rule that the university
 * exam services already enforce (backend/src/university/university-exam-*.ts)
 * so there is exactly one rule per concern. Where the spec names a rule that no
 * service carries yet, the verdict denies by default: a missing policy,
 * approval or evidence item is always a refusal, never an implied permit.
 *
 * Deliberately has NO I/O: no Prisma, no Nest module, no clock (callers pass
 * instants), no network. It enables no route and grants no authority; role
 * labels, rank and wildcards never create authority here.
 */
import { assertRegistrationTransition } from '../university/university-exam-decision.helper';
import {
  assertRegistrationWindowOpen,
  type ExamPeriodWindowRow,
} from '../university/university-exam-period-window.helper';
import {
  ATTEMPT_KINDS,
  assertAttemptAllowed,
  type AttemptKind,
} from '../university/university-exam-attempt.helper';
import { EXAM_MODES } from '../university/university-exam-mode.helper';
import {
  REQUIRED_VENUE_EVIDENCE,
  localWallTimeToInstant,
} from '../university/university-exam-venue-safety.helper';
import { EXAM_CALENDAR_ID } from '../university/university-exam-clock.helper';
import {
  assertInvigilatorTransition,
  assertReplaceable,
  type InvigilatorState,
} from '../university/university-exam-invigilator-lifecycle.helper';
import {
  planSeatItems,
  type SeatPlanInputs,
} from '../university/university-exam-seat-plan.helper';
import { CUSTODY_REF_FIELDS } from '../university/university-exam-mode-custody.helper';
import {
  assertPolicyConfigured,
  assertPublishable as assertResultPublishable,
  type GradingPolicyRule,
} from '../university/university-exam-results.helper';
import {
  incidentStatusFor,
  type IncidentKind,
} from '../university/university-exam-integrity.helper';
import {
  projectOperational,
  type AccommodationProjectionRow,
} from '../university/university-exam-accommodation.helper';
import {
  ELIGIBILITY_RULE_REFS,
  RESTRICTION_SCOPE,
} from '../university/university-exam-eligibility.helper';
import { suppressCell } from '../university/university-exam-report.helper';
import {
  CACHEABLE_VIEW_KEYS,
  VIEW_PURGE_EVENTS,
} from '../university/university-exam-view-cache.helper';

// ------------------------------------------------------------------ verdicts

export interface PolicyVerdict {
  allowed: boolean;
  reason: string;
}

const allow = (reason = 'ALLOWED'): PolicyVerdict => ({
  allowed: true,
  reason,
});
const deny = (reason: string): PolicyVerdict => ({ allowed: false, reason });

/** Runs a throwing service rule and turns its refusal into a verdict. */
function verdictOf(rule: () => void, okReason = 'ALLOWED'): PolicyVerdict {
  try {
    rule();
    return allow(okReason);
  } catch (error) {
    return deny((error as Error).message || 'DENIED');
  }
}

const present = (value: string | null | undefined): boolean =>
  typeof value === 'string' && value.trim().length > 0;

// --------------------------------------------------- FR-001 examination modes

export interface ModeApproval {
  exam_mode: string;
  status: string;
  activation_version: number;
}

/**
 * FR-001: a mode runs only while ITS OWN latest activation is approved. The
 * written approval is never read for another mode, and an unknown mode denies.
 */
export function examModeEnabled(
  mode: string,
  approvals: readonly ModeApproval[],
): PolicyVerdict {
  if (!(EXAM_MODES as readonly string[]).includes(mode)) {
    return deny('UNKNOWN_EXAM_MODE');
  }
  const own = approvals
    .filter((a) => a.exam_mode === mode)
    .sort((a, b) => b.activation_version - a.activation_version);
  if (own.length === 0) return deny('MODE_NOT_APPROVED');
  return own[0].status === 'approved'
    ? allow('MODE_APPROVED')
    : deny('MODE_WITHDRAWN');
}

// ------------------------------------------ FR-002 schema and contract review

export interface ExamRelationReference {
  columns: readonly string[];
  target: string;
}

export interface ExamRelationDescriptor {
  relation: string;
  columns: readonly string[];
  references: readonly ExamRelationReference[];
  uniques: readonly (readonly string[])[];
  /** Column carrying version provenance, or null when the relation has none. */
  versionColumn: string | null;
  /** Column a registration deadline is derived from, when the relation has one. */
  registrationDeadlineFrom?: string | null;
}

export type SchemaScopeViolationKind =
  | 'NO_RELATIONS_DECLARED'
  | 'MISSING_TENANT_SCOPE'
  | 'MISSING_LEAF_SCHOOL_SCOPE'
  | 'TENANT_ONLY_FOREIGN_KEY'
  | 'UNSCOPED_UNIQUE'
  | 'MISSING_VERSION_PROVENANCE'
  | 'CREATED_AT_DEADLINE';

export interface SchemaScopeViolation {
  relation: string;
  kind: SchemaScopeViolationKind;
  detail: string;
}

const SCOPE_KEYS = ['tenant_id', 'organization_id'] as const;
const ROW_STAMPS = ['created_at', 'updated_at'];

/**
 * FR-002 / US-87.1 scenario 2. A review over relation descriptors: every
 * relation, reference and unique constraint keeps tenant plus ADR-006 leaf
 * school (organization_id) scope and a version provenance column, and no
 * registration deadline derives from a row stamp. It makes no schema change.
 */
export function examSchemaScopeSafe(
  relations: readonly ExamRelationDescriptor[],
): { safe: boolean; violations: SchemaScopeViolation[] } {
  if (relations.length === 0) {
    return {
      safe: false,
      violations: [
        {
          relation: '*',
          kind: 'NO_RELATIONS_DECLARED',
          detail: 'no relation was offered for review',
        },
      ],
    };
  }
  const violations: SchemaScopeViolation[] = [];
  const add = (
    relation: string,
    kind: SchemaScopeViolationKind,
    detail: string,
  ) => violations.push({ relation, kind, detail });
  for (const r of relations) {
    if (!r.columns.includes('tenant_id')) {
      add(r.relation, 'MISSING_TENANT_SCOPE', 'no tenant_id column');
    }
    if (!r.columns.includes('organization_id')) {
      add(r.relation, 'MISSING_LEAF_SCHOOL_SCOPE', 'no organization_id column');
    }
    for (const ref of r.references) {
      if (!SCOPE_KEYS.every((k) => ref.columns.includes(k))) {
        add(
          r.relation,
          'TENANT_ONLY_FOREIGN_KEY',
          `reference to ${ref.target} on (${ref.columns.join(', ')})`,
        );
      }
    }
    for (const unique of r.uniques) {
      if (!SCOPE_KEYS.every((k) => unique.includes(k))) {
        add(r.relation, 'UNSCOPED_UNIQUE', `unique (${unique.join(', ')})`);
      }
    }
    if (
      !present(r.versionColumn) ||
      !r.columns.includes(r.versionColumn ?? '')
    ) {
      add(r.relation, 'MISSING_VERSION_PROVENANCE', 'no version column');
    }
    if (
      r.registrationDeadlineFrom &&
      ROW_STAMPS.includes(r.registrationDeadlineFrom)
    ) {
      add(
        r.relation,
        'CREATED_AT_DEADLINE',
        `registration deadline derived from ${r.registrationDeadlineFrom}`,
      );
    }
  }
  return { safe: violations.length === 0, violations };
}

// ------------------------------------------------------ FR-003 / FR-004 window

export type RegistrationWindowState =
  | 'open'
  | 'not_yet_open'
  | 'closed'
  | 'not_published'
  | 'no_window'
  | 'invalid_timezone';

function validTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return present(tz);
  } catch {
    return false;
  }
}

/**
 * FR-003: delegates to the service window rule (stored inclusive/exclusive
 * boundary policy over canonical instants). The school timezone must be a real
 * IANA zone; the instant itself is canonical, so the zone never moves a boundary.
 */
export function registrationWindowState(
  window: ExamPeriodWindowRow,
  instant: Date,
  tz: string,
): { state: RegistrationWindowState; allowed: boolean } {
  if (!validTimezone(tz)) return { state: 'invalid_timezone', allowed: false };
  if (window.status !== 'published') {
    return { state: 'not_published', allowed: false };
  }
  if (!window.window_opens_at || !window.window_closes_at) {
    return { state: 'no_window', allowed: false };
  }
  const verdict = verdictOf(() =>
    assertRegistrationWindowOpen(window, instant),
  );
  if (verdict.allowed) return { state: 'open', allowed: true };
  const t = instant.getTime();
  const opens = window.window_opens_at.getTime();
  const beforeStart = window.window_start_inclusive ? t < opens : t <= opens;
  return { state: beforeStart ? 'not_yet_open' : 'closed', allowed: false };
}

/**
 * FR-004: transitions follow the decision table the decision service uses and
 * require a current decision policy; with no policy configured, nothing moves.
 */
export function registrationTransitionAllowed(
  from: string,
  to: string,
  policy: { configured: boolean } | null,
): PolicyVerdict {
  if (!policy?.configured) return deny('POLICY_MISSING');
  return verdictOf(
    () => assertRegistrationTransition(from, to as never),
    'TRANSITION_ALLOWED',
  );
}

// ------------------------------------------------------------ FR-006 attempts

export interface AttemptRequest {
  intent_id: string;
  registration_id: string;
  registration_status: string;
  attempt_kind: string;
}

export interface ExistingAttempt {
  intent_id: string;
  registration_id: string;
  attempt_kind: string;
  attempt_no: number;
}

export type AttemptIdentityVerdict =
  | { outcome: 'replay'; attempt_no: number }
  | { outcome: 'new_attempt'; attempt_no: number }
  | { outcome: 'intent_conflict' | 'denied'; reason: string };

/**
 * FR-006: the same intent deduplicates to the original attempt; a new,
 * authorised supplementary, retake or deferred attempt gets the next number
 * (attempt 1 is the original sitting) and keeps the history.
 */
export function attemptIdentity(
  request: AttemptRequest,
  existing: readonly ExistingAttempt[],
): AttemptIdentityVerdict {
  const replay = existing.find((a) => a.intent_id === request.intent_id);
  if (replay) {
    return replay.registration_id === request.registration_id &&
      replay.attempt_kind === request.attempt_kind
      ? { outcome: 'replay', attempt_no: replay.attempt_no }
      : { outcome: 'intent_conflict', reason: 'INTENT_REUSED' };
  }
  if (!(ATTEMPT_KINDS as readonly string[]).includes(request.attempt_kind)) {
    return { outcome: 'denied', reason: 'UNKNOWN_ATTEMPT_KIND' };
  }
  const verdict = verdictOf(() =>
    assertAttemptAllowed(
      request.registration_status,
      request.attempt_kind as AttemptKind,
    ),
  );
  if (!verdict.allowed) return { outcome: 'denied', reason: verdict.reason };
  const own = existing.filter(
    (a) => a.registration_id === request.registration_id,
  );
  const last = own.reduce((max, a) => Math.max(max, a.attempt_no), 1);
  return { outcome: 'new_attempt', attempt_no: last + 1 };
}

// ------------------------------------------------------- FR-007 timetable

export interface TimetableEntry {
  course_offering_id: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  school_timezone: string | null;
  calendar_id: string | null;
  start_instant: Date | null;
  end_instant: Date | null;
}

export interface OfferingScope {
  id: string;
  in_period_scope: boolean;
  /** The school timezone as it is now (it may have changed since drafting). */
  current_timezone: string;
  duration_minutes?: number | null;
}

/**
 * FR-007: exact offering, offering inside the period scope, unchanged school
 * timezone and calendar, and stored canonical instants that recompute from the
 * school-local wall times (same conversion the publish-time revalidation uses).
 */
export function timetableConsistent(
  entry: TimetableEntry,
  offering: OfferingScope,
): PolicyVerdict {
  if (entry.course_offering_id !== offering.id) {
    return deny('OFFERING_MISMATCH');
  }
  if (!offering.in_period_scope) return deny('OFFERING_SCOPE_MISMATCH');
  if (
    !entry.school_timezone ||
    !entry.calendar_id ||
    !entry.start_instant ||
    !entry.end_instant
  ) {
    return deny('NO_CANONICAL_SCHEDULE');
  }
  if (
    entry.school_timezone !== offering.current_timezone ||
    entry.calendar_id !== EXAM_CALENDAR_ID
  ) {
    return deny('STALE_REFERENCE');
  }
  const start = localWallTimeToInstant(
    entry.exam_date,
    entry.start_time,
    offering.current_timezone,
  );
  const end = localWallTimeToInstant(
    entry.exam_date,
    entry.end_time,
    offering.current_timezone,
  );
  if (end.getTime() <= start.getTime()) return deny('INTERVAL_INVALID');
  if (
    start.getTime() !== entry.start_instant.getTime() ||
    end.getTime() !== entry.end_instant.getTime()
  ) {
    return deny('INTERVAL_INCONSISTENT');
  }
  if (
    offering.duration_minutes != null &&
    (end.getTime() - start.getTime()) / 60_000 !== offering.duration_minutes
  ) {
    return deny('DURATION_MISMATCH');
  }
  return allow('CONSISTENT');
}

// ------------------------------------------------------- FR-008 components

export interface ComponentIdentityInput {
  intent_id: string;
  exam_period_id: string;
  course_offering_id: string;
  component_key: string;
}

/** FR-008: identity is (period, offering, component key); replay returns the original. */
export function componentIdentity(
  component: ComponentIdentityInput,
  existing: readonly ComponentIdentityInput[],
): { outcome: 'new' | 'replay' | 'intent_conflict' | 'duplicate' } {
  const sameKey = (c: ComponentIdentityInput) =>
    c.exam_period_id === component.exam_period_id &&
    c.course_offering_id === component.course_offering_id &&
    c.component_key === component.component_key;
  const replay = existing.find((c) => c.intent_id === component.intent_id);
  if (replay) {
    return { outcome: sameKey(replay) ? 'replay' : 'intent_conflict' };
  }
  return { outcome: existing.some(sameKey) ? 'duplicate' : 'new' };
}

// ------------------------------------------------------------ FR-009 venues

export interface VenueEvidenceRow {
  evidence_kind: string;
  valid_from: Date;
  valid_until: Date;
  withdrawn_at: Date | null;
}

export interface VenueForSession {
  is_active: boolean;
  capacity: number | null;
  evidence: readonly VenueEvidenceRow[];
  /** Session interval; when absent the instant `now` must be covered. */
  session_start?: Date;
  session_end?: Date;
}

/**
 * FR-009: active, positive capacity AND current, unwithdrawn evidence of every
 * required kind covering the session. Capacity alone never admits a venue.
 */
export function venueSchedulable(
  venue: VenueForSession,
  now: Date,
): PolicyVerdict & { missing: string[] } {
  if (!venue.is_active || !venue.capacity || venue.capacity < 1) {
    return { ...deny('VENUE_NOT_ADMITTED'), missing: [] };
  }
  const start = (venue.session_start ?? now).getTime();
  const end = (venue.session_end ?? now).getTime();
  const covered = new Set(
    venue.evidence
      .filter(
        (e) =>
          e.withdrawn_at === null &&
          e.valid_from.getTime() <= start &&
          e.valid_until.getTime() >= end,
      )
      .map((e) => e.evidence_kind),
  );
  const missing = REQUIRED_VENUE_EVIDENCE.filter((k) => !covered.has(k));
  return missing.length > 0
    ? { ...deny('VENUE_NOT_ADMITTED'), missing }
    : { ...allow('VENUE_ADMITTED'), missing };
}

// ------------------------------------------------------------- FR-010 seats

export interface SeatReservationInput {
  timetable_id: string;
  registration_id: string;
  seat_number: number;
  intent_id: string;
}

/**
 * FR-010: exact per-candidate reservations. Matching aggregate counts are
 * irrelevant; a taken seat or an already-seated candidate is refused.
 */
export function seatReservationAllowed(
  seat: SeatReservationInput & { capacity: number | null },
  existing: readonly SeatReservationInput[],
): PolicyVerdict & { replay: boolean } {
  const replay = existing.find((r) => r.intent_id === seat.intent_id);
  if (replay) {
    const same =
      replay.timetable_id === seat.timetable_id &&
      replay.registration_id === seat.registration_id &&
      replay.seat_number === seat.seat_number;
    return same
      ? { ...allow('REPLAY'), replay: true }
      : { ...deny('IDEMPOTENCY_CONFLICT'), replay: false };
  }
  if (
    !seat.capacity ||
    seat.seat_number < 1 ||
    seat.seat_number > seat.capacity
  ) {
    return { ...deny('SEAT_OUTSIDE_CAPACITY'), replay: false };
  }
  const slot = existing.filter((r) => r.timetable_id === seat.timetable_id);
  if (slot.some((r) => r.seat_number === seat.seat_number)) {
    return { ...deny('SEAT_TAKEN'), replay: false };
  }
  if (slot.some((r) => r.registration_id === seat.registration_id)) {
    return { ...deny('CANDIDATE_ALREADY_SEATED'), replay: false };
  }
  if (slot.length >= seat.capacity) {
    return { ...deny('OVER_CAPACITY'), replay: false };
  }
  return { ...allow('SEAT_RESERVABLE'), replay: false };
}

// ------------------------------------------------------- FR-011 invigilators

export interface InvigilatorAuthority {
  staff_authority_current: boolean;
  expected_version: number;
  current_version: number;
  policy_configured?: boolean;
  acknowledgment_required?: boolean;
  acknowledged?: boolean;
}

/**
 * FR-011: lifecycle table from the lifecycle service; a stale base version or
 * lapsed staff authority denies; replacement also needs a configured
 * acknowledgment policy and, when required, the replacement's acknowledgment.
 */
export function invigilatorTransitionAllowed(
  from: string,
  to: string,
  authority: InvigilatorAuthority,
): PolicyVerdict {
  if (authority.expected_version !== authority.current_version) {
    return deny('VERSION_CONFLICT');
  }
  if (!authority.staff_authority_current) return deny('AUTHORITY_EXPIRED');
  if (to === 'replaced') {
    const replaceable = verdictOf(() => assertReplaceable(from));
    if (!replaceable.allowed) return replaceable;
    if (!authority.policy_configured) return deny('POLICY_MISSING');
    if (authority.acknowledgment_required && !authority.acknowledged) {
      return deny('ACKNOWLEDGMENT_MISSING');
    }
    return allow('REPLACEMENT_ALLOWED');
  }
  return verdictOf(
    () => assertInvigilatorTransition(from, to as InvigilatorState),
    'TRANSITION_ALLOWED',
  );
}

// ----------------------------------------------------- FR-012 publication

export interface PublicationCommit {
  committed: boolean;
  version_id?: string | null;
  /** True when this request replays an intent that already committed. */
  replay?: boolean;
}

export type ProviderStatus =
  'not_attempted' | 'delivered' | 'failed' | 'outage' | 'response_lost';

/**
 * FR-012: before commit nothing is visible or dispatchable; after commit the
 * publication is authoritative whatever the provider did, retry never
 * republishes, and a notification proves neither publication nor receipt.
 */
export function publicationOutcome(
  commit: PublicationCommit,
  provider: { status: ProviderStatus },
) {
  if (!commit.committed || !commit.version_id) {
    return {
      publication: 'none' as const,
      dispatchable: false,
      delivery: 'none' as const,
      republish: false,
      notification_proves_publication: false,
    };
  }
  const delivery =
    provider.status === 'delivered'
      ? ('delivered' as const)
      : provider.status === 'response_lost'
        ? ('indeterminate' as const)
        : ('pending' as const);
  return {
    publication: 'authoritative' as const,
    dispatchable: true,
    delivery,
    republish: false,
    notification_proves_publication: false,
  };
}

// ------------------------------------------------------------- FR-013 slips

export interface SlipRegistration {
  id: string;
  status: string;
  student_id: string | null;
}

/**
 * FR-013: a slip only for the current approved registration and its own
 * learner. A pending arrangements request is not approval. Payment, waiver or
 * settlement fields are never read; issuing a slip has no settlement effect.
 */
export function slipIssuable(
  registration: SlipRegistration,
  recipient: { student_id: string | null; registration_id: string },
): PolicyVerdict & { settlement_effect: 'none'; proves_payment: false } {
  const base = {
    settlement_effect: 'none' as const,
    proves_payment: false as const,
  };
  if (registration.status !== 'approved') {
    return { ...deny('REGISTRATION_NOT_APPROVED'), ...base };
  }
  if (
    !registration.student_id ||
    recipient.registration_id !== registration.id ||
    recipient.student_id !== registration.student_id
  ) {
    return { ...deny('NOT_AUTHORISED'), ...base };
  }
  return { ...allow('SLIP_ISSUABLE'), ...base };
}

// ------------------------------------------------------ FR-014 restrictions

export interface RestrictionPolicyInput {
  rule_refs: readonly string[];
  restriction?: {
    scope: string;
    notice_text: string | null;
    approval_ref: string | null;
  } | null;
}

/**
 * FR-014: a policy may only reference the closed decision-kind list; a numeric
 * attendance threshold, debt bar or "good standing" rule is denied. A
 * restriction applies only at least-impact scope with notice and approval, and
 * is appealable.
 */
export function restrictionAllowed(
  policy: RestrictionPolicyInput | null,
): PolicyVerdict & { appeal_path: 'under_appeal' | null } {
  if (!policy) return { ...deny('POLICY_MISSING'), appeal_path: null };
  const unknown = policy.rule_refs.filter(
    (r) => !(ELIGIBILITY_RULE_REFS as readonly string[]).includes(r),
  );
  if (unknown.length > 0) {
    return { ...deny('IMPLICIT_RULE_DENIED'), appeal_path: null };
  }
  const r = policy.restriction;
  if (!r) return { ...allow('NO_RESTRICTION'), appeal_path: null };
  if (r.scope !== RESTRICTION_SCOPE) {
    return { ...deny('SCOPE_NOT_LEAST_IMPACT'), appeal_path: null };
  }
  if (!present(r.notice_text)) {
    return { ...deny('NOTICE_MISSING'), appeal_path: null };
  }
  if (!present(r.approval_ref)) {
    return { ...deny('APPROVAL_MISSING'), appeal_path: null };
  }
  return { ...allow('RESTRICTION_ALLOWED'), appeal_path: 'under_appeal' };
}

// ------------------------------------------------------- FR-015 seat plans

export interface PlanProposal {
  status: string;
  input_digest: string;
  current_digest: string;
  inputs: SeatPlanInputs;
  invigilators_required: number;
}

/**
 * FR-015: the deterministic planner only proposes; publication needs an
 * authorised human reviewer, a still-proposed plan and unchanged inputs, and
 * the planner's own capacity rule. The proposal never confers authority.
 */
export function planPublishable(
  proposal: PlanProposal,
  reviewer: { kind: 'human' | 'planner'; authorised: boolean } | null,
): PolicyVerdict & { proposal_confers_authority: false } {
  const base = { proposal_confers_authority: false as const };
  if (!reviewer || reviewer.kind !== 'human') {
    return { ...deny('HUMAN_REVIEW_REQUIRED'), ...base };
  }
  if (!reviewer.authorised) return { ...deny('NOT_AUTHORISED'), ...base };
  if (proposal.status !== 'proposed') {
    return { ...deny('STATE_CONFLICT'), ...base };
  }
  if (proposal.input_digest !== proposal.current_digest) {
    return { ...deny('STALE_REFERENCE'), ...base };
  }
  const planned = verdictOf(
    () => planSeatItems(proposal.inputs, proposal.invigilators_required),
    'PLAN_PUBLISHABLE',
  );
  return { ...planned, ...base };
}

// ------------------------------------------------- FR-016 mode custody

export type ModeCustodyEvidence = { exam_mode: string } & Partial<
  Record<(typeof CUSTODY_REF_FIELDS)[number], string | null>
>;

/**
 * FR-016: each mode needs its OWN evidence for all six custody references;
 * paper or another mode's evidence is never borrowed.
 */
export function modeCustodyComplete(
  mode: string,
  evidence: readonly ModeCustodyEvidence[],
): PolicyVerdict & { missing: string[] } {
  const own = evidence.filter((e) => e.exam_mode === mode);
  if (own.length === 0) {
    return { ...deny('POLICY_MISSING'), missing: [...CUSTODY_REF_FIELDS] };
  }
  const latest = own[own.length - 1];
  const missing = CUSTODY_REF_FIELDS.filter((f) => !present(latest[f]));
  return missing.length > 0
    ? { ...deny('POLICY_MISSING'), missing }
    : { ...allow('CUSTODY_COMPLETE'), missing };
}

// ---------------------------------------------------------- FR-017 results

export interface ResultPublicationInput {
  policy: GradingPolicyRule | null;
  hasModeration: boolean;
  hasBoard: boolean;
  isLatestMark: boolean;
  reviewerConflicted?: boolean;
}

/**
 * FR-017: the grading-policy and approval rules of the results service. An
 * unmoderated mark does not publish and publication never schedules a retake.
 */
export function resultPublishable(
  result: ResultPublicationInput,
): PolicyVerdict & { schedules_retake: false } {
  const base = { schedules_retake: false as const };
  const policy = result.policy;
  const configured = verdictOf(() => assertPolicyConfigured(policy));
  if (!configured.allowed || !policy) {
    return { ...deny('POLICY_MISSING'), ...base };
  }
  if (result.reviewerConflicted)
    return { ...deny('REVIEWER_CONFLICT'), ...base };
  if (!result.isLatestMark) return { ...deny('STATE_CONFLICT'), ...base };
  const verdict = verdictOf(
    () =>
      assertResultPublishable({
        policy,
        hasModeration: result.hasModeration,
        hasBoard: result.hasBoard,
      }),
    'RESULT_PUBLISHABLE',
  );
  return { ...verdict, ...base };
}

// -------------------------------------------------------- FR-018 integrity

export type IntegrityViewerKind =
  'ordinary_result_viewer' | 'learner' | 'integrity_officer';

/** Fields of the ordinary incident projection (no evidence, custodian or recorder). */
const INCIDENT_PROJECTION_FIELDS = [
  'id',
  'timetable_id',
  'registration_id',
  'incident_kind',
  'incident_status',
  'created_at',
] as const;

/**
 * FR-018: suspicions are 'suspected', never a finding; ordinary results and
 * learners see no incident; the restricted integrity read sees the projection
 * only. The evidence partition has no read path (deny by default).
 */
export function integrityVisibility(viewer: { kind: string } | null) {
  const status = (kind: IncidentKind) => incidentStatusFor(kind);
  if (viewer?.kind === 'integrity_officer') {
    return {
      incident_fields: [...INCIDENT_PROJECTION_FIELDS],
      evidence_visible: false,
      in_ordinary_results: false,
      status_for: status,
    };
  }
  return {
    incident_fields: [] as string[],
    evidence_visible: false,
    in_ordinary_results: false,
    status_for: status,
  };
}

// ---------------------------------------------------- FR-019 accommodations

/**
 * FR-019: only schedulers and invigilators with the projection capability see
 * the operational projection, and only of a current approved decision. Any
 * other viewer (an ordinary exam-office role included) gets nothing.
 */
export function accommodationProjection(
  decision: {
    seat: { registration_id: string; seat_number: number };
    latest:
      | {
          decision_status: string;
          operational_adjustments: string[];
          decision_version: number;
        }
      | undefined;
  },
  viewer: { kind: string; capability: boolean } | null,
): AccommodationProjectionRow | null {
  if (
    !viewer?.capability ||
    !['scheduler', 'invigilator'].includes(viewer.kind)
  ) {
    return null;
  }
  return projectOperational(decision.seat, decision.latest);
}

// --------------------------------------------------------- FR-020 reports

/**
 * FR-020: one suppression rule for report and export alike (the report
 * service's suppressCell). No configured minimum cohort refuses the output.
 */
export function distributionSuppressed(
  cohort: { count: number },
  rule: { min_cohort_size: number } | null,
): { refused: boolean; suppressed: boolean; value: number | null } {
  if (
    !rule ||
    !Number.isInteger(rule.min_cohort_size) ||
    rule.min_cohort_size < 1
  ) {
    return { refused: true, suppressed: true, value: null };
  }
  const cell = suppressCell(cohort.count, rule.min_cohort_size);
  return { refused: false, suppressed: cell.suppressed, value: cell.value };
}

// ---------------------------------------------------- FR-021 cached views

export interface CachedViewInput {
  view_key: string;
  cached: boolean;
  principal_id: string | null;
  tenant_id: string | null;
  expires_at: Date | null;
}

export interface ViewSession {
  principal_id: string;
  tenant_id: string;
  now: Date;
  online: boolean;
  ended_by?: string | null;
}

export type CachedViewOutcome =
  'serve_cached' | 'connected_path' | 'connected_only' | 'denied_purge';

/**
 * FR-021: only the cacheable views, only while bound to the same principal and
 * tenant and unexpired, and never after a purge event. An uncached first load
 * offline shows the explicit connected path.
 */
export function cachedViewAllowed(
  view: CachedViewInput,
  session: ViewSession,
): { outcome: CachedViewOutcome; allowed: boolean } {
  if (
    session.ended_by &&
    (VIEW_PURGE_EVENTS as readonly string[]).includes(session.ended_by)
  ) {
    return { outcome: 'denied_purge', allowed: false };
  }
  if (!(CACHEABLE_VIEW_KEYS as readonly string[]).includes(view.view_key)) {
    return { outcome: 'connected_only', allowed: false };
  }
  if (!view.cached) {
    return {
      outcome: session.online ? 'connected_only' : 'connected_path',
      allowed: false,
    };
  }
  if (
    view.principal_id !== session.principal_id ||
    view.tenant_id !== session.tenant_id
  ) {
    return { outcome: 'denied_purge', allowed: false };
  }
  if (!view.expires_at || view.expires_at.getTime() <= session.now.getTime()) {
    return { outcome: 'denied_purge', allowed: false };
  }
  return { outcome: 'serve_cached', allowed: true };
}

// ------------------------------------------------- FR-022 adverse suite

/** FR-022: every case the spec names; each needs its own independent evidence. */
export const REQUIRED_ADVERSE_CASES = [
  'applicant_identity_duplicate_or_swap',
  'qualification_equivalency_stale',
  'reviewer_conflict',
  'offer_expired_or_corrected',
  'enrolment_idempotency_cross_school_replay',
  'deferral_withdrawal_race',
  'award_rule_source_result_correction',
  'exam_window_boundary',
  'venue_race',
  'seat_race',
  'invigilator_replacement',
  'accommodation_disclosure',
  'script_custody',
  'result_supersession',
] as const;

export type AdverseCaseId = (typeof REQUIRED_ADVERSE_CASES)[number];

/** Artefacts that never establish an adverse-case outcome (FR-022). */
const NON_PROOF_EVIDENCE = [
  'admission_number',
  'exam_card',
  'rendered_transcript',
];

export interface AdverseSuiteEntry {
  case_id: string;
  status: 'covered' | 'blocked';
  expected_outcome: string | null;
  evidence_kind: string;
  source: string | null;
}

/**
 * FR-022: activation needs every required case covered by real evidence with
 * an exact expected refusal or recovery. Blocked, missing, outcome-less or
 * card/number/transcript-only cases keep activation denied.
 */
export function adverseCasesComplete(suite: readonly AdverseSuiteEntry[]) {
  const byId = new Map(suite.map((e) => [e.case_id, e]));
  const missing: string[] = [];
  const blocked: string[] = [];
  const unproven: string[] = [];
  for (const id of REQUIRED_ADVERSE_CASES) {
    const entry = byId.get(id);
    if (!entry) missing.push(id);
    else if (entry.status !== 'covered') blocked.push(id);
    else if (
      !present(entry.expected_outcome) ||
      !present(entry.source) ||
      NON_PROOF_EVIDENCE.includes(entry.evidence_kind)
    ) {
      unproven.push(id);
    }
  }
  const complete =
    missing.length === 0 && blocked.length === 0 && unproven.length === 0;
  return { complete, activation_allowed: complete, missing, blocked, unproven };
}
