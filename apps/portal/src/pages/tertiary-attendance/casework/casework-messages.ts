/**
 * Message keys for the feature 86 casework panels. English is the only
 * enabled locale at release 1 (OWNER-UX-001); other locales are candidates.
 * Copy is plain language (about grade 8) and never states an academic
 * consequence, a threat or a bare percentage.
 */
import type { CaseworkErrorKind } from '@/lib/api/tertiary-attendance-casework-api';

const EN: Record<string, string> = {
  'state.loading': 'Loading',
  'state.not_enabled.title': 'Not enabled for your institution',
  'state.not_enabled.body': 'This part of BrightPath is not switched on for your institution yet. Ask your administrator if you expect to use it.',
  'state.denied.title': 'You can’t do this here',
  'state.denied.body': 'Your account does not have access to this action. Ask your administrator if you think it should.',
  'state.not_available': 'Not available',
  'state.not_available.body': 'There is nothing you can open here.',
  'state.error.correlation': 'Reference for support: {id}',

  'error.separation_of_duties': 'You can’t decide a request you raised yourself, or one you already decided. Another authorised person must decide it.',
  'error.expired': 'The authority for this exception has run out. Raise a new request if it is still needed.',
  'error.stale': 'Someone changed this record since you opened it. Reload to see the latest version, then try again.',
  'error.conflict': 'This record is no longer in a state that allows this action. Reload to see the latest version.',
  'error.policy_missing': 'Your institution has no approved policy for this yet, so nothing was created.',
  'error.pending_evidence': 'Evidence is still being checked. Try again once the check is complete.',
  'error.idempotency_conflict': 'This request was already sent with different details. Start a new request instead.',
  'error.invalid': 'Some details are missing or not in the right format. Check the form and try again.',
  'error.rate_limited': 'Too many requests in a short time. Wait a minute and try again.',
  'error.network': 'We could not reach BrightPath. Check your connection and try again; nothing is sent while you are offline.',
  'error.unknown': 'Something went wrong. Try again, and contact support if it keeps happening.',

  'notice.title': 'Advisory notices',
  'notice.not_decision': 'A notice is not an academic decision.',
  'notice.preview.title': 'Preview by channel',
  'notice.preview.withheld': '[Attendance figure withheld in preview. It is only sent on a channel your policy marks as signed-in.]',
  'notice.preview.wording': 'Wording {key} in {locale}',
  'notice.wording.attendance_advisory': 'Your attendance record for this course shows the sessions recorded so far. This is not a decision about your exams. If you think a record is wrong, you can ask for a review.',
  'notice.state': 'Notice state: {state}',
  'notice.delivery.state': 'Delivery: {state}',
  'notice.delivery.reason': 'Reason code: {code}',
  'notice.lookup': 'Open an existing notice',
  'notice.withdraw': 'Withdraw notice',
  'notice.correct': 'Issue a correction',
  'notice.issue': 'Issue notice',
  'notice.deliveries.refresh': 'Check delivery status',
  'notice.deliveries.empty': 'No delivery attempts yet.',
  'notice.empty': 'No notice open. Issue one or open an existing notice.',

  'denial.policy_missing': 'There is no approved notice policy. Ask your registrar to approve one.',
  'denial.audience_not_in_policy': 'This recipient type is not allowed by the notice policy.',
  'denial.channel_not_in_policy': 'This channel is not authorised for notices. Use another channel or ask for it to be approved.',
  'denial.wording_not_in_policy': 'This wording is not in the approved policy. Pick an approved wording.',
  'denial.locale_not_in_policy': 'This language is not in the approved policy.',
  'denial.guardian_relationship_absent': 'The guardian link is no longer active, so nothing was sent to a guardian.',
  'denial.preference_withdrawn': 'The recipient has turned off this kind of message. Nothing was sent.',
  'denial.sensitive_on_unauthenticated_channel': 'This channel is not signed-in, so a message with an attendance figure was blocked. Send the plain wording instead.',
  'denial.unknown': 'Delivery was refused. Check the notice policy and recipient details.',

  'excuse.title': 'Absence excuses',
  'excuse.request': 'Record excuse request',
  'excuse.lookup': 'Open an excuse',
  'excuse.outcome': 'Outcome: {outcome}',
  'excuse.outcome_only': 'You see the attendance outcome only. Health details stay with the authorised reviewer.',
  'excuse.evidence.open': 'Review restricted evidence',
  'excuse.evidence.quarantined': 'Quarantined: still being checked. It grants nothing until it is cleared.',
  'excuse.evidence.clean': 'Checked',
  'excuse.evidence.empty': 'No evidence attached.',
  'excuse.decide': 'Record decision',
  'excuse.empty': 'No excuse open. Record a request or open an existing excuse.',

  'exception.title': 'Academic exceptions and appeals',
  'exception.request': 'Request exception',
  'exception.decide': 'Record decision',
  'exception.requester': 'Requested by {id}',
  'exception.approver': 'Decided by {id}',
  'exception.approver.none': 'Not yet decided',
  'exception.expires_in': 'Expires in {time}',
  'exception.expired': 'Expired. This exception no longer gives any authority.',
  'exception.state': 'Exception state: {state}',
  'exception.empty': 'No exception open. Request one or record a decision.',
  'appeal.file': 'File appeal',
  'appeal.decide': 'Record appeal outcome',
  'appeal.status': 'Appeal status: {status}',
  'appeal.open_note': 'While an appeal is open, the decision it targets stays under appeal; it never silently becomes ineligible.',

  'engagement.title': 'Support suggestions',
  'engagement.not_measured': 'Not measured',
  'engagement.not_available': 'Support suggestions are not available. They appear only under an approved, explainable model and purpose.',
  'engagement.note': 'These suggestions only prompt a human conversation. They never decide anything about a learner’s studies.',
  'engagement.model': 'Model {version}, purpose: {purpose}',
  'engagement.cohort': 'Group {key}, {size} learners',
  'engagement.source_complete': 'Source records complete',
  'engagement.source_incomplete': 'Source records incomplete',
  'engagement.withheld': '{count} group(s) withheld and sent for human review.',
  'engagement.contest': 'Contest this',
  'engagement.contest.unavailable': 'Contesting from this screen is not switched on yet. Contact your learner support office.',
  'engagement.contestation': 'Contest status: {state}',
  'engagement.load': 'Show suggestions',
  'engagement.empty': 'Enter an approved model version to look for support suggestions.',
};

export function t(key: string, vars: Record<string, string | number> = {}): string {
  const template = EN[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
}

export function hasMessage(key: string): boolean {
  return key in EN;
}

export function errorMessage(kind: CaseworkErrorKind): string {
  return t(`error.${kind}`);
}

export function denialMessage(code: string | null): string {
  const key = `denial.${code ?? 'unknown'}`;
  return hasMessage(key) ? t(key) : t('denial.unknown');
}
