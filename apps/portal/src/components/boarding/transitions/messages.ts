/**
 * Registered boarding copy (feature 06, "UX Content, Design System &
 * Accessibility"). Strings are keyed by id so later locales add translations
 * without code changes. Plain language, one idea per message, no internal codes
 * in the sentence (a code is shown only as a support reference).
 */

export const BOARDING_COPY = {
  leaveApprovedNotDeparted: 'Leave is approved. The learner has not been recorded as departed.',
  leaveRejected: 'Leave is rejected. The reason is kept with the decision.',
  leaveRequestRecorded:
    'The request is recorded. It grants no leave until an approver decides.',
  reviewRecorded:
    'The review is recorded and the earlier decision is kept. The leave now waits for a fresh decision.',
  handoverRefused:
    "We can't confirm this person may collect the learner. Follow your school's safety procedure.",
  custodyChanged: 'Custody details changed since this request. Review it again before deciding.',
  overdueLabel: 'Overdue, not arrived',
  overdueReturn:
    "Overdue, not arrived. Follow your school's procedure to confirm where the learner is.",
  physicalProcedure:
    'This app supports, and does not replace, your physical safeguarding procedure.',
  onlineOnly: "You're offline. Nothing was saved. Reconnect and try again.",
  notConfirmed:
    'We did not get a confirmation, so this may or may not have been saved. Retry to send the same request again; it will not be recorded twice.',
  indeterminate:
    'An earlier attempt did not finish recording. Reload the leave to check what was saved, then start again if it is missing.',
  denied: "You can't open this, or it doesn't exist.",
  unavailable: "This action isn't available for your school yet.",
  loadFailed: "We couldn't load this. Check your connection and try again.",
  departureRecorded: 'Departure is recorded.',
  handoverRecorded: 'Handover is recorded.',
  returnRecorded: 'Return is recorded. The learner is recorded as arrived.',
  resolutionRecorded: 'The resolution is recorded. Both observations are kept.',
  welfareRecorded: 'The support event is recorded.',
  nothingToReconcile: 'Nothing to reconcile',
} as const;

/** Copy for a definitive refusal code. Unknown codes get a safe generic sentence. */
const REFUSAL_COPY: Record<string, string> = {
  CUSTODY_CHANGED: BOARDING_COPY.custodyChanged,
  CUSTODY_REVIEW_REQUIRED:
    'Custody details need a fresh human review before this leave can be decided.',
  POLICY_REVIEW_REQUIRED:
    'The leave policy changed since this request. Review it again before deciding.',
  RECIPIENT_NOT_AUTHORIZED: BOARDING_COPY.handoverRefused,
  DISPUTED: BOARDING_COPY.handoverRefused,
  SEPARATION_OF_DUTIES:
    'The person recording a handover cannot be the recipient. Ask another staff member to record it.',
  TRANSITION_OUT_OF_ORDER:
    "This step is out of order for this leave. Both records are kept for review. Check the leave's current state.",
  ALREADY_DEPARTED: 'A departure is already recorded for this leave.',
  ALREADY_HANDED_OVER: 'A handover is already recorded for this leave.',
  ALREADY_RETURNED: 'A return is already recorded for this leave.',
  INTENT_CONFLICT:
    'This attempt was already used with different details. Start again with the details you want.',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST:
    'This attempt was already used with different details. Start again with the details you want.',
  STALE_VERSION: 'This changed since you opened it. Reload and review it again.',
  'BOARDING.RECONCILIATION.STALE_VERSION': 'This changed since you opened it. Reload and review it again.',
  'BOARDING.RECONCILIATION.ALREADY_RESOLVED': 'This item is already resolved. Reload to see its current state.',
  'BOARDING.RECONCILIATION.CONFLICTED_RESOLVER':
    'You recorded one of these observations, so you cannot resolve it. Ask another staff member.',
  CONFLICTED_REVIEWER:
    "You made the original decision, so you can't decide this appeal or correction. Ask another approver.",
  NOT_REVIEWABLE: 'This leave is not in a state that can be appealed or corrected.',
  NO_DECISION_RECORD: 'No decision is recorded for this leave yet, so there is nothing to review.',
  VALIDATION_ERROR: 'Some details are missing or not valid. Check the form and try again.',
  BAD_REQUEST: 'Some details are missing or not valid. Check the form and try again.',
  TOO_MANY_REQUESTS: 'Too many attempts in a short time. Wait a moment and try again.',
};

export function refusalCopy(code: string | null): string {
  if (code && REFUSAL_COPY[code]) return REFUSAL_COPY[code];
  return "This wasn't saved. Check the details and try again.";
}

/** Codes that require the person to follow the human safety procedure. */
export const SAFETY_PROCEDURE_CODES = new Set(['RECIPIENT_NOT_AUTHORIZED', 'DISPUTED']);
