/**
 * FR-003 (`BP-JOURNEY-RESEARCH-001`, `BP-JOURNEY-RESEARCH-AC-001`, US-11.1).
 *
 * Product research tests real teacher, guardian, learner and administrator
 * workflows with consent-safe, de-identified observations and recorded
 * failures. Evidence that contradicts the reviewed specification must change
 * the specification and acceptance criteria BEFORE any UI behaviour changes.
 *
 * NON-ACTIVATING: journey studies are repository evidence validated in CI; no
 * write endpoint exists. Pure decision function, default answer "not valid".
 */
import {
  asRecord,
  freezeReasons,
  isNonEmptyString,
  parseIsoInstant,
  type UnknownRecord,
} from './evidence-shape.helper';

export const JOURNEY_KINDS = [
  'TEACHER',
  'GUARDIAN',
  'LEARNER',
  'ADMINISTRATOR',
] as const;
export type JourneyKind = (typeof JOURNEY_KINDS)[number];

export function isJourneyKind(value: unknown): value is JourneyKind {
  return (
    typeof value === 'string' &&
    (JOURNEY_KINDS as readonly string[]).includes(value)
  );
}

export const JOURNEY_SPEC_CHANGE_KINDS = [
  'SPECIFICATION',
  'ACCEPTANCE_CRITERION',
] as const;
export type JourneySpecChangeKind = (typeof JOURNEY_SPEC_CHANGE_KINDS)[number];

export interface JourneySpecChange {
  readonly ref: string;
  readonly kind: JourneySpecChangeKind;
  /** When the specification/AC change was reviewed and accepted. */
  readonly reviewed_at: string;
}

export interface JourneyUiChange {
  readonly ref: string;
  readonly changed_at: string;
}

export interface JourneyObservation {
  readonly id: string;
  /** Pseudonymous participant code, for example `T07` or `G-12`. */
  readonly participant_ref: string;
  readonly text: string;
  readonly contradicts_specification: boolean;
  /** Required when `contradicts_specification`; must be in triggered_spec_changes. */
  readonly spec_change_ref?: string | null;
  /** Accepted only after the linked specification/AC change was reviewed. */
  readonly ui_change?: JourneyUiChange | null;
}

export interface JourneyFailure {
  readonly observation_id: string;
  readonly description: string;
  readonly recovered: boolean;
}

export interface JourneyStudy {
  readonly journey: JourneyKind;
  readonly observations: readonly JourneyObservation[];
  readonly failures: readonly JourneyFailure[];
  readonly consent_ref: string;
  readonly triggered_spec_changes: readonly JourneySpecChange[];
}

export type JourneyStudyRefusal =
  | 'STUDY_NOT_AN_OBJECT'
  | 'JOURNEY_UNKNOWN'
  | 'CONSENT_REF_MISSING'
  | 'OBSERVATIONS_MISSING'
  | 'OBSERVATION_MALFORMED'
  | 'OBSERVATION_ID_DUPLICATE'
  | 'PARTICIPANT_NOT_PSEUDONYMOUS'
  | 'IDENTIFYING_FIELD_PRESENT'
  | 'EMAIL_SHAPED_VALUE'
  | 'PHONE_SHAPED_VALUE'
  | 'NAME_SHAPED_VALUE'
  | 'FAILURES_NOT_RECORDED'
  | 'FAILURE_MALFORMED'
  | 'FAILURE_REFERENCES_UNKNOWN_OBSERVATION'
  | 'SPEC_CHANGES_MALFORMED'
  | 'CONTRADICTION_WITHOUT_SPEC_CHANGE'
  | 'SPEC_CHANGE_REF_UNKNOWN'
  | 'UI_CHANGE_BEFORE_SPEC_CHANGE'
  | 'UI_CHANGE_MALFORMED';

export interface JourneyStudyVerdict {
  readonly valid: boolean;
  readonly reasons: readonly JourneyStudyRefusal[];
}

/** Field names that would carry direct identifiers; never allowed. */
const IDENTIFYING_FIELD_NAMES: readonly string[] = Object.freeze([
  'name',
  'full_name',
  'first_name',
  'last_name',
  'participant_name',
  'phone',
  'phone_number',
  'msisdn',
  'email',
  'email_address',
  'national_id',
  'address',
]);

const PSEUDONYM_PATTERN = /^[A-Z]{1,4}-?\d{1,6}$/;
// Unanchored test with the same accept set as /[^\s@]+@[^\s@]+\.[^\s@]+/:
// one local character before `@` suffices, and the domain's first dot after
// its first character is the only split tried, so it runs in linear time
// (SEC-F21 sibling, CWE-1333).
export const EMAIL_PATTERN = /[^\s@]@[^\s@][^\s@.]*\.[^\s@]/;
/**
 * Nine or more digits, optionally `+`-prefixed and space/dash/dot separated
 * (shortest African national significant numbers plus trunk prefix). Eight
 * digits are allowed so an ISO date such as 2026-11-12 is not flagged.
 */
const PHONE_PATTERN = /(?:\+|\b)\d(?:[\s.\-()]*\d){8,}/;
/**
 * Conservative name heuristic: an honorific or "named"/"called" followed by a
 * capitalised word in any script. Free text cannot be proven name-free; the
 * pseudonymous `participant_ref` is the structural control and this pattern
 * is defence in depth.
 */
const NAME_PATTERN =
  /(?:\b(?:Mr|Mrs|Ms|Miss|Dr|Mwalimu|Madam|Mama|Baba|Teacher)\.?\s+\p{Lu}\p{L}+)|(?:\b(?:named|called|name is)\s+\p{Lu}\p{L}+)/u;

function scanText(value: unknown, reasons: JourneyStudyRefusal[]): void {
  if (typeof value !== 'string') return;
  if (EMAIL_PATTERN.test(value)) reasons.push('EMAIL_SHAPED_VALUE');
  if (PHONE_PATTERN.test(value)) reasons.push('PHONE_SHAPED_VALUE');
  if (NAME_PATTERN.test(value)) reasons.push('NAME_SHAPED_VALUE');
}

function scanIdentifyingFields(
  entry: UnknownRecord,
  reasons: JourneyStudyRefusal[],
): void {
  if (Object.keys(entry).some((key) => IDENTIFYING_FIELD_NAMES.includes(key))) {
    reasons.push('IDENTIFYING_FIELD_PRESENT');
  }
}

function readSpecChanges(
  value: unknown,
  reasons: JourneyStudyRefusal[],
): ReadonlyMap<string, number> {
  const reviewed = new Map<string, number>();
  if (!Array.isArray(value)) {
    reasons.push('SPEC_CHANGES_MALFORMED');
    return reviewed;
  }
  for (const item of value) {
    const change = asRecord(item);
    const at = change ? parseIsoInstant(change.reviewed_at) : null;
    if (
      !change ||
      !isNonEmptyString(change.ref) ||
      !(JOURNEY_SPEC_CHANGE_KINDS as readonly unknown[]).includes(
        change.kind,
      ) ||
      at === null
    ) {
      reasons.push('SPEC_CHANGES_MALFORMED');
      continue;
    }
    reviewed.set(change.ref, at);
  }
  return reviewed;
}

function checkContradiction(
  observation: UnknownRecord,
  specChanges: ReadonlyMap<string, number>,
  reasons: JourneyStudyRefusal[],
): void {
  const uiChange = observation.ui_change;
  const hasUiChange = uiChange !== undefined && uiChange !== null;
  const specRef = observation.spec_change_ref;
  const reviewedAt = isNonEmptyString(specRef)
    ? specChanges.get(specRef)
    : undefined;

  if (observation.contradicts_specification === true) {
    if (!isNonEmptyString(specRef)) {
      reasons.push(
        hasUiChange
          ? 'UI_CHANGE_BEFORE_SPEC_CHANGE'
          : 'CONTRADICTION_WITHOUT_SPEC_CHANGE',
      );
      return;
    }
    if (reviewedAt === undefined) {
      reasons.push('SPEC_CHANGE_REF_UNKNOWN');
      if (hasUiChange) reasons.push('UI_CHANGE_BEFORE_SPEC_CHANGE');
      return;
    }
  }
  if (!hasUiChange) return;
  const ui = asRecord(uiChange);
  const changedAt = ui ? parseIsoInstant(ui.changed_at) : null;
  if (!ui || !isNonEmptyString(ui.ref) || changedAt === null) {
    reasons.push('UI_CHANGE_MALFORMED');
    return;
  }
  if (reviewedAt !== undefined && changedAt < reviewedAt) {
    reasons.push('UI_CHANGE_BEFORE_SPEC_CHANGE');
  }
}

function checkObservations(
  value: unknown,
  specChanges: ReadonlyMap<string, number>,
  reasons: JourneyStudyRefusal[],
): ReadonlySet<string> {
  const ids = new Set<string>();
  if (!Array.isArray(value) || value.length === 0) {
    reasons.push('OBSERVATIONS_MISSING');
    return ids;
  }
  for (const item of value) {
    const observation = asRecord(item);
    if (
      !observation ||
      !isNonEmptyString(observation.id) ||
      !isNonEmptyString(observation.text) ||
      typeof observation.contradicts_specification !== 'boolean'
    ) {
      reasons.push('OBSERVATION_MALFORMED');
      continue;
    }
    if (ids.has(observation.id)) reasons.push('OBSERVATION_ID_DUPLICATE');
    ids.add(observation.id);
    if (
      typeof observation.participant_ref !== 'string' ||
      !PSEUDONYM_PATTERN.test(observation.participant_ref)
    ) {
      reasons.push('PARTICIPANT_NOT_PSEUDONYMOUS');
    }
    scanIdentifyingFields(observation, reasons);
    scanText(observation.text, reasons);
    checkContradiction(observation, specChanges, reasons);
  }
  return ids;
}

function checkFailures(
  value: unknown,
  observationIds: ReadonlySet<string>,
  reasons: JourneyStudyRefusal[],
): void {
  // Failures must be recorded as a list; an honest empty list is allowed.
  if (!Array.isArray(value)) {
    reasons.push('FAILURES_NOT_RECORDED');
    return;
  }
  for (const item of value) {
    const failure = asRecord(item);
    if (
      !failure ||
      !isNonEmptyString(failure.observation_id) ||
      !isNonEmptyString(failure.description) ||
      typeof failure.recovered !== 'boolean'
    ) {
      reasons.push('FAILURE_MALFORMED');
      continue;
    }
    if (!observationIds.has(failure.observation_id)) {
      reasons.push('FAILURE_REFERENCES_UNKNOWN_OBSERVATION');
    }
    scanIdentifyingFields(failure, reasons);
    scanText(failure.description, reasons);
  }
}

export function validateJourneyStudy(study: unknown): JourneyStudyVerdict {
  const reasons: JourneyStudyRefusal[] = [];
  const input = asRecord(study);
  if (!input) {
    return Object.freeze({
      valid: false,
      reasons: freezeReasons<JourneyStudyRefusal>(['STUDY_NOT_AN_OBJECT']),
    });
  }
  if (!isJourneyKind(input.journey)) reasons.push('JOURNEY_UNKNOWN');
  if (!isNonEmptyString(input.consent_ref)) reasons.push('CONSENT_REF_MISSING');
  const specChanges = readSpecChanges(input.triggered_spec_changes, reasons);
  const ids = checkObservations(input.observations, specChanges, reasons);
  checkFailures(input.failures, ids, reasons);

  const frozen = freezeReasons(reasons);
  return Object.freeze({ valid: frozen.length === 0, reasons: frozen });
}
