import {
  resolveLocalInterval,
  type LocalTimeRefusal,
} from '../alumni/alumni-event-local-time.helper';

/**
 * BPB-ALUMNI-EVENT-MODEL (feature 46) - pure policy rules.
 *
 * No I/O. Every rule here is a decision the NestJS helpers apply before any
 * write; the decided defaults of O-46-1, LB-07-VALUES and LB-08-MATRIX bind:
 * no hold, no waitlist unless the school's policy version says so, virtual
 * sessions off, school venue references only, minor guests refused.
 */

export const ALUMNI_EVENT_AUDIENCE_RULE_VERSION =
  'leaf-school-graduates-with-event-consent@1';

export const RESERVATION_STATES = [
  'requested',
  'capacity_held',
  'registered',
  'waitlisted',
  'cancelled',
  'expired',
  'corrected',
] as const;
export type ReservationState = (typeof RESERVATION_STATES)[number];

/** States that count as the participant's one active reservation. */
export const ACTIVE_RESERVATION_STATES: readonly ReservationState[] = [
  'requested',
  'capacity_held',
  'registered',
  'waitlisted',
];
/** States that consume a capacity unit. */
export const CAPACITY_STATES: readonly ReservationState[] = [
  'capacity_held',
  'registered',
];

const TRANSITIONS: Record<ReservationState, readonly ReservationState[]> = {
  requested: [
    'capacity_held',
    'registered',
    'waitlisted',
    'cancelled',
    'expired',
  ],
  capacity_held: ['registered', 'cancelled', 'expired'],
  waitlisted: ['capacity_held', 'registered', 'cancelled', 'expired'],
  registered: ['cancelled', 'corrected'],
  cancelled: [],
  expired: [],
  corrected: [],
};

export function isTransitionAllowed(
  from: ReservationState | null,
  to: ReservationState,
): boolean {
  if (from === null) return to === 'requested';
  return TRANSITIONS[from]?.includes(to) ?? false;
}

/** Keys a client may never set on an event: they grant nothing (FR-003, FR-004, FR-006). */
export const FORBIDDEN_EVENT_KEYS = [
  'audience',
  'meeting_url',
  'meeting_password',
  'paid',
  'payment_status',
  'capacity',
  'max_attendees',
  'registration_window',
  'location',
  'guest_count',
] as const;

export function forbiddenEventKeys(body: object): string[] {
  return FORBIDDEN_EVENT_KEYS.filter((key) => key in body);
}

export interface PublicationFacts {
  localStart: string | null;
  localEnd: string | null;
  timezone: string | null;
  ruleVersion: string | null;
  locationValidated: boolean;
  policyVersionId: string | null;
  providerSessionRef: string | null;
}

export type PublicationVerdict =
  | { ok: true; startUtc: Date; endUtc: Date; timezoneCalendarVersion: string }
  | {
      ok: false;
      missing: Array<
        | 'interval_contract'
        | 'location_contract'
        | 'policy_contract'
        | 'provider_session_contract'
      >;
      intervalCode?: LocalTimeRefusal;
    };

/** FR-001, FR-002, FR-004, FR-005: every missing contract is named, none is defaulted. */
export function publicationVerdict(
  facts: PublicationFacts,
): PublicationVerdict {
  const interval = resolveLocalInterval({
    localStart: facts.localStart,
    localEnd: facts.localEnd,
    timezone: facts.timezone,
    ruleVersion: facts.ruleVersion,
  });
  const missing: Extract<PublicationVerdict, { ok: false }>['missing'] = [];
  if (!interval.ok) missing.push('interval_contract');
  if (!facts.locationValidated) missing.push('location_contract');
  if (!facts.policyVersionId) missing.push('policy_contract');
  // Virtual sessions are off (O-46-1): a provider reference blocks publication.
  if (facts.providerSessionRef) missing.push('provider_session_contract');
  if (missing.length > 0 || !interval.ok) {
    return {
      ok: false,
      missing,
      ...(interval.ok ? {} : { intervalCode: interval.code }),
    };
  }
  return {
    ok: true,
    startUtc: interval.startUtc,
    endUtc: interval.endUtc,
    timezoneCalendarVersion: interval.timezoneCalendarVersion,
  };
}

export interface AudienceFacts {
  /** Leaf school of the alumnus' graduating student record. */
  alumnusOrganizationId: string | null;
  graduationYear: number | null;
  /** Recipient consent for event purpose; null when no consent authority answers. */
  eventConsent: boolean | null;
}

/** FR-003: eligibility is derived from facts on the server; the client sends none. */
export function audienceEligible(
  facts: AudienceFacts | null,
  eventOrganizationId: string,
): boolean {
  if (!facts) return false;
  return (
    facts.alumnusOrganizationId === eventOrganizationId &&
    typeof facts.graduationYear === 'number' &&
    facts.eventConsent === true
  );
}

export interface RegistrationPolicyFacts {
  capacity: number;
  windowStart: Date;
  windowEnd: Date;
  waitlistEnabled: boolean;
  holdMinutes: number;
}

export type WindowVerdict = 'open' | 'not_open' | 'closed';

/** The server clock decides; a closed window yields an expired receipt. */
export function registrationWindow(
  now: Date,
  policy: Pick<RegistrationPolicyFacts, 'windowStart' | 'windowEnd'>,
): WindowVerdict {
  if (now.getTime() < policy.windowStart.getTime()) return 'not_open';
  if (now.getTime() >= policy.windowEnd.getTime()) return 'closed';
  return 'open';
}

/** FR-005: a policy needs every school-supplied value; nothing is defaulted. */
export function policyValuesComplete(
  input: Partial<RegistrationPolicyFacts>,
): string[] {
  const missing: string[] = [];
  if (!Number.isInteger(input.capacity) || (input.capacity ?? 0) < 1) {
    missing.push('capacity');
  }
  if (!(input.windowStart instanceof Date)) missing.push('window_start');
  if (!(input.windowEnd instanceof Date)) missing.push('window_end');
  if (
    input.windowStart instanceof Date &&
    input.windowEnd instanceof Date &&
    input.windowEnd.getTime() <= input.windowStart.getTime()
  ) {
    missing.push('window_order');
  }
  if (typeof input.waitlistEnabled !== 'boolean') missing.push('waitlist');
  // No durable hold-expiry job exists (BPA-DURABLE-PROCESS): holds are refused.
  if (input.holdMinutes !== 0) missing.push('hold_minutes');
  return missing;
}

export type PlacementVerdict = 'registered' | 'waitlisted' | 'refused';

/** FR-007/FR-010: capacity is consumed per participant, never by count arithmetic. */
export function placementFor(input: {
  capacity: number;
  consumedUnits: number;
  requestedUnits: number;
  waitlistEnabled: boolean;
}): PlacementVerdict {
  if (input.consumedUnits + input.requestedUnits <= input.capacity) {
    return 'registered';
  }
  return input.waitlistEnabled ? 'waitlisted' : 'refused';
}

export type ReplayVerdict = 'new' | 'replay' | 'conflict';

/** A replayed intent returns the original receipt; different content is a 409. */
export function replayVerdict(
  existing: { request_digest: string } | null,
  digest: string,
): ReplayVerdict {
  if (!existing) return 'new';
  return existing.request_digest === digest ? 'replay' : 'conflict';
}

export interface GuestInput {
  display_name: string;
  adult_attested: boolean;
  consent_ref: string;
  safeguarding_ref?: string;
}

export interface GuestIdentityPolicy {
  version: string;
}

export type GuestVerdict =
  | { ok: true }
  | {
      ok: false;
      code:
        | 'guest_policy_undecided'
        | 'guest_minor_refused'
        | 'guest_consent_missing';
    };

/** FR-010: each guest is an individual record with minimum identity and evidence. */
export function guestVerdict(
  guests: readonly GuestInput[],
  policy: GuestIdentityPolicy | null,
): GuestVerdict {
  if (guests.length === 0) return { ok: true };
  if (!policy) return { ok: false, code: 'guest_policy_undecided' };
  if (guests.some((guest) => guest.adult_attested !== true)) {
    return { ok: false, code: 'guest_minor_refused' };
  }
  if (guests.some((guest) => !guest.consent_ref)) {
    return { ok: false, code: 'guest_consent_missing' };
  }
  return { ok: true };
}

export type AttendanceDecision = 'ATTENDED' | 'NO_SHOW';

export type AttendanceVerdict =
  | { ok: true }
  | {
      ok: false;
      code:
        | 'attendance_evidence_required'
        | 'attendance_evidence_contradicts'
        | 'attendance_event_not_ended'
        | 'attendance_version_stale';
    };

/** FR-009: attendance is a separate decision; registration never implies it. */
export function attendanceVerdict(input: {
  decision: AttendanceDecision;
  hasValidEvidence: boolean;
  eventEnded: boolean;
  expectedVersion: number;
  currentVersion: number;
}): AttendanceVerdict {
  if (input.expectedVersion !== input.currentVersion) {
    return { ok: false, code: 'attendance_version_stale' };
  }
  if (input.decision === 'ATTENDED' && !input.hasValidEvidence) {
    return { ok: false, code: 'attendance_evidence_required' };
  }
  if (input.decision === 'NO_SHOW') {
    if (!input.eventEnded)
      return { ok: false, code: 'attendance_event_not_ended' };
    if (input.hasValidEvidence) {
      return { ok: false, code: 'attendance_evidence_contradicts' };
    }
  }
  return { ok: true };
}

export type FeeClearance = 'CLEARED' | 'NOT_CLEARED' | 'UNKNOWN';

/** FR-011: clearance is read from finance; an unreconciled link is UNKNOWN, never CLEARED. */
export function feeClearanceFrom(
  facts: { cleared: boolean } | null,
): FeeClearance {
  if (!facts || typeof facts.cleared !== 'boolean') return 'UNKNOWN';
  return facts.cleared ? 'CLEARED' : 'NOT_CLEARED';
}

/** FR-011: ordinary staff see only the operational adjustment, never the basis. */
export function accommodationProjection(row: {
  id: string;
  reservation_id: string;
  operational_adjustment: string;
  restricted_basis_id?: string | null;
}): { id: string; reservation_id: string; operational_adjustment: string } {
  return {
    id: row.id,
    reservation_id: row.reservation_id,
    operational_adjustment: row.operational_adjustment,
  };
}
