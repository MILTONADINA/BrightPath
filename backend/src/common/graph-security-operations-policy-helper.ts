/**
 * BPA-SECURITY-OPERATIONS D2 - policy-input and target-contract boundary
 * (non-activating).
 *
 * Pure verdict functions for feature 33: capability separation of the four
 * record families, the visitor minimum-identity binder and entry state, the
 * guard-round completion rule and capture provenance, the incident evidence
 * read gate and retention clock, the work-order close verdict and safety
 * display, and the outage / manual-procedure copy gate.
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`),
 * no network. It enables no route, navigation item, SDK operation or job and
 * grants no authority by itself; services in backend/src/security-ops gather
 * the facts from tenant- and leaf-school-scoped queries and ask this module for
 * the verdict. Role labels, rank and wildcards never create authority here.
 *
 * Spec: features/feature-33-security-operations.md (FR-001..FR-015).
 */
import {
  SECURITY_CAPABILITY_RECORD,
  type SecurityOperationsCapability,
} from './capabilities/security-operations.capabilities';

// ------------------------------------------------------------ vocabulary

export type SecurityRecordKind =
  'round' | 'visitor' | 'incident' | 'work_order';

/**
 * FR-007: may a principal holding `capabilities` read records of `kind`?
 * Only a capability of that same family opens it; nothing else implies it.
 */
export function capabilityPermitsRecord(
  capabilities: readonly string[],
  kind: SecurityRecordKind,
): boolean {
  return capabilities.some(
    (c) =>
      Object.prototype.hasOwnProperty.call(SECURITY_CAPABILITY_RECORD, c) &&
      SECURITY_CAPABILITY_RECORD[c as SecurityOperationsCapability] === kind,
  );
}

/** FR-012: the only operations the native outbox may replay for this feature. */
export const SECURITY_OFFLINE_OPERATIONS = Object.freeze([
  'security_round_observation.record',
  'security_incident.record',
] as const);

export function isAllowlistedSecurityOfflineOperation(op: unknown): boolean {
  return (
    typeof op === 'string' &&
    (SECURITY_OFFLINE_OPERATIONS as readonly string[]).includes(op)
  );
}

// ------------------------------------------------------------------ copy

/** Operator-facing copy (FR-008, FR-009). None of it claims completion. */
export const SECURITY_OPS_COPY = Object.freeze({
  manualProcedure:
    "The app cannot confirm this. Follow your school's manual procedure.",
  notAnEmergencyControl:
    "BrightPath records what staff did. It does not open doors, control access, run an evacuation or replace your school's physical entry, evacuation and emergency procedures.",
  noRoundsToday:
    "No rounds assigned today. Follow the school's manual patrol procedure.",
  savedOnDevice: 'Saved on this device. It will upload when you are online.',
  visitorProcedureRecorded:
    'Staff recorded that the entry procedure was performed. This is not a clearance and grants no access.',
  visitorExpired: 'Expired, not confirmed departed',
  siteSafetyNotDecided:
    'Site safety has not been decided by the safety authority.',
});

const COMPLETION_CLAIM =
  /\ball[\s-]+clear\b|\b(?:evacuation|headcount|head count|roll call|lockdown|access control|patrol|round)s?\s+(?:is\s+|are\s+|was\s+)?(?:complete|completed|done|finished|secured?)\b|\beveryone\s+(?:is\s+)?(?:accounted|safe|out)\b|\bsite\s+(?:is\s+)?safe\b|\b(?:visitor\s+)?cleared\b/i;

/** True when text asserts physical evacuation, headcount, access or safety. */
export function containsCompletionClaim(text: string): boolean {
  return COMPLETION_CLAIM.test(text);
}

/** Completion text is a count, never "round complete" (Screen Requirements). */
export function formatCheckpointProgress(observed: number, required: number) {
  return `${observed} of ${required} checkpoints observed`;
}

export interface SecurityOutageInput {
  connectivity: boolean;
  backendReachable: boolean;
}

export interface SecurityOutagePresentation {
  mode: 'live' | 'manual_procedure';
  text: string | null;
  completionClaimsAllowed: false;
}

/**
 * FR-008: when connectivity or a backend dependency is unavailable the only
 * content is the manual procedure. No mode ever allows a completion claim; the
 * live mode shows the server-computed counts only.
 */
export function securityOutagePresentation(
  input: SecurityOutageInput,
): SecurityOutagePresentation {
  if (input.connectivity !== true || input.backendReachable !== true) {
    return {
      mode: 'manual_procedure',
      text: SECURITY_OPS_COPY.manualProcedure,
      completionClaimsAllowed: false,
    };
  }
  return { mode: 'live', text: null, completionClaimsAllowed: false };
}

// --------------------------------------------------------------- visitors

export const VISITOR_OPTIONAL_IDENTITY_FIELDS = Object.freeze([
  'id_document_number',
  'phone',
  'email',
] as const);
export type VisitorOptionalIdentityField =
  (typeof VISITOR_OPTIONAL_IDENTITY_FIELDS)[number];

export interface VisitorEntryProcedure {
  version: number;
  requiredFields: readonly VisitorOptionalIdentityField[];
  retentionClass: string;
  dayBoundaryMinutes: number;
}

/**
 * Parse the school's configured entry procedure fail-closed. A malformed row
 * yields null (unconfigured): BrightPath invents no identity field, no
 * retention class and no day boundary.
 */
export function parseVisitorEntryProcedure(
  row: {
    version?: unknown;
    required_fields?: unknown;
    retention_class?: unknown;
    day_boundary_minutes?: unknown;
  } | null,
): VisitorEntryProcedure | null {
  if (!row) return null;
  const fields = row.required_fields;
  if (!Array.isArray(fields)) return null;
  const allowed = VISITOR_OPTIONAL_IDENTITY_FIELDS as readonly string[];
  if (!fields.every((f) => typeof f === 'string' && allowed.includes(f))) {
    return null;
  }
  const retention = row.retention_class;
  if (typeof retention !== 'string' || retention.trim() === '') return null;
  const boundary = row.day_boundary_minutes;
  if (
    typeof boundary !== 'number' ||
    !Number.isInteger(boundary) ||
    boundary < 0 ||
    boundary >= 1440
  ) {
    return null;
  }
  if (typeof row.version !== 'number' || !Number.isInteger(row.version)) {
    return null;
  }
  return {
    version: row.version,
    requiredFields: [...new Set(fields)] as VisitorOptionalIdentityField[],
    retentionClass: retention,
    dayBoundaryMinutes: boundary,
  };
}

export type VisitorIdentityInput = Partial<
  Record<VisitorOptionalIdentityField, string | null | undefined>
>;

export type VisitorIdentityVerdict =
  | { ok: true; fields: Partial<Record<VisitorOptionalIdentityField, string>> }
  | { ok: false; refusal: 'identity_required'; fields: string[] }
  | { ok: false; refusal: 'field_not_permitted'; fields: string[] };

const present = (v: string | null | undefined): v is string =>
  typeof v === 'string' && v.trim() !== '';

/**
 * FR-013 minimum-identity binder: name and purpose always; a document number,
 * phone or email only where the procedure names it. A field the procedure does
 * not name is refused (never silently stored); a named field that is missing is
 * refused with the missing names so the client keeps the entered values.
 */
export function bindVisitorIdentity(
  input: VisitorIdentityInput,
  procedure: VisitorEntryProcedure,
): VisitorIdentityVerdict {
  const notPermitted = VISITOR_OPTIONAL_IDENTITY_FIELDS.filter(
    (f) => present(input[f]) && !procedure.requiredFields.includes(f),
  );
  if (notPermitted.length > 0) {
    return { ok: false, refusal: 'field_not_permitted', fields: notPermitted };
  }
  const missing = procedure.requiredFields.filter((f) => !present(input[f]));
  if (missing.length > 0) {
    return { ok: false, refusal: 'identity_required', fields: [...missing] };
  }
  const fields: Partial<Record<VisitorOptionalIdentityField, string>> = {};
  for (const f of procedure.requiredFields) fields[f] = String(input[f]).trim();
  return { ok: true, fields };
}

/**
 * FR-014: what registering a visitor creates beyond the entry row. Every flag
 * is false by construction; services assert against this, tests pin it.
 */
export const VISITOR_ENTRY_SIDE_EFFECTS = Object.freeze({
  user: false,
  role: false,
  session: false,
  invitation: false,
  tenantPermission: false,
  opensDoor: false,
  satisfiesPhysicalProcedure: false,
  clearance: false,
});

/** FR-014: the entry records that staff performed the procedure, nothing more. */
export const VISITOR_ENTRY_SEMANTICS = Object.freeze({
  staff_performed_procedure: true,
  cleared: false,
});

/**
 * FR-015: the auto-close instant. `entryDayStartUtc` is the tenant-local day
 * start of the entry (from tenant-timezone.util); the boundary is that day
 * start plus the configured minutes, or the next day's when the entry was made
 * after it.
 */
export function visitorExpiryInstant(
  enteredAt: Date,
  entryDayStartUtc: Date,
  dayBoundaryMinutes: number,
): Date {
  const boundary = new Date(
    entryDayStartUtc.getTime() + dayBoundaryMinutes * 60_000,
  );
  return enteredAt.getTime() < boundary.getTime()
    ? boundary
    : new Date(boundary.getTime() + 24 * 60 * 60_000);
}

export type VisitorEntryState =
  'on_site' | 'departed' | 'expired_not_confirmed_departed';

/** FR-015: an expired entry is never shown as departed. */
export function visitorEntryState(
  entry: { exited_at: Date | null; expired_at: Date | null; expires_at: Date },
  now: Date,
): VisitorEntryState {
  if (entry.exited_at) return 'departed';
  if (entry.expired_at || now.getTime() >= entry.expires_at.getTime()) {
    return 'expired_not_confirmed_departed';
  }
  return 'on_site';
}

// ----------------------------------------------------------------- rounds

/** Existing SYNC.ROUND_TIME_AHEAD contract: 5 minutes of device clock skew. */
export const MAX_ROUND_CAPTURE_SKEW_MS = 5 * 60_000;

export function isCaptureAhead(capturedAt: Date, serverNow: Date): boolean {
  return capturedAt.getTime() > serverNow.getTime() + MAX_ROUND_CAPTURE_SKEW_MS;
}

/** FR-010: late means synced after the assigned window closed. */
export function isLateSync(syncedAt: Date, windowEnd: Date): boolean {
  return syncedAt.getTime() > windowEnd.getTime();
}

export interface RoundCompletionRule {
  requireLocationFix: boolean;
  requireCaptureInWindow: boolean;
  allowLate: boolean;
}

/** The strictest rule: used whenever the configured rule is malformed. */
export const STRICT_ROUND_RULE: RoundCompletionRule = Object.freeze({
  requireLocationFix: true,
  requireCaptureInWindow: true,
  allowLate: false,
});

export function parseRoundCompletionRule(raw: unknown): RoundCompletionRule {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return STRICT_ROUND_RULE;
  }
  const r = raw as Record<string, unknown>;
  const keys: (keyof RoundCompletionRule)[] = [
    'requireLocationFix',
    'requireCaptureInWindow',
    'allowLate',
  ];
  if (!keys.every((k) => typeof r[k] === 'boolean')) return STRICT_ROUND_RULE;
  return {
    requireLocationFix: r.requireLocationFix as boolean,
    requireCaptureInWindow: r.requireCaptureInWindow as boolean,
    allowLate: r.allowLate as boolean,
  };
}

export interface RoundObservationFact {
  checkpoint: string;
  capturedAt: Date;
  locationPresent: boolean;
  late: boolean;
}

export interface RoundCompletionInput {
  requiredCheckpoints: readonly string[];
  windowStart: Date;
  windowEnd: Date;
  rule: RoundCompletionRule;
  observations: readonly RoundObservationFact[];
}

export interface RoundCompletionVerdict {
  state: 'completed' | 'incomplete' | 'flagged';
  observed: number;
  required: number;
  missing: string[];
  nonQualifying: string[];
  progressText: string;
}

function qualifies(
  o: RoundObservationFact,
  input: RoundCompletionInput,
): boolean {
  const { rule } = input;
  if (rule.requireLocationFix && o.locationPresent !== true) return false;
  if (rule.requireCaptureInWindow) {
    const t = o.capturedAt.getTime();
    if (t < input.windowStart.getTime() || t > input.windowEnd.getTime()) {
      return false;
    }
  }
  if (!rule.allowLate && o.late) return false;
  return true;
}

/**
 * FR-011: a round is completed only when EVERY required checkpoint has an
 * observation whose provenance satisfies the rule. Sync time and row count
 * never decide it. A round with no required checkpoints is never completed.
 * Every required checkpoint observed but some not qualifying -> flagged.
 */
export function evaluateRoundCompletion(
  input: RoundCompletionInput,
): RoundCompletionVerdict {
  const required = [...new Set(input.requiredCheckpoints)];
  const missing: string[] = [];
  const nonQualifying: string[] = [];
  let observed = 0;
  for (const checkpoint of required) {
    const rows = input.observations.filter((o) => o.checkpoint === checkpoint);
    if (rows.length === 0) {
      missing.push(checkpoint);
      continue;
    }
    observed += 1;
    if (!rows.some((o) => qualifies(o, input))) nonQualifying.push(checkpoint);
  }
  let state: RoundCompletionVerdict['state'] = 'incomplete';
  if (required.length > 0 && missing.length === 0) {
    state = nonQualifying.length === 0 ? 'completed' : 'flagged';
  }
  return {
    state,
    observed,
    required: required.length,
    missing,
    nonQualifying,
    progressText: formatCheckpointProgress(observed, required.length),
  };
}

/**
 * FR-012: the only fields an observation response carries. No officer id,
 * learner, other location or other officer's data ever leaves through it.
 */
export function projectRoundObservation(row: {
  id: string;
  round_id: string;
  checkpoint: string;
  captured_at: Date;
  synced_at: Date;
  location_present: boolean;
  late: boolean;
  status: string;
}) {
  return {
    id: row.id,
    round_id: row.round_id,
    checkpoint: row.checkpoint,
    captured_at: row.captured_at,
    synced_at: row.synced_at,
    location_present: row.location_present,
    late: row.late,
    status: row.status,
  };
}

// -------------------------------------------------------------- incidents

/**
 * FR-004: inferences an incident may never carry or compute. A payload naming
 * one of these keys is refused; no service writes them.
 */
export const FORBIDDEN_INCIDENT_INFERENCES = Object.freeze([
  'dangerousness',
  'danger_score',
  'risk_score',
  'risk_level',
  'threat_level',
  'person_label',
  'watchlist',
  'flagged_person',
  'external_report',
  'auto_report',
  'police_notified',
] as const);

export function findForbiddenIncidentInference(
  payload: Record<string, unknown>,
): string[] {
  return FORBIDDEN_INCIDENT_INFERENCES.filter((k) =>
    Object.prototype.hasOwnProperty.call(payload, k),
  );
}

/**
 * FR-004: recording an incident has no automatic external effect. Police or
 * authority contact is a separate, human, separately authorized act.
 */
export function incidentRecordExternalEffects(): readonly string[] {
  return Object.freeze([]);
}

export type IncidentActorRole = 'reporter' | 'handler' | 'reviewer';

export interface IncidentActorFact {
  principalId: string;
  role: IncidentActorRole;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

export interface IncidentEvidenceAccessInput {
  principalId: string;
  /** Is the principal still a member of the incident's leaf school? */
  principalInIncidentSchool: boolean;
  actors: readonly IncidentActorFact[];
  now: Date;
  retentionExpiresAt: Date | null;
  legalHold: boolean;
}

export type IncidentEvidenceAccessVerdict =
  | { allowed: true; role: IncidentActorRole }
  | {
      allowed: false;
      reason: 'not_actor' | 'actor_ended' | 'left_school' | 'retention_expired';
    };

/** FR-006: retention expiry with legal hold. Null expiry means no promise. */
export function isRetentionExpired(
  now: Date,
  expiresAt: Date | null,
  legalHold: boolean,
): boolean {
  if (legalHold) return false;
  if (!expiresAt) return false;
  return now.getTime() >= expiresAt.getTime();
}

/**
 * FR-006: expiry from the school's versioned retention policy row. No row ->
 * null: the server neither purges nor promises a period (LB-08-RETENTION).
 */
export function retentionExpiryFrom(
  createdAt: Date,
  policy: { period_days: number } | null,
): Date | null {
  if (!policy) return null;
  const days = policy.period_days;
  if (!Number.isInteger(days) || days <= 0) return null;
  return new Date(createdAt.getTime() + days * 24 * 60 * 60_000);
}

/**
 * FR-005: evidence is readable only by a CURRENT actor (an actor row effective
 * now) who is still in the incident's leaf school, and only before retention
 * expiry absent a legal hold. Role labels and titles are not inputs at all.
 */
export function evaluateIncidentEvidenceAccess(
  input: IncidentEvidenceAccessInput,
): IncidentEvidenceAccessVerdict {
  if (
    isRetentionExpired(input.now, input.retentionExpiresAt, input.legalHold)
  ) {
    return { allowed: false, reason: 'retention_expired' };
  }
  const mine = input.actors.filter((a) => a.principalId === input.principalId);
  if (mine.length === 0) return { allowed: false, reason: 'not_actor' };
  const t = input.now.getTime();
  const current = mine.find(
    (a) =>
      a.effectiveFrom.getTime() <= t &&
      (a.effectiveTo === null || a.effectiveTo.getTime() > t),
  );
  if (!current) return { allowed: false, reason: 'actor_ended' };
  if (!input.principalInIncidentSchool) {
    return { allowed: false, reason: 'left_school' };
  }
  return { allowed: true, role: current.role };
}

// ------------------------------------------------------------ work orders

export interface WorkOrderEvidenceItem {
  kind: string;
  reference: string;
}

const EVIDENCE_KIND = /^[a-z][a-z0-9_]{0,39}$/;

/** Type configuration parsed fail-closed: malformed -> unconfigured (null). */
export function parseWorkOrderEvidenceKinds(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  if (!raw.every((k) => typeof k === 'string' && EVIDENCE_KIND.test(k))) {
    return null;
  }
  return [...new Set(raw as string[])];
}

export type WorkOrderCloseVerdict =
  | { ok: true }
  | { ok: false; refusal: 'evidence_required'; missing: string[] }
  | { ok: false; refusal: 'type_unconfigured' };

/** FR-002: closing needs every evidence kind configured for the type. */
export function evaluateWorkOrderClose(
  requiredKinds: string[] | null,
  evidence: readonly WorkOrderEvidenceItem[],
): WorkOrderCloseVerdict {
  if (!requiredKinds) return { ok: false, refusal: 'type_unconfigured' };
  const supplied = new Set(
    evidence
      .filter(
        (e) => typeof e.reference === 'string' && e.reference.trim() !== '',
      )
      .map((e) => e.kind),
  );
  const missing = requiredKinds.filter((k) => !supplied.has(k));
  return missing.length === 0
    ? { ok: true }
    : { ok: false, refusal: 'evidence_required', missing };
}

export type SiteSafetyDisplay =
  'not_decided' | 'decided_safe' | 'decided_not_safe';

/**
 * FR-002: closure never implies "site safe". Only a separately recorded safety
 * decision changes the display, whatever the order's status.
 */
export function workOrderSiteSafety(
  decision: { decision: string } | null,
): SiteSafetyDisplay {
  if (!decision) return 'not_decided';
  if (decision.decision === 'site_safe') return 'decided_safe';
  if (decision.decision === 'not_safe') return 'decided_not_safe';
  return 'not_decided';
}

/**
 * FR-001: a security report naming a location grants nothing for maintenance.
 * The link is informational; access, assignment and approval come only from
 * facility work-order authority.
 */
export function workOrderAccessFromSecurityReport(): {
  access: 'none';
  assignment: null;
  approval: null;
} {
  return { access: 'none', assignment: null, approval: null };
}

export type WorkOrderStatus = 'open' | 'assigned' | 'completed';

export function canAssignWorkOrder(status: string): boolean {
  return status === 'open' || status === 'assigned';
}

export function canCompleteWorkOrder(status: string): boolean {
  return status === 'assigned';
}
