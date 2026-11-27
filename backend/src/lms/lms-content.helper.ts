/**
 * BPB-LMS-CONTENT D2 - policy-input boundary (feature 66).
 *
 * Pure verdict functions, no I/O: no Prisma, no Nest, no clock, no network. The
 * external-resource validator in particular only parses the supplied text and
 * checks a registry; it NEVER dereferences the URL (SC-005, API7).
 *
 * Every value a school must supply (categories, description limits, locales, the
 * approved-destination registry) arrives as an argument. Nothing here supplies a
 * default for them: a missing policy refuses (LB-07, O-66-1).
 *
 * The services call these through lms-material-create-validate.helper.ts,
 * lms-content-policy-input.helper.ts (school policy signing and source rules),
 * lms-material-publication.service.ts and lms-material-access.helper.ts.
 * Refusal codes map to registered ErrorCodes in lms-content-refusal.helper.ts.
 */

export type LmsContentRefusal =
  | 'ANCHOR_MISSING'
  | 'ANCHOR_BOTH'
  | 'ANCHOR_INCOMPLETE'
  | 'ANCHOR_CROSS_SCHOOL'
  | 'POLICY_NOT_CONFIGURED'
  | 'POLICY_INVALID'
  | 'POLICY_TEXT_UNSAFE'
  | 'POLICY_BASE_VERSION_STALE'
  | 'CATEGORY_INVALID'
  | 'LOCALE_INVALID'
  | 'DESCRIPTION_TOO_SHORT'
  | 'DESCRIPTION_TOO_LONG'
  | 'TEXT_UNSAFE'
  | 'SOURCE_MISSING'
  | 'SOURCE_BOTH'
  | 'SOURCE_TYPE_MISMATCH'
  | 'SOURCE_OBJECT_REFERENCE_INVALID'
  | 'EXTERNAL_MALFORMED'
  | 'EXTERNAL_SCHEME'
  | 'EXTERNAL_CREDENTIALS'
  | 'EXTERNAL_PORT'
  | 'EXTERNAL_NOT_APPROVED'
  | 'EXTERNAL_REDIRECT'
  | 'EXTERNAL_TRACKING'
  | 'EXTERNAL_AGE_SAFETY'
  | 'EXTERNAL_ACCESSIBILITY'
  | 'EXTERNAL_UNAVAILABLE'
  | 'GUARDIAN_NOT_ENABLED'
  | 'GUARDIAN_RELATIONSHIP_REMOVED'
  | 'GUARDIAN_GRANT_MISSING'
  | 'GUARDIAN_GRANT_WRONG_SCHOOL'
  | 'GUARDIAN_GRANT_WRONG_PURPOSE'
  | 'GUARDIAN_GRANT_WRONG_SUBJECT'
  | 'GUARDIAN_GRANT_REVOKED'
  | 'PUBLICATION_STATE_INVALID'
  | 'PUBLICATION_BASE_VERSION_STALE'
  | 'PUBLICATION_STAFF_AUTHORITY_STALE'
  | 'PUBLICATION_REVIEWER_NOT_SEPARATE';

export type Verdict<T> =
  { ok: true; value: T } | { ok: false; refusal: LmsContentRefusal };

const ok = <T>(value: T): Verdict<T> => ({ ok: true, value });
const refuse = (refusal: LmsContentRefusal): Verdict<never> => ({
  ok: false,
  refusal,
});

const present = (value: string | null | undefined): value is string =>
  typeof value === 'string' && value.trim() !== '';

// ------------------------------------------------------------------- anchor

export interface MaterialAnchorInput {
  course_id?: string | null;
  class_id?: string | null;
  subject_id?: string | null;
  /** School of the class, re-derived from the class row (never the body). */
  class_organization_id?: string | null;
  /** School of the subject's department, re-derived from the subject row. */
  subject_organization_id?: string | null;
}

export interface MaterialAnchor {
  kind: 'course' | 'class_subject';
  organizationId: string | null;
}

/**
 * FR-005: exactly one scoped anchor, a course reference XOR the class-plus-subject
 * composite, both members in one school. Applies to drafts as well.
 */
export function validateMaterialAnchor(
  input: MaterialAnchorInput,
): Verdict<MaterialAnchor> {
  const hasCourse = present(input.course_id);
  const hasClass = present(input.class_id);
  const hasSubject = present(input.subject_id);
  if (!hasCourse && !hasClass && !hasSubject) return refuse('ANCHOR_MISSING');
  if (hasCourse && (hasClass || hasSubject)) return refuse('ANCHOR_BOTH');
  if (hasCourse) return ok({ kind: 'course', organizationId: null });
  if (!(hasClass && hasSubject)) return refuse('ANCHOR_INCOMPLETE');
  const classSchool = input.class_organization_id ?? null;
  const subjectSchool = input.subject_organization_id ?? null;
  if (classSchool && subjectSchool && classSchool !== subjectSchool) {
    return refuse('ANCHOR_CROSS_SCHOOL');
  }
  return ok({
    kind: 'class_subject',
    organizationId: classSchool ?? subjectSchool,
  });
}

// ----------------------------------------------------------------- metadata

/** The school-signed content policy (lms_content_policies row, latest version). */
export interface LmsContentPolicy {
  categories: readonly string[];
  locales: readonly string[];
  description_min_chars: number;
  description_max_chars: number;
  review_separation_required: boolean;
}

/** True for C0/C1 controls (newline and tab stay legal) and trojan-source bidi overrides. */
function isUnsafeControl(code: number): boolean {
  return (
    (code <= 0x1f && code !== 0x09 && code !== 0x0a && code !== 0x0d) ||
    (code >= 0x7f && code <= 0x9f) ||
    (code >= 0x202a && code <= 0x202e) ||
    (code >= 0x2066 && code <= 0x2069)
  );
}

/**
 * An HTML tag, comment, doctype or processing instruction opener: `<` directly
 * followed by a letter, `/`, `!` or `?` (so `a < b` stays legal text).
 */
const MARKUP_OPENER = /<[a-z/!?]/i;

/** True when the text can render as inert text: no markup opener, no control or bidi override. */
export function isInertText(text: string): boolean {
  if (MARKUP_OPENER.test(text)) return false;
  for (const char of text) {
    if (isUnsafeControl(char.codePointAt(0) ?? 0)) return false;
  }
  return true;
}

const codePoints = (text: string): number => Array.from(text).length;

export interface MaterialMetadataInput {
  title: string;
  category?: string | null;
  description?: string | null;
  description_locale?: string | null;
}

export interface MaterialMetadata {
  category: string;
  description: string | null;
  description_locale: string | null;
}

/**
 * FR-006: category from the closed approved list, localized bounded description,
 * inert text. No policy means the operation refuses (never a default list).
 */
export function validateMaterialMetadata(
  input: MaterialMetadataInput,
  policy: LmsContentPolicy | null,
): Verdict<MaterialMetadata> {
  if (!policy) return refuse('POLICY_NOT_CONFIGURED');
  if (!present(input.category) || !policy.categories.includes(input.category)) {
    return refuse('CATEGORY_INVALID');
  }
  if (!isInertText(input.title)) return refuse('TEXT_UNSAFE');
  const description = input.description ?? null;
  const length = description === null ? 0 : codePoints(description);
  if (length > policy.description_max_chars) {
    return refuse('DESCRIPTION_TOO_LONG');
  }
  if (length < policy.description_min_chars) {
    return refuse('DESCRIPTION_TOO_SHORT');
  }
  if (description !== null && !isInertText(description)) {
    return refuse('TEXT_UNSAFE');
  }
  const locale = input.description_locale ?? null;
  if (
    description !== null &&
    !(present(locale) && policy.locales.includes(locale))
  ) {
    return refuse('LOCALE_INVALID');
  }
  return ok({
    category: input.category,
    description,
    description_locale: description === null ? null : locale,
  });
}

// ------------------------------------------------------------------- source

export type MaterialSourceKind = 'object' | 'external';

/** FR-008: the one source kind(s) each material type may carry. */
export const MATERIAL_TYPE_SOURCES: Readonly<
  Record<string, readonly MaterialSourceKind[]>
> = {
  document: ['object', 'external'],
  video: ['object', 'external'],
  audio: ['object', 'external'],
  image: ['object'],
  link: ['external'],
  other: ['object', 'external'],
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface MaterialSourceInput {
  material_type: string;
  /** Opaque BrightPath file id (object source). */
  file_url?: string | null;
  external_url?: string | null;
}

/**
 * FR-008: exactly the source the type allows - never neither, never both, never the
 * wrong kind. Tests the policy-allowed source, not any truthy field: a blank string is
 * absent, and an object reference must be an opaque file id (never a URL or key).
 */
export function validateMaterialSource(
  input: MaterialSourceInput,
): Verdict<MaterialSourceKind> {
  const kind = classifyMaterialSource({
    material_type: input.material_type,
    has_object: present(input.file_url),
    has_external: present(input.external_url),
  });
  if (kind.ok && kind.value === 'object' && !UUID.test(input.file_url ?? '')) {
    return refuse('SOURCE_OBJECT_REFERENCE_INVALID');
  }
  return kind;
}

/**
 * The presence/type half of validateMaterialSource, for callers whose object
 * reference is server-minted (a Storage key the server just wrote) rather than a
 * client-supplied opaque id.
 */
export function classifyMaterialSource(input: {
  material_type: string;
  has_object: boolean;
  has_external: boolean;
}): Verdict<MaterialSourceKind> {
  if (!input.has_object && !input.has_external) return refuse('SOURCE_MISSING');
  if (input.has_object && input.has_external) return refuse('SOURCE_BOTH');
  const kind: MaterialSourceKind = input.has_object ? 'object' : 'external';
  const allowed = MATERIAL_TYPE_SOURCES[input.material_type] ?? [];
  if (!allowed.includes(kind)) return refuse('SOURCE_TYPE_MISMATCH');
  return ok(kind);
}

// --------------------------------------------------------- external resource

export interface ExternalRegistryEntry {
  host: string;
  allow_subdomains: boolean;
  path_prefix: string;
  redirect_policy: string;
  tracking_params_allowed: boolean;
  age_safety_status: string;
  accessibility_status: string;
  link_status: string;
  alternative_url: string | null;
}

const MAX_EXTERNAL_URL_CHARS = 2048;
const TRACKING_PARAM = /^(utm_|mc_|_hs|pk_|ga_|vero_)/;
const TRACKING_NAMES = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'igshid',
  'yclid',
  'twclid',
  'ttclid',
  'wbraid',
  'gbraid',
  'li_fat_id',
  'ref_src',
]);
const REDIRECT_NAMES = new Set([
  'url',
  'u',
  'redirect',
  'redirect_uri',
  'redirect_url',
  'return',
  'return_to',
  'returnurl',
  'next',
  'goto',
  'dest',
  'destination',
  'target',
  'continue',
  'forward',
]);

function pathMatches(path: string, prefix: string): boolean {
  if (prefix === '/') return true;
  const bare = prefix.endsWith('/') ? prefix.slice(0, -1) : prefix;
  return path === bare || path.startsWith(`${bare}/`);
}

function hostMatches(host: string, entry: ExternalRegistryEntry): boolean {
  return (
    host === entry.host ||
    (entry.allow_subdomains && host.endsWith(`.${entry.host}`))
  );
}

/** Most specific approved entry for a parsed URL: exact host first, then longest prefix. */
function matchEntry(
  url: URL,
  registry: readonly ExternalRegistryEntry[],
): ExternalRegistryEntry | null {
  const candidates = registry.filter(
    (entry) =>
      hostMatches(url.hostname, entry) &&
      pathMatches(url.pathname, entry.path_prefix),
  );
  candidates.sort(
    (a, b) =>
      Number(b.host === url.hostname) - Number(a.host === url.hostname) ||
      b.path_prefix.length - a.path_prefix.length,
  );
  return candidates[0] ?? null;
}

function parseHttps(raw: string): URL | null {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

function redirectTargetApproved(
  value: string,
  registry: readonly ExternalRegistryEntry[],
): boolean {
  const target = parseHttps(value);
  return target !== null && matchEntry(target, registry) !== null;
}

export interface ApprovedExternalResource {
  /** Normalised https URL (the only form persisted). */
  url: string;
  entry: ExternalRegistryEntry;
}

/**
 * FR-007 / US-66.4: accept a link only for a profile-approved destination. Parses
 * and compares only; the server never fetches the supplied URL. An empty registry
 * refuses every link (O-66-1). A domain alone is never safe: the entry's age/safety,
 * accessibility and link-rot statuses must all be approved/available as well.
 */
export function validateExternalResource(
  raw: unknown,
  registry: readonly ExternalRegistryEntry[],
): Verdict<ApprovedExternalResource> {
  if (
    typeof raw !== 'string' ||
    raw.length === 0 ||
    raw.length > MAX_EXTERNAL_URL_CHARS ||
    Array.from(raw).some((char) => {
      const code = char.codePointAt(0) ?? 0;
      return code <= 0x20 || (code >= 0x7f && code <= 0x9f);
    })
  ) {
    return refuse('EXTERNAL_MALFORMED');
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return refuse('EXTERNAL_MALFORMED');
  }
  if (url.protocol !== 'https:') return refuse('EXTERNAL_SCHEME');
  if (url.username !== '' || url.password !== '') {
    return refuse('EXTERNAL_CREDENTIALS');
  }
  if (url.port !== '') return refuse('EXTERNAL_PORT');
  const entry = matchEntry(url, registry);
  if (!entry) return refuse('EXTERNAL_NOT_APPROVED');
  if (entry.age_safety_status !== 'approved') {
    return refuse('EXTERNAL_AGE_SAFETY');
  }
  if (entry.accessibility_status !== 'approved') {
    return refuse('EXTERNAL_ACCESSIBILITY');
  }
  if (entry.link_status !== 'available') return refuse('EXTERNAL_UNAVAILABLE');
  for (const [name, value] of url.searchParams) {
    const key = name.toLowerCase();
    if (REDIRECT_NAMES.has(key)) {
      const allowed =
        entry.redirect_policy === 'approved_only' &&
        redirectTargetApproved(value, registry);
      if (!allowed) return refuse('EXTERNAL_REDIRECT');
    }
    if (
      (TRACKING_PARAM.test(key) || TRACKING_NAMES.has(key)) &&
      !entry.tracking_params_allowed
    ) {
      return refuse('EXTERNAL_TRACKING');
    }
  }
  return ok({ url: url.href, entry });
}

export interface ExternalResourceState {
  state: 'available' | 'unavailable';
  /** Profile-approved alternative offered when unavailable; never user supplied. */
  alternative_url: string | null;
}

/**
 * US-66.4 read side: a stored link whose destination is no longer approved, failed
 * its link check, or lost an approval is labelled unavailable with the approved
 * alternative. 'available' is never derived from the domain alone.
 */
export function externalResourceState(
  storedUrl: string | null,
  registry: readonly ExternalRegistryEntry[],
): ExternalResourceState {
  const url = storedUrl === null ? null : parseHttps(storedUrl);
  const entry = url === null ? null : matchEntry(url, registry);
  if (
    entry !== null &&
    entry.link_status === 'available' &&
    entry.age_safety_status === 'approved' &&
    entry.accessibility_status === 'approved'
  ) {
    return { state: 'available', alternative_url: null };
  }
  return {
    state: 'unavailable',
    alternative_url: entry?.alternative_url ?? null,
  };
}

// ----------------------------------------------------------------- guardian

/** The only purpose a material grant can name in this feature. */
export const LMS_GUARDIAN_PURPOSE = 'learning_content';

export interface LmsGuardianGrant {
  organization_id: string;
  material_id: string;
  student_id: string;
  guardian_user_id: string;
  purpose: string;
  projection: string;
  revoked_at: Date | null;
}

export interface GuardianAccessRequest {
  material_id: string;
  organization_id: string;
  student_id: string;
  guardian_user_id: string;
  purpose: string;
}

export interface GuardianAccessFacts {
  /** The release profile enables guardian reads for this school (default false). */
  profile_guardian_reads_enabled: boolean;
  /** A current student_guardians link exists for this guardian and learner. */
  relationship_current: boolean;
  grant: LmsGuardianGrant | null;
}

/**
 * FR-003: guardian access derives only from a current relationship, purpose, school
 * scope and an exact publication grant; the profile must enable it (release 1: it
 * does not). Parenthood is never inferred from institution type. Every denial is the
 * same outward answer; the refusal name is for audit/signals only.
 */
export function guardianAccessVerdict(
  request: GuardianAccessRequest,
  facts: GuardianAccessFacts,
): Verdict<{ projection: 'summary' | 'content' }> {
  if (!facts.profile_guardian_reads_enabled) {
    return refuse('GUARDIAN_NOT_ENABLED');
  }
  if (!facts.relationship_current) {
    return refuse('GUARDIAN_RELATIONSHIP_REMOVED');
  }
  const grant = facts.grant;
  if (!grant) return refuse('GUARDIAN_GRANT_MISSING');
  if (grant.revoked_at !== null) return refuse('GUARDIAN_GRANT_REVOKED');
  if (
    grant.material_id !== request.material_id ||
    grant.student_id !== request.student_id ||
    grant.guardian_user_id !== request.guardian_user_id
  ) {
    return refuse('GUARDIAN_GRANT_WRONG_SUBJECT');
  }
  if (grant.organization_id !== request.organization_id) {
    return refuse('GUARDIAN_GRANT_WRONG_SCHOOL');
  }
  if (
    grant.purpose !== request.purpose ||
    request.purpose !== LMS_GUARDIAN_PURPOSE
  ) {
    return refuse('GUARDIAN_GRANT_WRONG_PURPOSE');
  }
  return ok({
    projection: grant.projection === 'content' ? 'content' : 'summary',
  });
}

// -------------------------------------------------------------- publication

export type PublicationState = 'draft' | 'reviewed' | 'published' | 'withdrawn';
export type PublicationAction = 'review' | 'publish' | 'withdraw';

/** Audience rule revision bound into every published version. */
export const LMS_AUDIENCE_RULE_VERSION = 1;

const TRANSITIONS: Readonly<
  Record<PublicationAction, Partial<Record<PublicationState, PublicationState>>>
> = {
  review: { draft: 'reviewed', withdrawn: 'reviewed' },
  publish: { reviewed: 'published' },
  withdraw: { published: 'withdrawn' },
};

export interface PublicationTransitionInput {
  current_state: PublicationState;
  current_version_no: number;
  base_version_no: number;
  action: PublicationAction;
  actor_id: string;
  uploaded_by: string;
  review_separation_required: boolean;
  /** The uploader's current staff authority matches the version stored on the draft. */
  uploader_authority_current: boolean;
}

export interface PublicationTransition {
  state: PublicationState;
  version_no: number;
}

/**
 * FR-009: draft, reviewed, published and withdrawn are separate immutable
 * transitions, compare-and-set on the base version. Stale staff authority never
 * advances a draft; a required review is by someone other than the author.
 */
export function nextPublicationTransition(
  input: PublicationTransitionInput,
): Verdict<PublicationTransition> {
  if (input.base_version_no !== input.current_version_no) {
    return refuse('PUBLICATION_BASE_VERSION_STALE');
  }
  const state = TRANSITIONS[input.action][input.current_state];
  if (!state) return refuse('PUBLICATION_STATE_INVALID');
  const advancing = input.action === 'review' || input.action === 'publish';
  if (advancing && !input.uploader_authority_current) {
    return refuse('PUBLICATION_STAFF_AUTHORITY_STALE');
  }
  if (
    input.action === 'review' &&
    input.review_separation_required &&
    input.actor_id === input.uploaded_by
  ) {
    return refuse('PUBLICATION_REVIEWER_NOT_SEPARATE');
  }
  return ok({ state, version_no: input.current_version_no + 1 });
}
