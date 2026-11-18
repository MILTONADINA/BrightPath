/**
 * BPB-LMS-OFFLINE-EXPERIENCE D2 - SMS notice and USSD grade-access verdicts
 * (FR-007). Pure: no I/O, no provider call.
 *
 * Each channel is separately authorized: a consented SMS may only announce
 * that an assignment exists; USSD grade access is its own identity,
 * disclosure, provider and session-security candidate. Enabling one never
 * enables the other. In release 1 no SMS or USSD provider exists
 * (OWNER-PROVIDER-001 option A: email only), so both deny.
 */
import type {
  LmsChannel,
  LmsOfflineProfile,
} from './graph-lms-offline-experience-policy-helper';

export interface ChannelGrantFacts {
  readonly channel: LmsChannel;
  readonly identityBindingRef: string | null;
  readonly disclosureClass: string | null;
  readonly providerRef: string | null;
  readonly consentRef: string | null;
  readonly revoked: boolean;
}

export type ChannelRefusal =
  | 'provider_not_in_profile'
  | 'grant_missing'
  | 'grant_revoked'
  | 'identity_unbound'
  | 'consent_missing'
  | 'disclosure_not_authorized'
  | 'provider_mismatch';

/** The only SMS payload shape: a template key, no score, answer or free text. */
export interface SmsAssignmentNoticePayload {
  readonly templateKey: 'lms.sms.assignment_notice.v1';
  readonly variables: Readonly<Record<string, never>>;
}

export const SMS_ASSIGNMENT_NOTICE_PAYLOAD: SmsAssignmentNoticePayload = {
  templateKey: 'lms.sms.assignment_notice.v1',
  variables: {},
};

/** The disclosure class a USSD grade grant must carry (separate approval). */
export const USSD_GRADE_DISCLOSURE_CLASS = 'grades';

const filled = (v: string | null): boolean =>
  typeof v === 'string' && v.trim() !== '';

/**
 * The refusal for a channel use, or null when allowed. The grant must be for
 * this exact channel: an SMS grant never answers a USSD grade request.
 */
export function channelRefusal(
  channel: LmsChannel,
  profile: LmsOfflineProfile,
  grant: ChannelGrantFacts | null,
): ChannelRefusal | null {
  const provider = profile.channelProviders[channel];
  if (!filled(provider)) return 'provider_not_in_profile';
  if (!grant || grant.channel !== channel) return 'grant_missing';
  if (grant.revoked) return 'grant_revoked';
  if (!filled(grant.identityBindingRef)) return 'identity_unbound';
  if (grant.providerRef !== provider) return 'provider_mismatch';
  if (channel === 'sms_assignment_notice') {
    return filled(grant.consentRef) ? null : 'consent_missing';
  }
  return grant.disclosureClass === USSD_GRADE_DISCLOSURE_CLASS
    ? null
    : 'disclosure_not_authorized';
}

/**
 * True when an outbound SMS payload carries anything beyond the bare notice
 * template (scores, answers, titles or other free text).
 */
export function smsPayloadLeaks(payload: unknown): boolean {
  if (payload === null || typeof payload !== 'object') return true;
  const p = payload as Record<string, unknown>;
  const keys = Object.keys(p).sort();
  if (keys.join(',') !== 'templateKey,variables') return true;
  if (p.templateKey !== SMS_ASSIGNMENT_NOTICE_PAYLOAD.templateKey) return true;
  const vars = p.variables;
  return (
    vars === null ||
    typeof vars !== 'object' ||
    Object.keys(vars as object).length > 0
  );
}
