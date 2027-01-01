/**
 * features/feature-09. Plain-language messages for backend error codes. Screens
 * discriminate by code (never by HTTP status) and never show raw codes.
 */

import { errorCode, isNetworkFailure } from '@/lib/api/comm-safety';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

const MESSAGES: Record<string, string> = {
  COMM_CAPABILITY_NOT_GRANTED: 'You do not have permission to do this.',
  'RELEASE.OPERATION.DISABLED': 'This feature is not available for your school.',
  RELEASE_OPERATION_DISABLED: 'This feature is not available for your school.',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'This feature is temporarily unavailable. Try again later.',
  RELEASE_AUTHORITY_UNAVAILABLE: 'This feature is temporarily unavailable. Try again later.',
  MESSAGE_RECIPIENT_UNAVAILABLE: 'This person cannot be messaged.',
  // Moderation
  MODERATION_CASE_UNAVAILABLE: 'This case is not available.',
  MODERATION_CASE_CHANGED: 'This case changed since you read it. Read it again before you decide.',
  MODERATION_REMEDY_TARGET_UNKNOWN: 'That remedy is no longer part of this case. Refresh and try again.',
  MODERATION_STEP_NOT_ALLOWED: 'This step is not allowed at the case’s current stage. Refresh and try again.',
  MODERATION_ACTOR_CONFLICTED: 'This case was passed to another reviewer because of a conflict.',
  MODERATION_REVIEWER_NOT_INDEPENDENT: 'This case was passed to another reviewer because of a conflict.',
  MODERATION_INTENT_REUSED: 'This request was already used for a different action. Please submit again.',
  MODERATION_CONCURRENT_STEP: 'Someone else updated this case at the same time. Refresh and try again.',
  MODERATION_TRIAGE_ACTOR_CANNOT_RESTRICT:
    'You triaged this case, so you cannot also impose the restriction.',
  MODERATION_DECISION_UNAVAILABLE: 'The decision for this case is not available.',
  MODERATION_APPEAL_NOT_SUCCESSFUL: 'Restoration is only possible after a successful appeal.',
  MODERATION_REMEDY_DUPLICATE: 'The same remedy is listed twice. Remove the duplicate.',
  // Emergency
  EMERGENCY_INCIDENT_UNAVAILABLE: 'This incident is not available.',
  EMERGENCY_SCHOOL_UNAVAILABLE: 'This school is not available for emergency alerts.',
  EMERGENCY_STEP_NOT_ALLOWED: 'This step is not allowed at the incident’s current stage.',
  EMERGENCY_CANCELLED: 'This incident was cancelled. No further alerts can be sent.',
  EMERGENCY_REASON_REQUIRED: 'Please give a reason.',
  EMERGENCY_FALLBACK_REQUIRED: 'Please name the manual fallback for people who cannot be reached.',
  EMERGENCY_AFTER_ACTION_REQUIRED: 'Please give the after-action review reference.',
  EMERGENCY_TEMPLATE_NOT_APPROVED: 'This message template has not been approved for emergencies.',
  EMERGENCY_INTENT_REUSED: 'This request was already used for a different action. Please submit again.',
  EMERGENCY_CONCURRENT_STEP: 'Someone else updated this incident at the same time. Refresh and try again.',
  EMERGENCY_STEP_LIMIT: 'This incident has reached its step limit. Use the manual fallback.',
  EMERGENCY_CONFIRMER_NOT_DISTINCT: 'A different person must confirm this alert.',
  // Dispatch
  COMM_DISPATCH_NOT_FOUND: 'This delivery record was not found.',
};

/** Codes that mean "your copy is stale" and need a fresh intent on resubmit. */
export const RENEW_INTENT_CODES: ReadonlySet<string> = new Set([
  'MODERATION_INTENT_REUSED',
  'EMERGENCY_INTENT_REUSED',
]);

/** Codes shown as the moderation conflict banner. */
export const CONFLICT_CODES: ReadonlySet<string> = new Set([
  'MODERATION_ACTOR_CONFLICTED',
  'MODERATION_REVIEWER_NOT_INDEPENDENT',
  'MODERATION_TRIAGE_ACTOR_CANNOT_RESTRICT',
]);

export function plainErrorMessage(error: unknown): string {
  if (isNetworkFailure(error)) {
    return 'You are offline. Nothing was saved.';
  }
  const code = errorCode(error);
  if (code && MESSAGES[code]) return MESSAGES[code];
  return 'Something went wrong. Please try again.';
}

/** INV-VERIFY-191: what a failed save says when the server may have applied it. */
export const SAVE_UNCONFIRMED_MESSAGE =
  'We could not confirm whether this was saved. Try again: the retry sends the same request and cannot apply it twice.';

/**
 * The message for a failed WRITE. A known code keeps its message; no answer,
 * a 408 or a 5xx without a known code is unconfirmed, never "Nothing was
 * saved" (the screens keep the intent for the retry).
 */
export function saveErrorMessage(error: unknown): string {
  const code = errorCode(error);
  if (code && MESSAGES[code]) return MESSAGES[code];
  return isSaveOutcomeUnknown(error) ? SAVE_UNCONFIRMED_MESSAGE : plainErrorMessage(error);
}
