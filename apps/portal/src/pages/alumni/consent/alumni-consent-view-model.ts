/**
 * BPB-ALUMNI-PROFILE-CONSENT (feature 50) — pure display rules for the staff
 * consent record (US-50.2, FR-011, FR-012, FR-013). No React, no I/O, so each
 * rule is testable on its own. The server is the authority for every grant
 * decision; these functions only turn its answers into plain-language copy,
 * and anything they do not recognise is shown as not granted / not visible.
 */
import { format, isValid, parseISO } from 'date-fns';
import type {
  AlumniConsentAudience,
  AlumniConsentDirectoryEntry,
  AlumniConsentDirectoryStatus,
  AlumniConsentField,
  AlumniConsentGrantView,
  AlumniConsentPurpose,
  AlumniConsentVisibilityEntry,
} from '@/lib/api/alumni-consent';
import { ALUMNI_CONSENT_FIELDS } from '@/lib/api/alumni-consent';

export type ConsentTone = 'granted' | 'none' | 'withdrawn' | 'expired';

export const PURPOSE_LABELS: Record<AlumniConsentPurpose, string> = {
  DIRECTORY: 'Directory',
  MENTORSHIP: 'Mentorship',
  RECRUITMENT: 'Recruitment',
  RESEARCH: 'Research',
  FUNDRAISING: 'Fundraising',
};

export const FIELD_LABELS: Record<AlumniConsentField, string> = {
  OCCUPATION: 'Occupation',
  EMPLOYER: 'Employer',
  INDUSTRY: 'Industry',
  CITY: 'City',
  COUNTRY: 'Country',
  CONTACT: 'Contact details',
  EXTERNAL_LINK: 'External profile link',
  BIOGRAPHY: 'Biography',
  ACHIEVEMENTS: 'Achievements',
};

export const AUDIENCE_LABELS: Record<AlumniConsentAudience, string> = {
  SAME_SCHOOL_ALUMNI: 'Alumni of this school',
  STAFF: 'School staff',
};

export const DENIED_COPY = 'You do not have access to this field';
export const OFFLINE_COPY =
  'You are offline. Alumni consent records are only shown while connected; nothing is saved on this device.';
export const UNAVAILABLE_COPY = 'Alumni consent records are not enabled for this school.';
export const ERROR_COPY = 'This part of the record could not be loaded.';

/** Formats an ISO instant for display; an unparseable value is never invented. */
export function formatConsentDate(iso: string | null): string | null {
  if (!iso) return null;
  const parsed = parseISO(iso);
  return isValid(parsed) ? format(parsed, 'd MMM yyyy') : null;
}

/** Spec copy: "Not granted", "Granted until <date>" or "Withdrawn". */
export function grantStatusLabel(grant: Pick<AlumniConsentGrantView, 'state' | 'window_end'>): {
  text: string;
  tone: ConsentTone;
} {
  switch (grant.state) {
    case 'GRANTED': {
      const until = formatConsentDate(grant.window_end);
      // A grant whose end the client cannot read is not claimed as granted.
      return until ? { text: `Granted until ${until}`, tone: 'granted' } : { text: 'Not granted', tone: 'none' };
    }
    case 'WITHDRAWN':
      return { text: 'Withdrawn', tone: 'withdrawn' };
    case 'EXPIRED':
      return { text: 'Expired', tone: 'expired' };
    default:
      return { text: 'Not granted', tone: 'none' };
  }
}

const DIRECTORY_COPY: Record<AlumniConsentDirectoryStatus['state'], string> = {
  PRIVATE: 'Private',
  ELIGIBLE: 'Eligible (still private until the alumnus publishes)',
  PUBLISHED: 'Published',
  SUSPENDED: 'Suspended',
  WITHDRAWN: 'Withdrawn',
  CORRECTED: 'Corrected (needs the alumnus to republish)',
};

/** FR-011: a profile is described as discoverable only when the server says so. */
export function directoryStatusLabel(status: AlumniConsentDirectoryStatus): {
  text: string;
  discoverableText: string;
  discoverable: boolean;
} {
  const discoverable = status.state === 'PUBLISHED' && status.discoverable;
  let discoverableText = 'Not discoverable in the directory';
  if (discoverable) discoverableText = 'Discoverable in the directory';
  else if (status.state === 'PUBLISHED') {
    discoverableText = 'Not discoverable: the directory grant is no longer in effect';
  }
  return { text: DIRECTORY_COPY[status.state], discoverableText, discoverable };
}

export function directoryHistoryLine(entry: AlumniConsentDirectoryEntry): string {
  const when = formatConsentDate(entry.effective_at) ?? 'time not recorded';
  const who = entry.actor_kind === 'SUBJECT' ? 'the alumnus' : entry.actor_kind ? 'school staff' : 'an unrecorded actor';
  const authority = entry.authority ? `, authority ${entry.authority}` : '';
  return `Version ${entry.version}: ${DIRECTORY_COPY[entry.state]} by ${who} on ${when}${authority}`;
}

export interface FieldAudienceRow {
  field: AlumniConsentField;
  label: string;
  /** Server-evaluated for this STAFF read. */
  visibleToStaff: boolean;
  /** Latest recorded grant per (audience, purpose), described in grant copy. */
  grants: Array<{ key: string; text: string; tone: ConsentTone }>;
}

/**
 * FR-012: one row per discoverable field. Staff visibility comes from the
 * server's own disclosure of this read; the recorded grants come from the
 * latest version of each (field, audience, purpose) stream. A field with no
 * recorded grant shows none — one field's grant never colours another field.
 */
export function buildFieldRows(
  visibility: AlumniConsentVisibilityEntry[],
  staffVisible: ReadonlySet<AlumniConsentField>,
  now: Date,
): FieldAudienceRow[] {
  const latest = new Map<string, AlumniConsentVisibilityEntry>();
  for (const entry of visibility) {
    const key = `${entry.field}|${entry.audience}|${entry.purpose}`;
    const seen = latest.get(key);
    if (!seen || entry.version > seen.version) latest.set(key, entry);
  }
  return ALUMNI_CONSENT_FIELDS.map((field) => {
    const grants = [...latest.values()]
      .filter((e) => e.field === field)
      .sort((a, b) => `${a.audience}${a.purpose}`.localeCompare(`${b.audience}${b.purpose}`))
      .map((e) => {
        const who = `${AUDIENCE_LABELS[e.audience]} · ${PURPOSE_LABELS[e.purpose]}`;
        const key = `${e.audience}|${e.purpose}`;
        if (e.revoked_at) return { key, text: `${who}: Withdrawn`, tone: 'withdrawn' as const };
        const end = e.window_end ? parseISO(e.window_end) : null;
        if (end && isValid(end) && end.getTime() <= now.getTime()) {
          return { key, text: `${who}: Expired`, tone: 'expired' as const };
        }
        const status = grantStatusLabel({ state: 'GRANTED', window_end: e.window_end });
        return { key, text: `${who}: ${status.text}`, tone: status.tone };
      });
    return {
      field,
      label: FIELD_LABELS[field],
      visibleToStaff: field !== 'CONTACT' && staffVisible.has(field),
      grants,
    };
  });
}

/**
 * FR-013: the server escapes free text (escapeFreeText) for every output
 * path. React escapes again when it renders a text node, so the five entities
 * are reversed here to show the words the alumnus typed. The result is only
 * ever rendered as a text node — never through innerHTML — so it stays inert.
 * `&amp;` is reversed last so `&amp;lt;` stays the literal text `&lt;`.
 */
export function plainTextFromServer(escaped: string): string {
  return escaped
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

/**
 * FR-009 / FR-013: links are not clickable unless approved. Only the approved
 * destination class (LINKEDIN, the class the backend allow-lists) on https and
 * an approved host becomes a link; anything else is not rendered as a link.
 */
const APPROVED_LINK_HOSTS: Record<string, readonly string[]> = {
  LINKEDIN: ['linkedin.com', 'www.linkedin.com'],
};

export function approvedExternalLink(link: { destination_class: string; url: string } | null): string | null {
  if (!link) return null;
  const hosts = APPROVED_LINK_HOSTS[link.destination_class];
  if (!hosts) return null;
  try {
    const parsed = new URL(link.url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
    return hosts.includes(parsed.hostname.toLowerCase()) ? parsed.toString() : null;
  } catch {
    return null;
  }
}
