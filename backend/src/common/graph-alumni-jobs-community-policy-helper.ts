/**
 * BPB-ALUMNI-JOBS-COMMUNITY D2 - pure policy verdicts (features/feature-47).
 *
 * No I/O: no Prisma, no Nest, no clock (callers pass `now`), no network.
 * Services gather tenant- and school-scoped facts and ask this module for the
 * verdict. It enables no route and grants no authority by itself.
 *
 * FR-001 posting visibility, FR-002 no qualification/safety/hiring claim,
 * FR-003 destination shape, FR-004 no CV or application data, FR-005..FR-007
 * send-time dispatch checks, FR-008 forum/gallery binding, FR-009 community
 * link publish gate.
 */
import {
  ALUMNI_PAID_CHANNELS,
  type AlumniCommunicationChannel,
  type AlumniCommunicationPurpose,
  type AlumniFrequencyPeriod,
} from './capabilities/alumni-jobs-community.capabilities';

// ------------------------------------------------------------ FR-002/FR-004

/** FR-004: the platform never collects a CV or application data. */
export const FORBIDDEN_APPLICATION_KEYS = [
  'cv',
  'resume',
  'application',
  'application_status',
] as const;

/** FR-002: nothing asserts qualification, destination safety or a hiring outcome. */
export const FORBIDDEN_CLAIM_KEYS = [
  'qualified',
  'qualification',
  'hiring_outcome',
  'destination_safe',
] as const;

/** US-47.1: a posting never carries a direct-contact list to alumni. */
export const UNSOLICITED_CONTACT_KEYS = [
  'recipient_ids',
  'contact_alumni',
] as const;

export function findForbiddenKeys(
  body: unknown,
  keys: readonly string[],
): string[] {
  if (!body || typeof body !== 'object') return [];
  return keys.filter((key) => Object.prototype.hasOwnProperty.call(body, key));
}

/** FR-002: the only statement a discovery result makes about the viewer or employer. */
export const ALUMNI_JOB_DISCLAIMER =
  'Posted by a verified graduate. BrightPath has not checked this employer.';

// ------------------------------------------------------------------- FR-001

export interface AudienceRule {
  graduation_years: number[];
  programme_ids: string[];
}

export interface ViewerAudience {
  organization_id: string;
  graduation_year: number | null;
  programme_ids: string[];
}

export interface PostingVisibilityFacts {
  organization_id: string;
  poster_verified: boolean;
  moderation_state: string;
  expires_at: Date;
  destination_result: string | null;
  audience: AudienceRule;
}

export type VisibilityRefusal =
  | 'poster_unverified'
  | 'not_moderated'
  | 'expired'
  | 'destination_not_current'
  | 'wrong_scope'
  | 'wrong_audience';

export function audienceMatches(
  rule: AudienceRule,
  viewer: ViewerAudience,
): boolean {
  const byYear =
    viewer.graduation_year !== null &&
    rule.graduation_years.includes(viewer.graduation_year);
  const byProgramme = rule.programme_ids.some((id) =>
    viewer.programme_ids.includes(id),
  );
  return byYear || byProgramme;
}

export function postingVisibility(
  posting: PostingVisibilityFacts,
  viewer: ViewerAudience,
  now: Date,
): { visible: true } | { visible: false; reason: VisibilityRefusal } {
  if (posting.organization_id !== viewer.organization_id)
    return { visible: false, reason: 'wrong_scope' };
  if (!posting.poster_verified)
    return { visible: false, reason: 'poster_unverified' };
  if (posting.moderation_state !== 'APPROVED')
    return { visible: false, reason: 'not_moderated' };
  if (posting.expires_at.getTime() <= now.getTime())
    return { visible: false, reason: 'expired' };
  if (posting.destination_result !== 'VALID')
    return { visible: false, reason: 'destination_not_current' };
  if (!audienceMatches(posting.audience, viewer))
    return { visible: false, reason: 'wrong_audience' };
  return { visible: true };
}

/** Spec Data Ownership: a poster cannot moderate their own posting. */
export function canModerate(
  posterUserId: string,
  moderatorUserId: string,
): boolean {
  return posterUserId !== moderatorUserId;
}

export const MODERATION_DECISIONS = [
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
] as const;
export type ModerationDecision = (typeof MODERATION_DECISIONS)[number];

// ------------------------------------------------------------------- FR-003

export interface DestinationShape {
  normalized_url: string;
  scheme: 'https';
  host: string;
}

export type DestinationRefusal =
  | 'malformed'
  | 'not_https'
  | 'credentials_in_url'
  | 'host_denied'
  | 'host_not_allowed'
  | 'policy_not_configured';

export interface DestinationHostPolicy {
  allow_hosts: string[];
  deny_hosts: string[];
}

function hostMatches(host: string, entry: string): boolean {
  const h = host.toLowerCase();
  const e = entry.toLowerCase();
  return h === e || h.endsWith(`.${e}`);
}

/** Shape and host-policy checks; the DNS/SSRF check runs in the I/O helper. */
export function destinationShape(
  raw: string,
  policy: DestinationHostPolicy | null,
):
  | { ok: true; value: DestinationShape }
  | { ok: false; reason: DestinationRefusal } {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (url.protocol !== 'https:') return { ok: false, reason: 'not_https' };
  if (url.username || url.password)
    return { ok: false, reason: 'credentials_in_url' };
  // LB-07: host allow/deny lists are school policy; none configured means refuse.
  if (!policy) return { ok: false, reason: 'policy_not_configured' };
  const host = url.hostname.toLowerCase();
  if (policy.deny_hosts.some((d) => hostMatches(host, d)))
    return { ok: false, reason: 'host_denied' };
  if (!policy.allow_hosts.some((a) => hostMatches(host, a)))
    return { ok: false, reason: 'host_not_allowed' };
  url.hash = '';
  return {
    ok: true,
    value: { normalized_url: url.toString(), scheme: 'https', host },
  };
}

/** FR-003 / US-47.2: reviewed hand-off notice (versioned text, spec microcopy). */
export const ALUMNI_HANDOFF_NOTICE = {
  version: '2026-10-09.1',
  text:
    "You are leaving BrightPath. The employer's site has its own privacy rules. " +
    'BrightPath does not collect your CV or track your application.',
  external_identity_boundary:
    'The destination site is run by the employer, not by BrightPath or the school.',
  data_boundary:
    'BrightPath sends no CV, profile or application data to the destination.',
  employer_access_boundary:
    'The employer receives nothing from BrightPath about you; anything you share is on their site.',
} as const;

/** Hand-off tokens are single-use and short-lived (spec Abuse controls). */
export const HANDOFF_TOKEN_TTL_SECONDS = 120;

// ------------------------------------------------------------- FR-005..007

export interface ConsentFacts {
  purpose: AlumniCommunicationPurpose;
  channel: AlumniCommunicationChannel;
  max_per_period: number;
  period: AlumniFrequencyPeriod;
  withdrawn_at: Date | null;
}

export interface QuietHoursFacts {
  timezone: string;
  start_minute: number;
  end_minute: number;
}

export interface DispatchFacts {
  purpose: AlumniCommunicationPurpose;
  channel: AlumniCommunicationChannel;
  urgent: boolean;
  /** Consent for exactly this (alumnus, purpose, channel), or null. */
  consent: ConsentFacts | null;
  /** Messages already sent under this consent in the current period. */
  sent_in_period: number;
  content_approved: boolean;
  emergency_authorized: boolean;
  quiet_hours: QuietHoursFacts | null;
  cost_approval_current: boolean;
  provider_approved: boolean;
}

export type DispatchDropReason =
  | 'consent_missing'
  | 'consent_withdrawn'
  | 'purpose_mismatch'
  | 'frequency_cap'
  | 'content_not_approved'
  | 'urgent_without_emergency'
  | 'quiet_hours'
  | 'quiet_hours_not_configured'
  | 'cost_approval_missing'
  | 'provider_not_approved';

/** School-local minute of day; uses the school zone, never the server zone. */
export function localMinuteOfDay(now: Date, timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return hour * 60 + minute;
}

export function inQuietHours(policy: QuietHoursFacts, now: Date): boolean {
  const m = localMinuteOfDay(now, policy.timezone);
  if (policy.start_minute === policy.end_minute) return false;
  return policy.start_minute < policy.end_minute
    ? m >= policy.start_minute && m < policy.end_minute
    : m >= policy.start_minute || m < policy.end_minute;
}

/**
 * Send-time re-check (FR-005, FR-006, FR-007). The order is fixed so the
 * dropped reason is deterministic; every check is independent, so an opt-in
 * to one purpose never satisfies another.
 */
export function dispatchVerdict(
  facts: DispatchFacts,
  now: Date,
): { send: true } | { send: false; reason: DispatchDropReason } {
  if (
    facts.urgent &&
    (facts.purpose !== 'EMERGENCY' || !facts.emergency_authorized)
  )
    return { send: false, reason: 'urgent_without_emergency' };
  if (facts.purpose === 'EMERGENCY' && !facts.emergency_authorized)
    return { send: false, reason: 'urgent_without_emergency' };
  if (!facts.consent) return { send: false, reason: 'consent_missing' };
  if (
    facts.consent.purpose !== facts.purpose ||
    facts.consent.channel !== facts.channel
  )
    return { send: false, reason: 'purpose_mismatch' };
  if (facts.consent.withdrawn_at)
    return { send: false, reason: 'consent_withdrawn' };
  if (facts.sent_in_period >= facts.consent.max_per_period)
    return { send: false, reason: 'frequency_cap' };
  if (facts.purpose === 'NEWSLETTER' && !facts.content_approved)
    return { send: false, reason: 'content_not_approved' };
  if (facts.purpose !== 'EMERGENCY') {
    if (!facts.quiet_hours)
      return { send: false, reason: 'quiet_hours_not_configured' };
    if (inQuietHours(facts.quiet_hours, now))
      return { send: false, reason: 'quiet_hours' };
  }
  if (
    ALUMNI_PAID_CHANNELS.includes(facts.channel) &&
    !facts.cost_approval_current
  )
    return { send: false, reason: 'cost_approval_missing' };
  if (!facts.provider_approved)
    return { send: false, reason: 'provider_not_approved' };
  return { send: true };
}

/** Start of the current frequency period in UTC (caps count server commits). */
export function periodStart(period: AlumniFrequencyPeriod, now: Date): Date {
  const d = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  if (period === 'WEEK') {
    const dow = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - dow);
    return d;
  }
  if (period === 'MONTH')
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  const q = Math.floor(d.getUTCMonth() / 3) * 3;
  return new Date(Date.UTC(d.getUTCFullYear(), q, 1));
}

// ------------------------------------------------------------------- FR-008

export interface ForumBindingFacts {
  /** Reference to the accepted moderated service (feature 09/68 model, O-47-1). */
  service_ref: string;
  moderated_service_accepted: boolean;
  media_grants_bound: boolean;
  moderation_staffed: boolean;
}

export type CommunitySpace = 'news' | 'forum' | 'gallery';

/** Fail closed: a label alone never creates a moderated space. */
export function communitySpaceAvailable(
  space: CommunitySpace,
  binding: ForumBindingFacts | null,
  flagEnabled: boolean,
): boolean {
  if (!flagEnabled || !binding) return false;
  if (!binding.moderated_service_accepted || !binding.moderation_staffed)
    return false;
  if (space === 'gallery') return binding.media_grants_bound;
  return true;
}

// ------------------------------------------------------------------- FR-009

export interface CommunityLinkInput {
  owner_principal_id?: string | null;
  privacy_notice_ref?: string | null;
  moderation_notice_ref?: string | null;
  exit_path?: string | null;
  url?: string | null;
}

export type CommunityLinkMissing =
  | 'owner'
  | 'privacy_notice'
  | 'moderation_notice'
  | 'exit_path'
  | 'url_not_https';

const blank = (v: string | null | undefined) => !v || v.trim().length === 0;

export function communityLinkMissing(
  input: CommunityLinkInput,
): CommunityLinkMissing[] {
  const missing: CommunityLinkMissing[] = [];
  if (blank(input.owner_principal_id)) missing.push('owner');
  if (blank(input.privacy_notice_ref)) missing.push('privacy_notice');
  if (blank(input.moderation_notice_ref)) missing.push('moderation_notice');
  if (blank(input.exit_path)) missing.push('exit_path');
  try {
    if (new URL(input.url ?? '').protocol !== 'https:')
      missing.push('url_not_https');
  } catch {
    missing.push('url_not_https');
  }
  return missing;
}

/** BrightPath never endorses a provider's safety by brand (FR-009). */
export const COMMUNITY_LINK_DISCLAIMER =
  'This community is run by its owner, not by BrightPath. BrightPath does not vouch for the provider.';

// ------------------------------------------------------------------ signals

export const ALUMNI_SIGNALS = [
  'job_destination_denied',
  'unsolicited_contact_denied',
  'community_report_age',
] as const;
export type AlumniSignal = (typeof ALUMNI_SIGNALS)[number];
