// Feature 45 (FR-001..FR-004, US-45.1..US-45.3) grant-bound alumni directory.
// Calls the NestJS backend only, never Supabase.
//
// Wire types are HAND-MIRRORED from
// backend/src/alumni/dto/alumni-directory-mentorship.dto.ts
// (AlumniDirectoryPageDto, AlumniDirectoryCountDto, AlumniDirectoryEntryDto,
// AlumniDirectorySearchQueryDto, AlumniDirectoryExportDto) until the
// integrator regenerates the OpenAPI projection. Do not add fields here that
// the backend DTO does not declare.
//
// Privacy rules enforced in this module:
// - No contact point (email, phone) is a search parameter (FR-002). Only the
//   six declared filter fields can be serialised; anything else is dropped.
// - Nothing here caches or persists directory data (Security, Privacy &
//   Offline: online-only, no offline cache approved). Every call is a fresh
//   server read so a withdrawal applies on the next request (FR-003).
// - A lookup answers 404 ALUMNI.DIRECTORY.NOT_FOUND for hidden, unpublished,
//   out-of-scope and absent alike; callers must not distinguish them.
// Error discrimination (by code, never by HTTP status) lives in
// pages/alumni/directory/directory-errors.ts.

import { backendApi } from './backendApi';

/** Hard upper bound of a directory page (API Requirements). */
export const ALUMNI_DIRECTORY_PAGE_MAX = 100;
/** Default page size (25 rows, low bandwidth). */
export const ALUMNI_DIRECTORY_PAGE_DEFAULT = 25;
/** DTO bounds: at most 20 values per filter, 120 characters per value. */
export const ALUMNI_DIRECTORY_MAX_VALUES_PER_FILTER = 20;
export const ALUMNI_DIRECTORY_MAX_VALUE_LENGTH = 120;

// ---- Wire vocabulary (mirrors graph-alumni-directory-mentorship-policy-helper) ----

export const ALUMNI_DIRECTORY_FIELDS = [
  'NAME',
  'GRADUATION_YEAR',
  'PROGRAMME',
  'INDUSTRY',
  'EMPLOYER',
  'LOCATION_COUNTRY',
  'MENTORSHIP_AVAILABILITY',
] as const;
export type AlumniDirectoryField = (typeof ALUMNI_DIRECTORY_FIELDS)[number];

/** The only fields the backend accepts as filters; contact points never are. */
export type AlumniDirectoryFilterField = Exclude<AlumniDirectoryField, 'NAME'>;

/** Field -> query key of AlumniDirectorySearchQueryDto. Closed mapping. */
export const ALUMNI_DIRECTORY_FILTER_QUERY_KEY: Record<AlumniDirectoryFilterField, string> = {
  GRADUATION_YEAR: 'graduationYear',
  PROGRAMME: 'programme',
  INDUSTRY: 'industry',
  EMPLOYER: 'employer',
  LOCATION_COUNTRY: 'locationCountry',
  MENTORSHIP_AVAILABILITY: 'mentorshipAvailability',
};

export const ALUMNI_DIRECTORY_PURPOSES = [
  'DIRECTORY',
  'MENTORSHIP',
  'RECRUITMENT',
  'RESEARCH',
  'FUNDRAISING',
] as const;
export type AlumniDirectoryPurpose = (typeof ALUMNI_DIRECTORY_PURPOSES)[number];

// ---- Wire types (hand-mirrored, exact) ----

/** AlumniDirectoryEntryDto: only fields published to the caller audience+purpose. */
export interface AlumniDirectoryEntry {
  profileId: string;
  fields: Record<string, string | null>;
}

/** AlumniDirectoryPageDto. `disclosed` false means rows and count are suppressed. */
export interface AlumniDirectoryPage {
  data: AlumniDirectoryEntry[];
  disclosed: boolean;
  nextCursor: string | null;
}

/** AlumniDirectoryCountDto. `count` is null whenever not disclosed. */
export interface AlumniDirectoryCount {
  disclosed: boolean;
  count: number | null;
}

export type AlumniDirectoryFilters = Partial<Record<AlumniDirectoryFilterField, string[]>>;

export interface AlumniDirectorySearchParams {
  purpose?: AlumniDirectoryPurpose;
  filters?: AlumniDirectoryFilters;
  limit?: number;
  after?: string | null;
}

/**
 * Thrown when a 2xx body does not have the DTO shape. The screen treats it as
 * indeterminate (nothing shown) rather than guessing what the server meant.
 */
export class AlumniDirectoryShapeError extends Error {
  constructor(what: string) {
    super(`Unexpected ${what} response shape`);
    this.name = 'AlumniDirectoryShapeError';
  }
}

// ---- Parsing (strict: anything malformed is a shape error, never a guess) ----

type Row = Record<string, unknown>;

function asRow(v: unknown): Row | null {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Row) : null;
}

function toEntry(v: unknown): AlumniDirectoryEntry {
  const r = asRow(v);
  const fields = asRow(r?.fields);
  if (!r || typeof r.profileId !== 'string' || !fields) {
    throw new AlumniDirectoryShapeError('directory entry');
  }
  const out: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value === 'string' || value === null) out[key] = value;
  }
  return { profileId: r.profileId, fields: out };
}

export function parseDirectoryPage(body: unknown): AlumniDirectoryPage {
  const r = asRow(body);
  if (!r || typeof r.disclosed !== 'boolean' || !Array.isArray(r.data)) {
    throw new AlumniDirectoryShapeError('directory page');
  }
  const data = r.data.slice(0, ALUMNI_DIRECTORY_PAGE_MAX).map(toEntry);
  // A suppressed page never shows rows, whatever the body carried.
  return {
    data: r.disclosed ? data : [],
    disclosed: r.disclosed,
    nextCursor: r.disclosed && typeof r.nextCursor === 'string' ? r.nextCursor : null,
  };
}

export function parseDirectoryCount(body: unknown): AlumniDirectoryCount {
  const r = asRow(body);
  if (!r || typeof r.disclosed !== 'boolean') {
    throw new AlumniDirectoryShapeError('directory count');
  }
  const count =
    r.disclosed && typeof r.count === 'number' && Number.isInteger(r.count) && r.count >= 0
      ? r.count
      : null;
  if (r.disclosed && count === null) throw new AlumniDirectoryShapeError('directory count');
  return { disclosed: r.disclosed, count };
}

// ---- Query building ----

function clampLimit(limit: number | undefined): number {
  const n = Number.isInteger(limit) ? (limit as number) : ALUMNI_DIRECTORY_PAGE_DEFAULT;
  return Math.min(Math.max(n, 1), ALUMNI_DIRECTORY_PAGE_MAX);
}

/**
 * Repeated keys (`?programme=a&programme=b`) so a value containing a comma is
 * not split. Only the closed filter mapping is serialised.
 */
export function directoryQuery(
  params: Omit<AlumniDirectorySearchParams, 'limit' | 'after'>,
): URLSearchParams {
  const q = new URLSearchParams();
  q.set('purpose', params.purpose ?? 'DIRECTORY');
  const filters = params.filters ?? {};
  for (const field of Object.keys(ALUMNI_DIRECTORY_FILTER_QUERY_KEY) as AlumniDirectoryFilterField[]) {
    const values = filters[field];
    if (!values?.length) continue;
    const key = ALUMNI_DIRECTORY_FILTER_QUERY_KEY[field];
    values
      .map((v) => v.trim())
      .filter((v) => v.length > 0 && v.length <= ALUMNI_DIRECTORY_MAX_VALUE_LENGTH)
      .slice(0, ALUMNI_DIRECTORY_MAX_VALUES_PER_FILTER)
      .forEach((v) => q.append(key, v));
  }
  return q;
}

// ---- Calls ----

export async function searchDirectory(
  params: AlumniDirectorySearchParams = {},
  signal?: AbortSignal,
): Promise<AlumniDirectoryPage> {
  const q = directoryQuery(params);
  q.set('limit', String(clampLimit(params.limit)));
  if (params.after) q.set('after', params.after);
  const { data } = await backendApi.get<unknown>('/alumni/directory', { params: q, signal });
  return parseDirectoryPage(data);
}

export async function countDirectory(
  params: Omit<AlumniDirectorySearchParams, 'limit' | 'after'> = {},
  signal?: AbortSignal,
): Promise<AlumniDirectoryCount> {
  const { data } = await backendApi.get<unknown>('/alumni/directory/count', {
    params: directoryQuery(params),
    signal,
  });
  return parseDirectoryCount(data);
}

/** 404 ALUMNI.DIRECTORY.NOT_FOUND = not published to the caller (or absent). */
export async function lookupDirectoryProfile(
  profileId: string,
  purpose: AlumniDirectoryPurpose = 'DIRECTORY',
  signal?: AbortSignal,
): Promise<AlumniDirectoryEntry> {
  const { data } = await backendApi.get<unknown>(
    `/alumni/directory/${encodeURIComponent(profileId)}`,
    { params: { purpose }, signal },
  );
  return toEntry(data);
}

/** One id per user intent; reuse it unchanged on retry. */
export function newDirectoryIntentId(): string {
  return crypto.randomUUID();
}

/**
 * POST /alumni/directory/exports. Exports are off (OWNER-EXPORT-001): the
 * backend answers the registered disabled-operation response, which the
 * caller classifies by code. The Idempotency-Key header and body intent_id
 * carry the same value.
 */
export async function requestDirectoryExport(
  intentId: string,
  purpose: AlumniDirectoryPurpose = 'DIRECTORY',
): Promise<void> {
  await backendApi.post(
    '/alumni/directory/exports',
    { intent_id: intentId, purpose },
    { headers: { 'Idempotency-Key': intentId } },
  );
}
