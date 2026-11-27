/**
 * BPB-ALUMNI-PROFILE-CONSENT D2 - nonactivating policy inputs (feature 50).
 *
 * Pure functions only: no Prisma, no clock reads, no environment. Every
 * decision takes the evaluation instant as an argument so a caller can never
 * let `created_at`/`updated_at` decide a window, consent or lifecycle
 * (FR-005). Absence of a grant is always opt-out (FR-001, FR-002).
 */

/** FR-010: the four independent purposes; no row means NONE. */
export const ALUMNI_PURPOSES = [
  'MENTORSHIP',
  'RECRUITMENT',
  'RESEARCH',
  'FUNDRAISING',
] as const;
export type AlumniPurpose = (typeof ALUMNI_PURPOSES)[number];

/**
 * FR-001 / FR-011 / FR-012: every grant partition. DIRECTORY is the discovery
 * purpose a publication names; the four FR-010 purposes are separate
 * partitions and a read in one never consults another's grant.
 */
export const ALUMNI_GRANT_PURPOSES = ['DIRECTORY', ...ALUMNI_PURPOSES] as const;
export type AlumniGrantPurpose = (typeof ALUMNI_GRANT_PURPOSES)[number];
export const ALUMNI_FIELD_PURPOSES = ALUMNI_GRANT_PURPOSES;
export type AlumniFieldPurpose = AlumniGrantPurpose;

/** SC-002: every discoverable field, each with its own grant. */
export const ALUMNI_DISCLOSABLE_FIELDS = [
  'OCCUPATION',
  'EMPLOYER',
  'INDUSTRY',
  'CITY',
  'COUNTRY',
  'CONTACT',
  'EXTERNAL_LINK',
  'BIOGRAPHY',
  'ACHIEVEMENTS',
] as const;
export type AlumniDisclosableField = (typeof ALUMNI_DISCLOSABLE_FIELDS)[number];

/** O-50-3 (decided): same-school alumni and staff only; no public audience. */
export const ALUMNI_AUDIENCES = ['SAME_SCHOOL_ALUMNI', 'STAFF'] as const;
export type AlumniAudience = (typeof ALUMNI_AUDIENCES)[number];

/** FR-011: append-only directory lifecycle; no row means private. */
export const ALUMNI_DIRECTORY_STATES = [
  'ELIGIBLE',
  'PUBLISHED',
  'SUSPENDED',
  'WITHDRAWN',
  'CORRECTED',
] as const;
export type AlumniDirectoryState = (typeof ALUMNI_DIRECTORY_STATES)[number];

export const ALUMNI_CONTACT_KINDS = ['EMAIL', 'PHONE'] as const;
export type AlumniContactKind = (typeof ALUMNI_CONTACT_KINDS)[number];

export const ALUMNI_FREE_TEXT_FIELDS = ['BIO', 'ACHIEVEMENTS'] as const;
export type AlumniFreeTextField = (typeof ALUMNI_FREE_TEXT_FIELDS)[number];

/** O-50-2 (decided): biography 1,000; achievements 20 x 200; escaped on output. */
export const ALUMNI_BIO_MAX_CHARS = 1000;
export const ALUMNI_ACHIEVEMENT_MAX_ENTRIES = 20;
export const ALUMNI_ACHIEVEMENT_MAX_CHARS = 200;

/** The membership flags a conversion request may carry; all are ignored. */
export const ALUMNI_MEMBERSHIP_REQUESTS = [
  'directory',
  'fundraising',
  'mentorship',
  'recruitment',
  'research',
] as const;

export type GrantState = 'NONE' | 'GRANTED' | 'WITHDRAWN' | 'EXPIRED';

/** A grant as the policy sees it: windows and revocation only, never timestamps. */
export interface AlumniGrantWindow {
  audience: string;
  window_start: Date;
  window_end: Date;
  revoked_at: Date | null;
  version: number;
}

/** A grant is effective only inside its window and before any revocation. */
export function isGrantEffective(
  grant: AlumniGrantWindow | null | undefined,
  at: Date,
): boolean {
  if (!grant) return false;
  if (grant.revoked_at && grant.revoked_at.getTime() <= at.getTime()) {
    return false;
  }
  return (
    grant.window_start.getTime() <= at.getTime() &&
    at.getTime() < grant.window_end.getTime()
  );
}

/** FR-001 / FR-010: the read-side state of one purpose; no row is NONE. */
export function grantStateAt(
  grant: AlumniGrantWindow | null | undefined,
  at: Date,
): GrantState {
  if (!grant) return 'NONE';
  if (grant.revoked_at && grant.revoked_at.getTime() <= at.getTime()) {
    return 'WITHDRAWN';
  }
  if (at.getTime() >= grant.window_end.getTime()) return 'EXPIRED';
  if (at.getTime() < grant.window_start.getTime()) return 'NONE';
  return 'GRANTED';
}

/**
 * FR-001 / US-50.1: a conversion yields identity only. Whatever membership a
 * caller asks for, the policy answers NONE for every purpose.
 */
export function conversionGrantStates(): Record<
  AlumniGrantPurpose,
  GrantState
> {
  return {
    DIRECTORY: 'NONE',
    MENTORSHIP: 'NONE',
    RECRUITMENT: 'NONE',
    RESEARCH: 'NONE',
    FUNDRAISING: 'NONE',
  };
}

/**
 * FR-003: an institution objective (events, giving, mentoring, networking)
 * is never a source of consent. Only an alumnus-subject grant counts.
 */
export type ConsentSource =
  | { kind: 'SUBJECT_GRANT'; alumniId: string }
  | { kind: 'INSTITUTION_OBJECTIVE'; objective: string }
  | { kind: 'DONATION'; contributionId: string }
  | { kind: 'BOOLEAN_FLAG'; flag: string }
  | { kind: 'STAFF_ACTION'; actorUserId: string };

export function isConsentSource(source: ConsentSource): boolean {
  return source.kind === 'SUBJECT_GRANT';
}

/** FR-004: the minimum an alumni aggregate must carry to be admitted. */
export interface AlumniAggregateFacts {
  tenant_id?: string | null;
  organization_id?: string | null;
  identity_version?: number | null;
  purpose?: string | null;
  transitions?: ReadonlyArray<{ version: number; actor_id: string | null }>;
}

export type AggregateVerdict =
  | { ok: true }
  | {
      ok: false;
      reason:
        | 'tenant_missing'
        | 'leaf_missing'
        | 'identity_version_missing'
        | 'purpose_partition_missing'
        | 'transition_history_missing';
    };

export function admitAlumniAggregate(
  facts: AlumniAggregateFacts,
): AggregateVerdict {
  if (!facts.tenant_id) return { ok: false, reason: 'tenant_missing' };
  if (!facts.organization_id) return { ok: false, reason: 'leaf_missing' };
  if (!facts.identity_version || facts.identity_version < 1) {
    return { ok: false, reason: 'identity_version_missing' };
  }
  if (
    !facts.purpose ||
    !(ALUMNI_FIELD_PURPOSES as readonly string[]).includes(facts.purpose)
  ) {
    return { ok: false, reason: 'purpose_partition_missing' };
  }
  const history = facts.transitions ?? [];
  const contiguous = history.every((t, i) => t.version === i + 1);
  if (history.length === 0 || !contiguous) {
    return { ok: false, reason: 'transition_history_missing' };
  }
  return { ok: true };
}

/** FR-004: an alumnus identity needs tenant, own leaf scope and a version. */
export function identityRefusal(row: {
  tenant_id?: string | null;
  organization_id?: string | null;
  identity_version?: number | null;
}): string | null {
  if (!row.tenant_id) return 'tenant_missing';
  if (!row.organization_id) return 'leaf_missing';
  if (!row.identity_version || row.identity_version < 1) {
    return 'identity_version_missing';
  }
  return null;
}

/** FR-005 / FR-006: label fields only an academic authority may supply. */
export const ALUMNI_AWARD_AUTHORITY_FIELDS = [
  'graduation_year',
  'degree_obtained',
] as const;

export function assertsAwardFromAlumniInput(input: object): string[] {
  return ALUMNI_AWARD_AUTHORITY_FIELDS.filter((key) => key in input);
}

/** An immutable award version as the academic authority publishes it. */
export interface ImmutableAwardFacts {
  award_ref: string;
  tenant_id: string;
  organization_id: string;
  student_id: string;
  label: string;
  issued_period: string;
  immutable: true;
}

/** FR-006: an award projection comes only from the referenced issuance. */
export function projectAward(
  facts: ImmutableAwardFacts | null,
  link: { award_ref: string; tenant_id: string; organization_id: string },
): { award_ref: string; label: string; issued_period: string } | null {
  if (!facts || facts.immutable !== true) return null;
  if (
    facts.award_ref !== link.award_ref ||
    facts.tenant_id !== link.tenant_id ||
    facts.organization_id !== link.organization_id
  ) {
    return null;
  }
  return {
    award_ref: facts.award_ref,
    label: facts.label,
    issued_period: facts.issued_period,
  };
}

/** FR-011: transitions a subject or staff actor may make. */
const SUBJECT_TRANSITIONS: Record<string, readonly AlumniDirectoryState[]> = {
  NONE: ['PUBLISHED'],
  ELIGIBLE: ['PUBLISHED', 'WITHDRAWN'],
  PUBLISHED: ['WITHDRAWN'],
  SUSPENDED: ['WITHDRAWN'],
  WITHDRAWN: ['PUBLISHED'],
  CORRECTED: ['PUBLISHED', 'WITHDRAWN'],
};
const STAFF_TRANSITIONS: Record<string, readonly AlumniDirectoryState[]> = {
  NONE: ['ELIGIBLE'],
  ELIGIBLE: [],
  PUBLISHED: ['SUSPENDED', 'CORRECTED'],
  SUSPENDED: ['CORRECTED'],
  WITHDRAWN: [],
  CORRECTED: [],
};

export function canTransition(
  actor: 'SUBJECT' | 'STAFF',
  from: AlumniDirectoryState | 'NONE',
  to: AlumniDirectoryState,
): boolean {
  const table = actor === 'SUBJECT' ? SUBJECT_TRANSITIONS : STAFF_TRANSITIONS;
  return (table[from] ?? []).includes(to);
}

/**
 * FR-011: a profile is discoverable only when its latest state is PUBLISHED
 * and the publication grant it names is still effective now.
 */
export function isDiscoverable(
  latest: { state: AlumniDirectoryState; grant_version: number | null } | null,
  publicationGrant: AlumniGrantWindow | null,
  at: Date,
): boolean {
  if (!latest || latest.state !== 'PUBLISHED') return false;
  if (!publicationGrant || latest.grant_version !== publicationGrant.version) {
    return false;
  }
  return isGrantEffective(publicationGrant, at);
}

/** FR-012: field grant as read by the disclosure filter. */
export interface FieldGrant extends AlumniGrantWindow {
  field: string;
  purpose: string;
}

/**
 * FR-007 / FR-012 / SC-002: only a field whose own grant names this audience
 * and purpose and is effective now is disclosed; every other field is denied.
 */
export function grantedFields(
  grants: ReadonlyArray<FieldGrant>,
  audience: AlumniAudience,
  purpose: AlumniFieldPurpose,
  at: Date,
): Set<AlumniDisclosableField> {
  const out = new Set<AlumniDisclosableField>();
  for (const grant of grants) {
    if (
      grant.audience === audience &&
      grant.purpose === purpose &&
      (ALUMNI_DISCLOSABLE_FIELDS as readonly string[]).includes(grant.field) &&
      isGrantEffective(grant, at)
    ) {
      out.add(grant.field as AlumniDisclosableField);
    }
  }
  return out;
}

// U+202A..U+202E and U+2066..U+2069: bidi embedding, override and isolates.
const BIDI_CONTROL = /[‪-‮⁦-⁩]/;
// C0 controls except tab, newline and carriage return.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
// Same accept set as /<[^>]*>|<\s*\/?\s*[a-z!?]/i in linear time: the first
// branch holds exactly when some `<` has a `>` after it, and `\s*(?:\/\s*)?`
// cannot split one whitespace run two ways (CWE-1333, SEC-F19 sibling).
const MARKUP_TAG_START = /<\s*(?:\/\s*)?[a-z!?]/i;
const MARKUP = {
  test: (value: string): boolean => {
    const open = value.indexOf('<');
    return (
      open !== -1 &&
      (value.lastIndexOf('>') > open || MARKUP_TAG_START.test(value))
    );
  },
};
const ACTIVE_SCHEME = /\b(?:javascript|vbscript|data)\s*:/i;

/** FR-013: hostile markup, active schemes and control characters are refused. */
export function freeTextRefusal(value: string): string | null {
  if (MARKUP.test(value)) return 'markup';
  if (ACTIVE_SCHEME.test(value)) return 'active_scheme';
  if (BIDI_CONTROL.test(value)) return 'bidi_control';
  if (CONTROL.test(value)) return 'control_character';
  return null;
}

export function boundFreeText(
  field: AlumniFreeTextField,
  body: string | string[],
): { ok: true; entries: string[] } | { ok: false; reason: string } {
  const entries = Array.isArray(body) ? body : [body];
  if (field === 'BIO') {
    if (entries.length !== 1) return { ok: false, reason: 'shape' };
    if (entries[0].length > ALUMNI_BIO_MAX_CHARS) {
      return { ok: false, reason: 'too_long' };
    }
  } else {
    if (entries.length > ALUMNI_ACHIEVEMENT_MAX_ENTRIES) {
      return { ok: false, reason: 'too_many' };
    }
    if (entries.some((e) => e.length > ALUMNI_ACHIEVEMENT_MAX_CHARS)) {
      return { ok: false, reason: 'too_long' };
    }
  }
  for (const entry of entries) {
    const refusal = freeTextRefusal(entry);
    if (refusal) return { ok: false, reason: refusal };
  }
  return { ok: true, entries };
}

/** FR-013 / SC-005: escape on every output path; never raw HTML. */
export function escapeFreeText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * FR-009: approved external destination classes. Only the class the legacy
 * `linkedin_url` column already implies is approved; any other class is an
 * open owner question and stays denied.
 */
export const ALUMNI_LINK_DESTINATIONS: Record<string, readonly string[]> = {
  LINKEDIN: ['linkedin.com', 'www.linkedin.com'],
};

export function validateExternalLink(
  destinationClass: string,
  raw: string,
): { ok: true; url: string } | { ok: false; reason: string } {
  const hosts = ALUMNI_LINK_DESTINATIONS[destinationClass];
  if (!hosts) return { ok: false, reason: 'destination_class_unapproved' };
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, reason: 'unparseable' };
  }
  if (parsed.protocol !== 'https:') return { ok: false, reason: 'scheme' };
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'credentials' };
  }
  if (parsed.port) return { ok: false, reason: 'port' };
  if (!hosts.includes(parsed.hostname.toLowerCase())) {
    return { ok: false, reason: 'destination' };
  }
  if (raw.length > 2048) return { ok: false, reason: 'too_long' };
  return { ok: true, url: parsed.toString() };
}

/** FR-004 / FR-014: the independent version streams of one alumnus. */
export const ALUMNI_VERSION_STREAMS = [
  'identity',
  'awards',
  'contacts',
  'visibility',
  'purpose_grants',
  'directory',
  'free_text',
  'external_profiles',
] as const;
