/**
 * Admissions message catalogue (feature 04, "UX Content" registered copy).
 * English is the only draft-profile locale (OWNER-UX-001); every visible string
 * is keyed here so later locales add translations without code changes.
 */
export const ADMISSIONS_MESSAGES = {
  onlineOnly: "You're offline. Nothing was saved. Reconnect and try again.",
  onlineNotice: 'Admissions work online only. Nothing on this page is saved on this device.',
  loading: 'Loading…',
  emptyApplications: 'No applications',
  emptyLeads: 'No leads',
  emptyFollowUps: 'No follow-up has been recorded for this lead.',
  loadFailed: "We couldn't load this page. Check your connection and try again.",
  retry: 'Retry',
  denied: "You don't have access to this, or it is not enabled for your school yet.",
  noSchool: 'Your account has no school selected, so admissions cannot be shown.',
  notConfirmed:
    'Not confirmed. We did not get an answer, so this may or may not have been saved. Retry sends the same request and cannot save it twice.',
  retrySame: 'Retry the same request',
  discard: 'Discard',
  unconfirmedPending: 'Retry or discard the unconfirmed request before starting a new one.',
  saved: 'Saved.',
  evidenceChanged: 'Evidence changed since review',
  evidenceChangedLong:
    'The evidence changed after the last review. Open the current packet and review again.',
  staleEvidence: 'The evidence changed after your review. Open the current packet and review again.',
  staleCapacity:
    'This place was just taken. The application stays in review. Choose another programme or cohort if allowed.',
  staleBase:
    'Someone changed this record after you opened it. Reload to see the current version, then try again.',
  conflictDeclared:
    "You declared a conflict, so you can't decide this application. Another reviewer will be assigned.",
  reviewerConflicted:
    'You have a conflict with this appeal, so you cannot resolve it. Another reviewer must resolve it.',
  reasonsRequired: 'Give at least one reason.',
  reasonRequired: 'Give a reason.',
  scoreEvidenceOnly: 'Score (evidence only — never the basis of a decision)',
  duplicateWarning:
    'This application may share a contact with another record. Nothing is merged automatically; check it by hand.',
  offerStatus: 'Offered. Not enrolled. Enrolment is a separate step.',
  offerExpired:
    "This offer has expired under the school's deadline. Contact the school office to ask about correction or appeal.",
  pendingNotAdmitted: 'Pending, not admitted',
  acceptedNotEnrolled: 'Offer accepted. Not enrolled. Enrolment is a separate step.',
  notificationFailed:
    "The decision is saved. We couldn't deliver the message to this contact. You can retry the message without changing the decision.",
  noTimezone: 'School timezone not returned by the server',
  responseAuthority:
    'Record a response only when the applicant or their authorized representative gave it to you under your school’s configured authority.',
  respondentNotAuthorized: 'You are not authorized to record this response for the applicant.',
  withdrawNotAuthority: 'Only the applicant or their authorized representative can withdraw this application.',
  capacityExhausted: 'No place is left for this programme and period.',
  capacityNotConfigured: 'Capacity is not configured for this programme and period.',
  optedOut: 'This contact opted out. No further contact may be recorded.',
  wrongRecipient: 'This lead reached the wrong recipient. No further contact may be recorded.',
  ownerInvalid: 'The assigned owner cannot follow up leads in this school.',
  leadNotApproved: 'This lead is not approved for an application yet.',
  leadStateConflict: 'This lead changed after you opened it. Reload and try again.',
  followUpFailed: 'Failed — did not reach the contact',
  followUpReached: 'Reached',
  conversionLineage: 'Converted to one draft application. No account, guardian, payer link or consent was created.',
  intentReused: 'This request was already used for different details. Start again.',
  appealNotAutomatic: 'An appeal does not admit or reject anyone by itself; the original decision is kept.',
  genericFailure: "This didn't work. Try again, or contact support if it keeps happening.",
} as const;

export type AdmissionsMessageKey = keyof typeof ADMISSIONS_MESSAGES;

/** Human labels for the closed display vocabulary (status is never colour alone). */
export const DISPLAY_STATE_LABELS: Record<string, string> = {
  NOT_DECIDED: 'Not decided',
  DECIDED_NO_OFFER: 'Decided, no offer',
  PENDING_NOT_ADMITTED: ADMISSIONS_MESSAGES.pendingNotAdmitted,
  OFFER_EXPIRED: 'Offer expired',
  OFFER_ACCEPTED_NOT_ENROLLED: 'Offer accepted, not enrolled',
  DECLINED: 'Declined',
  WITHDRAWN: 'Withdrawn',
};

export function displayStateLabel(value: string): string {
  return DISPLAY_STATE_LABELS[value] ?? value;
}

/** Format a server instant for display without inventing a timezone. */
export function formatInstant(value: string | null | undefined, timeZone?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  // dateStyle/timeStyle cannot be combined with timeZoneName (ECMA-402); name the
  // zone so a device clock is never presented as the school's zone.
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

/** A school-local calendar date stays a calendar date (no device-clock shift). */
export function formatLocalDate(value: string | null | undefined): string {
  if (!value) return '—';
  return value.slice(0, 10);
}
