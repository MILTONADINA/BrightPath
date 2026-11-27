// Microcopy for the feature 46 event editor (spec: UX Content). Every refusal
// the server names is turned into plain words; an unknown code is shown with
// its code so nothing is silently swallowed.

export const CONTRACT_COPY: Record<string, string> = {
  interval_contract:
    'Time: give a start and an end with a time of day in the school time zone, and make sure the time exists.',
  location_contract: "Place: pick a venue or confirm the external place before publishing.",
  policy_contract: 'Registration: choose a registration policy version (capacity and window).',
  provider_session_contract:
    'Virtual session: virtual sessions are not enabled, so remove the session reference.',
};

export const INTERVAL_COPY: Record<string, string> = {
  local_time_missing: 'A start and an end are required.',
  local_time_date_only: 'A date alone is not enough. Add a time of day.',
  local_time_invalid: 'That date or time does not exist on the calendar.',
  local_time_dst_gap:
    'That time does not happen on that day because clocks move forward. Choose another time.',
  local_time_dst_overlap:
    'This time happens twice because clocks change. Choose a time that happens once.',
  local_interval_not_increasing: 'The end must be after the start.',
  timezone_invalid:
    "Your school's time zone is not set. Ask an administrator to set it before publishing.",
  timezone_rule_version_unknown:
    'The server cannot confirm the time-zone rules right now. Try publishing later.',
};

export const CODE_COPY: Record<string, string> = {
  'ALUMNI.EVENT.LOCATION_UNVALIDATED': 'That place could not be confirmed. Pick a school venue that the school registry knows.',
  'ALUMNI.EVENT.PROVIDER_SESSION_DISABLED': 'Virtual sessions are not enabled for your school.',
  'ALUMNI.EVENT.POLICY_REQUIRED': 'That registration policy version was not found for this school.',
  'ALUMNI.EVENT.POLICY_VALUES_INVALID': 'The registration policy values were refused.',
  'ALUMNI.EVENT.FEE_OBLIGATION_UNRESOLVED':
    'That fee obligation was not found in the finance ledger for this school.',
  'ALUMNI.EVENT.FIELD_FORBIDDEN': 'A field that events may not carry was refused.',
  'ALUMNI.EVENT.PUBLICATION_REFUSED': 'Publication was refused.',
  'ALUMNI.EVENT.VERSION_STALE': 'Someone saved a newer version of this event.',
  'ALUMNI.EVENT.POLICY_VERSION_STALE': 'Someone saved a newer version of this policy.',
  'ALUMNI.EVENT.NOT_FOUND': 'This event was not found.',
};

export const POLICY_FIELD_COPY: Record<string, string> = {
  capacity: 'Capacity must be a whole number of at least 1.',
  window_start: 'The registration window needs an opening time.',
  window_end: 'The registration window needs a closing time.',
  window_order: 'The registration window must close after it opens.',
  waitlist: 'Say whether a waiting list is used.',
  hold_minutes: 'Held places are not available yet.',
};

export const STATE_COPY = {
  offline:
    'You are offline. Alumni events need a connection; nothing is saved or kept on this device.',
  indeterminate:
    'We could not confirm whether the last change was saved. Use "Check status" to ask the server; it will not make a second copy.',
  denied: 'You do not have permission to manage alumni events.',
  disabled: 'Alumni events are not enabled for your school.',
  notFound: 'This event was not found.',
  rateLimited: 'Too many requests. Wait a moment, then try again.',
  intentReused:
    'This change was already used for different content. Review the form; your next save will be a new change.',
  loadError: 'The event could not be loaded. This is an error, not an empty event.',
  noSchool: 'Choose a single school before creating an alumni event.',
  audience:
    'The server works out who can see this event from graduation records and each person\'s consent. Nothing here chooses recipients, and there is no "all alumni" option.',
  audienceUnavailable:
    'A count of eligible alumni is not available yet. It will be computed by the server, never chosen here.',
  providerSession:
    'Virtual sessions are not enabled. There is no meeting link or password field; a virtual session can only ever be a separate provider reference.',
  feeObligation:
    'Link an existing fee obligation by its reference. The event never stores whether anyone has paid.',
  externalPlace:
    'External places cannot be confirmed yet. Only school venues can be used.',
} as const;

export function contractLines(missing: string[]): string[] {
  return missing.map((key) => CONTRACT_COPY[key] ?? `Missing: ${key}`);
}

export function intervalLine(code: string | null): string | null {
  if (!code) return null;
  return INTERVAL_COPY[code] ?? `Time refused (${code}).`;
}

export function codeLine(code: string | null, fallback: string): string {
  if (!code) return fallback;
  return CODE_COPY[code] ?? `${fallback} (${code})`;
}
