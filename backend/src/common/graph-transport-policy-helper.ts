/**
 * BPA-TRANSPORT D2 - policy-input and target-contract boundary (non-activating).
 *
 * Pure verdict functions for school transport: vehicle record completeness,
 * seat capacity, assignment authority, the custody state machine
 * (assigned -> boarded -> alighted | uncertain), handover authority, incident
 * classification, route projection and the outage presentation rules.
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`),
 * no network. It enables no route, navigation item, SDK operation or job and
 * grants no authority by itself; services (backend/src/transport) gather the
 * facts from tenant- and school-scoped queries and ask this module for the
 * verdict. Role labels, rank and wildcards never create authority here.
 *
 * Spec: features/feature-38-transport.md (FR-001..FR-014). The error codes are
 * WORKING LABELS in the DOMAIN.CATEGORY.SPECIFIC form; registering them in
 * backend/src/common/errors/error-codes.ts belongs to feature 53.
 */

// --------------------------------------------------------------- vocabulary

/**
 * Working capability labels (RBAC.md has no dotted vocabulary yet).
 *
 * STAND-IN: no service or guard consumes these labels. Until ADR-007 admits an
 * operation catalogue the capabilities are enforced by ROLE SETS in
 * transport.helper.ts - TRANSPORT_OFFICER_ROLES (manage vehicles, publish
 * routes, assign, end a seat, resolve a handover, escalate an incident) and
 * TRANSPORT_OPERATOR_ROLES (board, alight, record an incident; officers plus
 * drivers). Board and alight therefore share one role set; the independence
 * the Data Ownership table asks for exists today only where it matters most:
 * resolve and escalate need an officer who is NOT the recorder (O-38-6).
 */
export const TRANSPORT_CAPABILITIES = [
  'transport.vehicle.manage',
  'transport.route.publish',
  'transport.assignment.create',
  'transport.trip.board',
  'transport.trip.alight',
  'transport.incident.record',
  'transport.incident.escalate',
  'transport.handover.resolve',
] as const;
export type TransportCapability = (typeof TRANSPORT_CAPABILITIES)[number];

export type TransportRefusalReason =
  | 'capacity_exceeded'
  | 'consent_required'
  | 'wrong_trip'
  | 'stale_authority'
  | 'handover_unverified'
  | 'vehicle_records_incomplete'
  | 'not_boarded'
  | 'handover_uncertain_open'
  | 'handover_not_open'
  | 'actor_not_authorized'
  | 'route_not_published'
  | 'custody_open';

export interface TransportRefusalDescriptor {
  readonly status: 403 | 404 | 409;
  readonly code: string;
  readonly workingLabel: string;
}

const refusal = (
  status: 403 | 404 | 409,
  code: string,
  workingLabel: string,
): TransportRefusalDescriptor => ({ status, code, workingLabel });

/**
 * The scanner and the assigning officer only ever see this typed reason. The
 * first six rows are the spec's error list; the rest are the same shape for the
 * states the spec implies (not boarded, uncertain open, draft route, ...).
 */
export const TRANSPORT_REFUSALS: Readonly<
  Record<TransportRefusalReason, TransportRefusalDescriptor>
> = {
  capacity_exceeded: refusal(
    409,
    'TRANSPORT.CAPACITY.EXCEEDED',
    'TRANSPORT_CAPACITY_EXCEEDED',
  ),
  consent_required: refusal(
    403,
    'TRANSPORT.CONSENT.REQUIRED',
    'TRANSPORT_CONSENT_REQUIRED',
  ),
  wrong_trip: refusal(409, 'TRANSPORT.TRIP.WRONG', 'TRANSPORT_WRONG_TRIP'),
  stale_authority: refusal(
    409,
    'TRANSPORT.AUTHORITY.STALE',
    'TRANSPORT_STALE_AUTHORITY',
  ),
  handover_unverified: refusal(
    403,
    'TRANSPORT.HANDOVER.UNVERIFIED',
    'TRANSPORT_HANDOVER_UNVERIFIED',
  ),
  vehicle_records_incomplete: refusal(
    409,
    'TRANSPORT.VEHICLE.RECORDS_INCOMPLETE',
    'TRANSPORT_VEHICLE_RECORDS_INCOMPLETE',
  ),
  not_boarded: refusal(
    409,
    'TRANSPORT.CUSTODY.NOT_BOARDED',
    'TRANSPORT_NOT_BOARDED',
  ),
  handover_uncertain_open: refusal(
    409,
    'TRANSPORT.HANDOVER.UNCERTAIN_OPEN',
    'TRANSPORT_HANDOVER_UNCERTAIN_OPEN',
  ),
  handover_not_open: refusal(
    409,
    'TRANSPORT.HANDOVER.NOT_OPEN',
    'TRANSPORT_HANDOVER_NOT_OPEN',
  ),
  actor_not_authorized: refusal(
    403,
    'TRANSPORT.ACTOR.NOT_AUTHORIZED',
    'TRANSPORT_ACTOR_NOT_AUTHORIZED',
  ),
  route_not_published: refusal(
    409,
    'TRANSPORT.ROUTE.NOT_PUBLISHED',
    'TRANSPORT_ROUTE_NOT_PUBLISHED',
  ),
  custody_open: refusal(
    409,
    'TRANSPORT.CUSTODY.OPEN',
    'TRANSPORT_CUSTODY_OPEN',
  ),
};

/** Outage answer for a write the server could not confirm (never a success). */
export const TRANSPORT_OUTAGE = Object.freeze({
  status: 503,
  code: 'TRANSPORT.OUTAGE.MANUAL_PROCEDURE',
});

// --------------------------------------------------------------------- copy

/** Operator-facing text the product may show; none of it claims assurance. */
export const TRANSPORT_COPY = {
  headcountPrompt:
    'Check the children on board yourself. This app does not replace your headcount.',
  savedOnDevice: 'Saved on this device. We will confirm when you are online.',
  handoverUnconfirmed:
    "We could not confirm this handover. Follow your school's procedure now.",
  notConfirmedManual: 'Not confirmed - follow the manual procedure.',
  emergencyProcess:
    "Follow your school's physical emergency process now. This report is held on this device and is not yet recorded.",
  noTripsToday:
    "No trips today. Follow the school's manual transport procedure.",
} as const;

export const VEHICLE_RECORDS_LABEL = {
  records_complete: 'records complete',
  records_incomplete: 'records incomplete',
} as const;

const ASSURANCE_CLAIM =
  /\b(?:safe|safely|roadworthy|certified|guaranteed|fit)\b|\ball\s+(?:the\s+)?(?:(?:children|learners|students|kids)\s+)?aboard\b/i;

/** True when text asserts a vehicle is safe/fit or that "all" are aboard. */
export function containsAssuranceClaim(text: string): boolean {
  return ASSURANCE_CLAIM.test(text);
}

/** Completion text is a count, never "all children aboard" (FR-006). */
export function formatRecordedProgress(recorded: number, total: number) {
  return `${recorded} of ${total} learners recorded`;
}

const hasText = (value: string | null | undefined): value is string =>
  typeof value === 'string' && value.trim() !== '';

// ------------------------------------------------------------------ vehicle

/** Capacity currency is always evidenced, whatever the school policy lists. */
export const CAPACITY_EVIDENCE_KIND = 'capacity';
const EVIDENCE_KIND = /^[a-z][a-z0-9_]{0,39}$/;

export interface VehicleEvidenceItem {
  kind: string;
  expiresAt: Date | null;
  reference: string | null;
}

/** The school's own signed list of mandatory evidence kinds (LB-07). */
export interface VehicleEvidencePolicy {
  requiredKinds: readonly string[];
}

/**
 * Parse the school's evidence policy fail-closed: anything malformed means
 * "unconfigured", never a weaker list. BrightPath invents no default kinds.
 */
export function parseEvidencePolicy(
  raw: unknown,
): VehicleEvidencePolicy | null {
  const kinds = (raw as { required_evidence_kinds?: unknown } | null)
    ?.required_evidence_kinds;
  if (!Array.isArray(kinds) || kinds.length === 0) return null;
  const valid = kinds.filter(
    (kind): kind is string =>
      typeof kind === 'string' && EVIDENCE_KIND.test(kind),
  );
  return valid.length === kinds.length
    ? { requiredKinds: [...new Set(valid)] }
    : null;
}

export type VehicleBlocker =
  | { code: 'capacity_invalid' }
  | { code: 'policy_unconfigured' }
  | {
      code: 'capacity_stale' | 'evidence_missing' | 'evidence_expired';
      kind: string;
    };

export interface VehicleRecordsVerdict {
  status: 'records_complete' | 'records_incomplete';
  label: (typeof VEHICLE_RECORDS_LABEL)[keyof typeof VEHICLE_RECORDS_LABEL];
  assignable: boolean;
  blockers: VehicleBlocker[];
}

/**
 * FR-013/FR-014: a vehicle receives new learners only when its records are
 * complete. The status is "records complete" or "records incomplete" - this
 * function can never express that a vehicle is safe or fit.
 */
export function evaluateVehicleRecords(input: {
  capacity: number | null;
  evidence: readonly VehicleEvidenceItem[];
  policy: VehicleEvidencePolicy | null;
  now: Date;
}): VehicleRecordsVerdict {
  const blockers: VehicleBlocker[] = [];
  const { capacity } = input;
  if (capacity === null || !Number.isInteger(capacity) || capacity <= 0) {
    blockers.push({ code: 'capacity_invalid' });
  }
  if (input.policy === null) blockers.push({ code: 'policy_unconfigured' });
  const required = new Set([
    CAPACITY_EVIDENCE_KIND,
    ...(input.policy?.requiredKinds ?? []),
  ]);
  const nowMs = input.now.getTime();
  for (const kind of required) {
    const items = input.evidence.filter(
      (item) => item.kind === kind && hasText(item.reference),
    );
    const live = items.some(
      (item) => item.expiresAt === null || item.expiresAt.getTime() > nowMs,
    );
    if (live) continue;
    if (kind === CAPACITY_EVIDENCE_KIND) {
      blockers.push({ code: 'capacity_stale', kind });
    } else {
      blockers.push({
        code: items.length === 0 ? 'evidence_missing' : 'evidence_expired',
        kind,
      });
    }
  }
  const status =
    blockers.length === 0 ? 'records_complete' : 'records_incomplete';
  return {
    status,
    label: VEHICLE_RECORDS_LABEL[status],
    assignable: status === 'records_complete',
    blockers,
  };
}

// ----------------------------------------------------------------- capacity

export type CapacityVerdict =
  | { ok: true; seatsRemaining: number }
  | { ok: false; reason: 'capacity_exceeded'; overCapacity: boolean };

/**
 * FR-003: one more seat is available only while seats in use are below the
 * vehicle capacity. `seatsRemaining` is what is left AFTER this seat is taken.
 * A reduced capacity below the current assignments leaves them in place and
 * refuses new ones (`overCapacity` lets the officer see the warning).
 */
export function evaluateCapacity(input: {
  capacity: number | null;
  seatsInUse: number;
}): CapacityVerdict {
  const capacity =
    input.capacity !== null &&
    Number.isInteger(input.capacity) &&
    input.capacity > 0
      ? input.capacity
      : 0;
  if (input.seatsInUse >= capacity) {
    return {
      ok: false,
      reason: 'capacity_exceeded',
      overCapacity: input.seatsInUse > capacity,
    };
  }
  return { ok: true, seatsRemaining: capacity - input.seatsInUse - 1 };
}

// --------------------------------------------------------------- assignment

export type AssignmentActor =
  | { kind: 'officer' }
  | { kind: 'guardian'; pathEnabled: boolean; custodyVerified: boolean }
  | { kind: 'other' };

export interface AssignmentInput {
  actor: AssignmentActor;
  consentRef: string | null;
  routePublished: boolean;
  alreadyAssigned: boolean;
  vehicleRecords: VehicleRecordsVerdict;
  capacity: { capacity: number | null; seatsInUse: number };
}

export type AssignmentVerdict =
  | { outcome: 'assign'; seatsRemaining: number }
  | { outcome: 'already_assigned' }
  | { outcome: 'refused'; reason: TransportRefusalReason; overCapacity?: true };

/**
 * FR-003/FR-004: eligibility facts are resolved by the caller from scoped
 * queries; this decides authority, consent, replay, route, vehicle and
 * capacity in that order. A guardian needs the school-enabled path, verified
 * custody and a consent reference; an officer needs the recorded consent
 * reference too. A replay (`alreadyAssigned`) is answered only AFTER the
 * caller is authorized, so a guardian without custody who names an assigned
 * learner is refused exactly like one who names an unassigned learner - the
 * answer never reveals that the learner holds a seat.
 */
export function evaluateAssignment(input: AssignmentInput): AssignmentVerdict {
  const refuse = (reason: TransportRefusalReason): AssignmentVerdict => ({
    outcome: 'refused',
    reason,
  });
  if (input.actor.kind === 'other') return refuse('actor_not_authorized');
  const guardianAuthorized =
    input.actor.kind !== 'guardian' ||
    (input.actor.pathEnabled && input.actor.custodyVerified);
  if (!guardianAuthorized || !hasText(input.consentRef)) {
    return refuse('consent_required');
  }
  if (input.alreadyAssigned) return { outcome: 'already_assigned' };
  if (!input.routePublished) return refuse('route_not_published');
  if (!input.vehicleRecords.assignable) {
    return refuse('vehicle_records_incomplete');
  }
  const seat = evaluateCapacity(input.capacity);
  if (!seat.ok) {
    return seat.overCapacity
      ? { outcome: 'refused', reason: seat.reason, overCapacity: true }
      : refuse(seat.reason);
  }
  return { outcome: 'assign', seatsRemaining: seat.seatsRemaining };
}

/** The assigning caller receives only the one assignment (no other learner). */
export function projectAssignmentView(row: {
  id: string;
  trip_id: string;
  student_id: string;
  status: string;
}) {
  return {
    id: row.id,
    tripId: row.trip_id,
    studentId: row.student_id,
    status: row.status,
  };
}

export type AssignmentEndVerdict =
  | { outcome: 'end' }
  | { outcome: 'already_ended' }
  | { outcome: 'refused'; reason: 'custody_open' };

/**
 * An officer ends a learner's seat on a trip. The end is idempotent (an
 * assignment that is not `assigned` is already ended) and is refused while the
 * learner is on board: custody must first be handed over or resolved, so the
 * "current assignment" FR-007 requires holds for the whole custody window.
 */
export function evaluateAssignmentEnd(input: {
  status: string;
  state: CustodyState;
}): AssignmentEndVerdict {
  if (input.status !== 'assigned') return { outcome: 'already_ended' };
  if (input.state === 'boarded' || input.state === 'uncertain') {
    return { outcome: 'refused', reason: 'custody_open' };
  }
  return { outcome: 'end' };
}

// ------------------------------------------------------------------ custody

export type CustodyEventKind =
  'boarded' | 'alighted' | 'uncertain' | 'uncertain_resolved';
export type CustodyState =
  'unassigned' | 'assigned' | 'boarded' | 'alighted' | 'uncertain';

/**
 * FR-005: custody state is derived from the append-only events plus the
 * assignment. An assignment alone is `assigned`, never `boarded`; an
 * `uncertain` event stays `uncertain` until a resolution event exists.
 *
 * Fail-conservative (FR-002): an unresolved `uncertain` event wins over a
 * release. The database serialises custody writes per learner and trip, so a
 * release and an uncertain report can no longer both commit; should the two
 * ever coexist anyway, the learner must stay visible as uncertain for a named
 * human rather than read as safely handed over.
 */
export function deriveCustodyState(input: {
  assigned: boolean;
  events: readonly { kind: CustodyEventKind }[];
}): CustodyState {
  const has = (kind: CustodyEventKind) =>
    input.events.some((event) => event.kind === kind);
  if (has('uncertain') && !has('uncertain_resolved')) return 'uncertain';
  if (has('alighted') || has('uncertain_resolved')) return 'alighted';
  if (has('boarded')) return 'boarded';
  return input.assigned ? 'assigned' : 'unassigned';
}

/** The guardian-permission record that allows a named recipient. */
export interface HandoverAuthority {
  recipientRef: string;
  validFrom: Date;
  validTo: Date | null;
  revokedAt: Date | null;
}

export function isAuthorityCurrent(
  authority: HandoverAuthority,
  now: Date,
): boolean {
  const nowMs = now.getTime();
  return (
    authority.revokedAt === null &&
    authority.validFrom.getTime() <= nowMs &&
    (authority.validTo === null || authority.validTo.getTime() > nowMs)
  );
}

export type BoardingVerdict =
  | { outcome: 'record'; headcountPromptRequired: true }
  | { outcome: 'duplicate'; headcountPromptRequired: true }
  | {
      outcome: 'refused';
      reason: 'wrong_trip' | 'stale_authority';
      headcountPromptRequired: true;
    };

/**
 * FR-005/FR-006/FR-007: a scan records at most one boarding. Not assigned to
 * this trip -> refused (wrong trip, no learner detail). Already boarded ->
 * the duplicate returns the recorded one. No current pickup authority ->
 * refused as stale. The physical headcount prompt is always required.
 */
export function reconcileBoardingCapture(input: {
  state: CustodyState;
  authorities: readonly HandoverAuthority[];
  now: Date;
}): BoardingVerdict {
  const prompt = { headcountPromptRequired: true } as const;
  if (input.state === 'unassigned') {
    return { outcome: 'refused', reason: 'wrong_trip', ...prompt };
  }
  if (input.state !== 'assigned') return { outcome: 'duplicate', ...prompt };
  const current = input.authorities.some((row) =>
    isAuthorityCurrent(row, input.now),
  );
  if (!current) {
    return { outcome: 'refused', reason: 'stale_authority', ...prompt };
  }
  return { outcome: 'record', ...prompt };
}

export interface AlightingRecipient {
  ref: string | null;
  verificationRef: string | null;
  /** Accepted only to be ignored: a phone number never authorizes release. */
  phoneNumber?: string | null;
}

export type AlightingVerdict =
  | { outcome: 'alight'; custodyChange: true }
  | { outcome: 'uncertain'; custodyChange: false }
  | { outcome: 'duplicate' }
  | {
      outcome: 'refused';
      reason:
        | 'wrong_trip'
        | 'not_boarded'
        | 'handover_uncertain_open'
        | 'handover_unverified'
        | 'stale_authority';
    };

/**
 * FR-001/FR-002/FR-007: release is authorized only against the boarded state
 * and a verified recipient on a CURRENT handover authority. The boarded flag
 * and a stored phone number authorize nothing. A replay is the one prior
 * transition; an uncertain handover is only ever cleared by a human
 * resolution (`evaluateHandoverResolution`), never by a retry or a sync.
 */
export function evaluateAlighting(input: {
  state: CustodyState;
  outcome: 'confirmed' | 'uncertain';
  recipient: AlightingRecipient;
  authorities: readonly HandoverAuthority[];
  now: Date;
}): AlightingVerdict {
  const refuse = (
    reason: Extract<AlightingVerdict, { outcome: 'refused' }>['reason'],
  ): AlightingVerdict => ({ outcome: 'refused', reason });
  switch (input.state) {
    case 'unassigned':
      return refuse('wrong_trip');
    case 'assigned':
      return refuse('not_boarded');
    case 'alighted':
      return { outcome: 'duplicate' };
    case 'uncertain':
      return input.outcome === 'uncertain'
        ? { outcome: 'duplicate' }
        : refuse('handover_uncertain_open');
    default:
      break;
  }
  if (input.outcome === 'uncertain') {
    return { outcome: 'uncertain', custodyChange: false };
  }
  const { ref, verificationRef } = input.recipient;
  if (!hasText(ref) || !hasText(verificationRef)) {
    return refuse('handover_unverified');
  }
  const rows = input.authorities.filter((row) => row.recipientRef === ref);
  if (rows.length === 0) return refuse('handover_unverified');
  if (!rows.some((row) => isAuthorityCurrent(row, input.now))) {
    return refuse('stale_authority');
  }
  return { outcome: 'alight', custodyChange: true };
}

export type ResolutionVerdict =
  | { outcome: 'resolve' }
  | { outcome: 'duplicate' }
  | {
      outcome: 'refused';
      reason:
        'actor_not_authorized' | 'handover_not_open' | 'handover_unverified';
    };

/**
 * O-38-6: only an officer or duty head, never the person who recorded the
 * uncertain event, may clear it - with a reason and the recipient
 * verification reference. The resolution is appended; the replay returns the
 * first one.
 */
export function evaluateHandoverResolution(input: {
  state: CustodyState;
  actorUserId: string;
  recordedBy: string;
  actorIsOfficer: boolean;
  reason: string | null;
  verificationRef: string | null;
  alreadyResolved: boolean;
}): ResolutionVerdict {
  const refuse = (
    reason: Extract<ResolutionVerdict, { outcome: 'refused' }>['reason'],
  ): ResolutionVerdict => ({ outcome: 'refused', reason });
  if (!input.actorIsOfficer || input.actorUserId === input.recordedBy) {
    return refuse('actor_not_authorized');
  }
  if (input.alreadyResolved) return { outcome: 'duplicate' };
  if (input.state !== 'uncertain') return refuse('handover_not_open');
  if (!hasText(input.reason) || !hasText(input.verificationRef)) {
    return refuse('handover_unverified');
  }
  return { outcome: 'resolve' };
}

/** "N of M learners recorded"; the physical headcount always remains. */
export function summariseHeadcount(input: {
  assigned: number;
  recorded: number;
}) {
  return {
    progressText: formatRecordedProgress(input.recorded, input.assigned),
    physicalHeadcountRequired: true as const,
    allAboardClaim: false as const,
  };
}

// ------------------------------------------------------------------- outage

export interface OutageView {
  manualProcedureShown: boolean;
  recorded: boolean;
  displayedCustodyState: 'confirmed' | 'unconfirmed';
  pendingLocally: boolean;
  message: string | null;
}

/**
 * FR-008/FR-010: when the server cannot confirm a write, show the approved
 * manual procedure and hold the capture as pending; never display a custody
 * state the application cannot confirm.
 */
export function evaluateOutage(input: {
  serverReachable: boolean;
  operation: 'board' | 'alight' | 'incident';
}): OutageView {
  if (input.serverReachable) {
    return {
      manualProcedureShown: false,
      recorded: true,
      displayedCustodyState: 'confirmed',
      pendingLocally: false,
      message: null,
    };
  }
  return {
    manualProcedureShown: true,
    recorded: false,
    displayedCustodyState: 'unconfirmed',
    pendingLocally: true,
    message:
      input.operation === 'incident'
        ? TRANSPORT_COPY.emergencyProcess
        : TRANSPORT_COPY.notConfirmedManual,
  };
}

// ----------------------------------------------------------------- incident

export interface IncidentClassification {
  recordKind: 'report';
  isFinding: false;
  safetyStatus: 'unconfirmed';
  outboundContact: 'never';
  escalationState: 'none';
  kind: string;
  summary: string | null;
  studentId: string | null;
  location: { present: boolean; label: string | null };
}

/**
 * FR-009/FR-010: an incident is a report with minimum location and child
 * data - never a finding or a confirmed safety status - and recording it never
 * contacts police or any external party. The label survives only when a
 * location was actually captured.
 */
export function classifyIncident(input: {
  kind: string;
  locationPresent: boolean;
  stopLabel: string | null;
  studentId: string | null;
  summary: string | null;
}): IncidentClassification {
  return {
    recordKind: 'report',
    isFinding: false,
    safetyStatus: 'unconfirmed',
    outboundContact: 'never',
    escalationState: 'none',
    kind: input.kind,
    summary: input.summary,
    studentId: input.studentId,
    location: {
      present: input.locationPresent,
      label: input.locationPresent ? input.stopLabel : null,
    },
  };
}

export type EscalationVerdict =
  | { outcome: 'escalate'; outboundContact: 'never' }
  | { outcome: 'duplicate'; outboundContact: 'never' }
  | { outcome: 'refused'; reason: 'actor_not_authorized' };

/**
 * Escalation is a separate, human, separately authorized act. The recorder
 * cannot escalate alone; the server records who/when/why and makes no
 * outbound call (`outboundContact` is `never` in every verdict).
 */
export function evaluateIncidentEscalation(input: {
  actorUserId: string;
  recordedBy: string;
  actorIsOfficer: boolean;
  alreadyEscalated: boolean;
}): EscalationVerdict {
  if (!input.actorIsOfficer || input.actorUserId === input.recordedBy) {
    return { outcome: 'refused', reason: 'actor_not_authorized' };
  }
  return {
    outcome: input.alreadyEscalated ? 'duplicate' : 'escalate',
    outboundContact: 'never',
  };
}

// -------------------------------------------------------------------- route

export interface RouteStopInput {
  order: number;
  label: string;
  pickupTime: string | null;
  dropoffTime: string | null;
  /** Free text that may hold an address; never part of a projection. */
  locationDescription?: string | null;
  /** Learners boarding here; never part of a projection. */
  learnerIds?: readonly string[];
}

export interface MinimumStop {
  order: number;
  label: string;
  pickupTime: string | null;
  dropoffTime: string | null;
}

const minimumStops = (stops: readonly RouteStopInput[]): MinimumStop[] =>
  [...stops]
    .sort((a, b) => a.order - b.order)
    .map(({ order, label, pickupTime, dropoffTime }) => ({
      order,
      label,
      pickupTime,
      dropoffTime,
    }));

/** FR-011: a draft shows stops only - no learner, no address, no rider. */
export function projectDraftRoute(route: {
  routeId: string;
  stops: readonly RouteStopInput[];
}) {
  return {
    routeId: route.routeId,
    state: 'draft' as const,
    stops: minimumStops(route.stops),
    learners: [] as never[],
    ridersEnrolled: 0 as const,
  };
}

/** FR-011: publishing exposes only the minimum current projection. */
export function projectPublishedRoute(route: {
  routeId: string;
  version: number;
  publishedAt: Date;
  stops: readonly RouteStopInput[];
}) {
  return {
    routeId: route.routeId,
    state: 'published' as const,
    version: route.version,
    publishedAt: route.publishedAt,
    stops: minimumStops(route.stops),
  };
}

/** Versions are immutable and monotonic per route. */
export function nextRouteVersion(existing: readonly number[]): number {
  return existing.length === 0 ? 1 : Math.max(...existing) + 1;
}

/** FR-012: a trip keeps the version it was assigned to, whatever came later. */
export function tripRouteVersion<T extends { id: string }>(
  routeVersionId: string | null,
  versions: readonly T[],
): T | null {
  if (routeVersionId === null) return null;
  return versions.find((version) => version.id === routeVersionId) ?? null;
}

// ------------------------------------------------------------ minimum data

const FORBIDDEN_FIELD =
  /address|latitude|longitude|(?:^|[_-])(?:lat|lng|lon)(?:$|[_-])|gps|trail|position|date_?of_?birth|(?:^|[_-])dob(?:$|[_-])|national_?id|photo|phone|msisdn|e?mail|location_?description/i;

/**
 * SC-004: lists every key path in a record or response that falls outside the
 * declared minimum (home address, positions, trails, contact or identity
 * documents). An empty list is the only passing answer.
 */
export function findForbiddenFields(value: unknown, path = ''): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      findForbiddenFields(item, `${path}[${index}]`),
    );
  }
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value as Record<string, unknown>).flatMap(
    ([key, child]) => {
      const childPath = path === '' ? key : `${path}.${key}`;
      return FORBIDDEN_FIELD.test(key)
        ? [childPath]
        : findForbiddenFields(child, childPath);
    },
  );
}
