// BPB-ALUMNI-PROFILE-CONSENT (feature 50) staff consent reads — US-50.2,
// FR-011, FR-012, FR-013. Read-only: staff never create, change or withdraw an
// alumnus's grants, so this module exposes no grant mutation at all. Every
// call goes through the backend API (same-origin BFF); nothing here touches
// Supabase, and nothing is written to local storage.
//
// Every response is normalised at this boundary with deny-by-default rules: an
// unknown grant state reads as NONE, an unknown directory state reads as
// PRIVATE, `discoverable` is true only when the server says exactly `true`, and
// an unknown verification label reads as unverified.

import { backendApi } from './backendApi';

// ---- Vocabulary (mirrors backend graph-alumni-profile-consent-policy-helper) ----

/** Grant partitions shown on the staff record: directory plus the four FR-010 purposes. */
export const ALUMNI_CONSENT_PURPOSES = [
  'DIRECTORY',
  'MENTORSHIP',
  'RECRUITMENT',
  'RESEARCH',
  'FUNDRAISING',
] as const;
export type AlumniConsentPurpose = (typeof ALUMNI_CONSENT_PURPOSES)[number];

export const ALUMNI_CONSENT_GRANT_STATES = ['NONE', 'GRANTED', 'WITHDRAWN', 'EXPIRED'] as const;
export type AlumniConsentGrantState = (typeof ALUMNI_CONSENT_GRANT_STATES)[number];

export const ALUMNI_CONSENT_DIRECTORY_STATES = [
  'PRIVATE',
  'ELIGIBLE',
  'PUBLISHED',
  'SUSPENDED',
  'WITHDRAWN',
  'CORRECTED',
] as const;
export type AlumniConsentDirectoryState = (typeof ALUMNI_CONSENT_DIRECTORY_STATES)[number];

/** SC-002: every discoverable field, each with its own grant. */
export const ALUMNI_CONSENT_FIELDS = [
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
export type AlumniConsentField = (typeof ALUMNI_CONSENT_FIELDS)[number];

/** O-50-3 (decided): same-school alumni and staff only; no public audience. */
export const ALUMNI_CONSENT_AUDIENCES = ['SAME_SCHOOL_ALUMNI', 'STAFF'] as const;
export type AlumniConsentAudience = (typeof ALUMNI_CONSENT_AUDIENCES)[number];

// ---- Wire types ----

export interface AlumniConsentGrantView {
  purpose: AlumniConsentPurpose;
  state: AlumniConsentGrantState;
  version: number;
  audience: AlumniConsentAudience | null;
  /** ISO instant; present only while the grant is GRANTED. */
  window_end: string | null;
}

export interface AlumniConsentDirectoryStatus {
  state: AlumniConsentDirectoryState;
  version: number;
  /** Server-evaluated: PUBLISHED under a still-effective directory grant. */
  discoverable: boolean;
}

export interface AlumniConsentGrantStates {
  alumni_id: string;
  grants: AlumniConsentGrantView[];
  directory: AlumniConsentDirectoryStatus;
}

export interface AlumniConsentAward {
  id: string;
  award_ref: string;
  award_version: number;
  /** Null when the academic authority gives no answer: no label, never a copy. */
  projection: { award_ref: string; label: string; issued_period: string } | null;
}

export interface AlumniConsentVisibilityEntry {
  field: AlumniConsentField;
  purpose: AlumniConsentPurpose;
  audience: AlumniConsentAudience;
  version: number;
  revoked_at: string | null;
  window_end: string | null;
}

export interface AlumniConsentDirectoryEntry {
  version: number;
  state: Exclude<AlumniConsentDirectoryState, 'PRIVATE'>;
  grant_version: number | null;
  actor_kind: string | null;
  authority: string | null;
  effective_at: string | null;
}

export interface AlumniConsentHistory {
  identity: { alumni_id: string; version: number };
  visibility: AlumniConsentVisibilityEntry[];
  directory: AlumniConsentDirectoryEntry[];
}

export interface AlumniConsentFreeText {
  /** Server-escaped plain text (escapeFreeText); rendered only as a text node. */
  text: string;
  verified: boolean;
}

export interface AlumniConsentStaffRecord {
  id: string;
  full_name: string | null;
  biography: AlumniConsentFreeText | null;
  achievements: AlumniConsentFreeText[];
  external_profile: { destination_class: string; url: string } | null;
  /** Fields the server released to this STAFF read (CONTACT is never listed). */
  staff_visible_fields: AlumniConsentField[];
}

// ---- Normalisers (deny by default) ----

type Raw = Record<string, unknown>;
const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
const int = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
function oneOf<T extends string>(list: readonly T[], v: unknown): T | null {
  return typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : null;
}
const rows = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isRaw) : []);

function normaliseGrant(purpose: AlumniConsentPurpose, raw: Raw | undefined): AlumniConsentGrantView {
  const state = oneOf(ALUMNI_CONSENT_GRANT_STATES, raw?.state) ?? 'NONE';
  const granted = state === 'GRANTED';
  return {
    purpose,
    state,
    version: int(raw?.version),
    audience: granted ? oneOf(ALUMNI_CONSENT_AUDIENCES, raw?.audience) : null,
    window_end: granted ? str(raw?.window_end) : null,
  };
}

export function normaliseGrantStates(body: unknown, alumniId: string): AlumniConsentGrantStates {
  const raw = isRaw(body) ? body : {};
  const byPurpose = new Map<unknown, Raw>(rows(raw.grants).map((g): [unknown, Raw] => [g.purpose, g]));
  const dir = isRaw(raw.directory) ? raw.directory : {};
  return {
    alumni_id: str(raw.alumni_id) ?? alumniId,
    // Always all five partitions, in a fixed order: a missing row is NONE.
    grants: ALUMNI_CONSENT_PURPOSES.map((p) => normaliseGrant(p, byPurpose.get(p))),
    directory: {
      state: oneOf(ALUMNI_CONSENT_DIRECTORY_STATES, dir.state) ?? 'PRIVATE',
      version: int(dir.version),
      discoverable: dir.discoverable === true,
    },
  };
}

export function normaliseAwards(body: unknown): AlumniConsentAward[] {
  return rows(body).map((a) => {
    const p = isRaw(a.projection) ? a.projection : null;
    const label = p ? str(p.label) : null;
    return {
      id: str(a.id) ?? '',
      award_ref: str(a.award_ref) ?? '',
      award_version: int(a.award_version),
      projection:
        p && label
          ? { award_ref: str(p.award_ref) ?? '', label, issued_period: str(p.issued_period) ?? '' }
          : null,
    };
  });
}

export function normaliseHistory(body: unknown, alumniId: string): AlumniConsentHistory {
  const raw = isRaw(body) ? body : {};
  const identity = isRaw(raw.identity) ? raw.identity : {};
  const visibility: AlumniConsentVisibilityEntry[] = [];
  for (const v of rows(raw.visibility)) {
    const field = oneOf(ALUMNI_CONSENT_FIELDS, v.field);
    const purpose = oneOf(ALUMNI_CONSENT_PURPOSES, v.purpose);
    const audience = oneOf(ALUMNI_CONSENT_AUDIENCES, v.audience);
    if (!field || !purpose || !audience) continue; // unknown vocabulary is never shown as a grant
    visibility.push({
      field,
      purpose,
      audience,
      version: int(v.version),
      revoked_at: str(v.revoked_at),
      window_end: str(v.window_end),
    });
  }
  const directory: AlumniConsentDirectoryEntry[] = [];
  for (const d of rows(raw.directory)) {
    const state = oneOf(ALUMNI_CONSENT_DIRECTORY_STATES, d.state);
    if (!state || state === 'PRIVATE') continue;
    directory.push({
      version: int(d.version),
      state,
      grant_version: typeof d.grant_version === 'number' ? d.grant_version : null,
      actor_kind: str(d.actor_kind),
      authority: str(d.authority),
      effective_at: str(d.effective_at),
    });
  }
  return {
    identity: { alumni_id: str(identity.alumni_id) ?? alumniId, version: int(identity.version) },
    visibility,
    directory,
  };
}

function freeText(raw: unknown): AlumniConsentFreeText | null {
  if (!isRaw(raw) || typeof raw.text !== 'string') return null;
  // Only an explicit VERIFIED label counts; anything else is "Not verified".
  return { text: raw.text, verified: raw.verification_label === 'VERIFIED' };
}

export function normaliseStaffRecord(body: unknown, alumniId: string): AlumniConsentStaffRecord {
  const raw = isRaw(body) ? body : {};
  const disclosure = isRaw(raw.disclosure) ? raw.disclosure : {};
  const granted = Array.isArray(disclosure.granted_fields) ? disclosure.granted_fields : [];
  const link = isRaw(raw.external_profile) ? raw.external_profile : null;
  const linkUrl = link ? str(link.url) : null;
  return {
    id: str(raw.id) ?? alumniId,
    full_name: str(raw.full_name),
    biography: freeText(raw.biography),
    achievements: Array.isArray(raw.achievements)
      ? raw.achievements.map(freeText).filter((t): t is AlumniConsentFreeText => t !== null)
      : [],
    external_profile:
      link && linkUrl ? { destination_class: str(link.destination_class) ?? '', url: linkUrl } : null,
    // A field is staff-visible only when the server listed it; CONTACT never is.
    staff_visible_fields: granted
      .map((f) => oneOf(ALUMNI_CONSENT_FIELDS, f))
      .filter((f): f is AlumniConsentField => f !== null && f !== 'CONTACT'),
  };
}

// ---- Calls ----

const path = (alumniId: string, tail = '') => `/alumni/${encodeURIComponent(alumniId)}${tail}`;

/** GET /alumni/:id/grant-states — purpose grant and directory states, no values. */
export async function fetchAlumniGrantStates(alumniId: string): Promise<AlumniConsentGrantStates> {
  const { data } = await backendApi.get<unknown>(path(alumniId, '/grant-states'));
  return normaliseGrantStates(data, alumniId);
}

/** GET /alumni/:id/history — separately versioned, attributable history. */
export async function fetchAlumniConsentHistory(alumniId: string): Promise<AlumniConsentHistory> {
  const { data } = await backendApi.get<unknown>(path(alumniId, '/history'));
  return normaliseHistory(data, alumniId);
}

/** GET /alumni/:id/awards — award associations projected from academic authority. */
export async function fetchAlumniAwards(alumniId: string): Promise<AlumniConsentAward[]> {
  const { data } = await backendApi.get<unknown>(path(alumniId, '/awards'));
  return normaliseAwards(data);
}

/** GET /alumni/:id — the staff read, already filtered by the alumnus's STAFF field grants. */
export async function fetchAlumniConsentStaffRecord(alumniId: string): Promise<AlumniConsentStaffRecord> {
  const { data } = await backendApi.get<unknown>(path(alumniId));
  return normaliseStaffRecord(data, alumniId);
}

// ---- Failure classification (clients discriminate by code, then status) ----

export type AlumniConsentFailure = 'denied' | 'unavailable' | 'error';

const DISABLED_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);

export function classifyAlumniConsentError(error: unknown): AlumniConsentFailure {
  const response = isRaw(error) && isRaw(error.response) ? error.response : null;
  if (!response) return 'error';
  const body = isRaw(response.data) ? response.data : {};
  const code = str(isRaw(body.error) ? body.error.code : body.code);
  if (code && DISABLED_CODES.has(code)) return 'unavailable';
  // Denied and non-existent look the same (no presence leakage).
  if (response.status === 403 || response.status === 404) return 'denied';
  return 'error';
}
