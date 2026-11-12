import { backendApi } from '@/lib/backend-api';
import {
  decodeLibraryPage,
  decodeLibraryRecord,
  intentHeaders,
  textOrNull,
  type LibraryPage,
} from './library-request';

/**
 * FR-006 Copies and licences view (US-23.2 / US-23.3). Fields are exactly what
 * the backend list and mutation routes return (library-copies.controller.ts,
 * library-licences.controller.ts; Prisma models library_copies and
 * library_licences). The copy list carries status and custody version; the
 * custody history is a separate read (GET /library/copies/:id/custody). The
 * licence list carries the seat limit and `active_seats`, the count of seats
 * not yet released.
 */
export const LIBRARY_COPY_CONDITIONS = ['good', 'fair', 'poor', 'damaged'] as const;
export type LibraryCopyCondition = (typeof LIBRARY_COPY_CONDITIONS)[number];

export interface LibraryCopy {
  id: string;
  title_id: string;
  copy_identifier: string;
  condition: string;
  status: string;
  custody_version: number;
  retired_at: string | null;
}

export interface LibraryLicence {
  id: string;
  entitlement_ref: string;
  concurrency_limit: number;
  expires_at: string;
  version: number;
  /** Seats currently held (released_at is null); null when not returned. */
  active_seats: number | null;
}

export const LIBRARY_LIST_PAGE_SIZE = 25;

export function toLibraryCopy(r: Record<string, unknown>): LibraryCopy {
  return {
    id: String(r.id ?? ''),
    title_id: String(r.title_id ?? ''),
    copy_identifier: String(r.copy_identifier ?? ''),
    condition: String(r.condition ?? ''),
    status: String(r.status ?? ''),
    custody_version: Number(r.custody_version ?? 0),
    retired_at: textOrNull(r.retired_at),
  };
}

export function toLibraryLicence(r: Record<string, unknown>): LibraryLicence {
  return {
    id: String(r.id ?? ''),
    entitlement_ref: String(r.entitlement_ref ?? ''),
    concurrency_limit: Number(r.concurrency_limit ?? 0),
    expires_at: String(r.expires_at ?? ''),
    version: Number(r.version ?? 0),
    active_seats: typeof r.active_seats === 'number' ? r.active_seats : null,
  };
}

function pageParams(cursor: string | null) {
  const params = new URLSearchParams({ limit: String(LIBRARY_LIST_PAGE_SIZE) });
  if (cursor) params.set('cursor', cursor);
  return params;
}

export async function fetchLibraryCopiesPage(
  cursor: string | null,
): Promise<LibraryPage<LibraryCopy>> {
  const { data } = await backendApi.get(`/library/copies?${pageParams(cursor)}`);
  return decodeLibraryPage(data, toLibraryCopy);
}

/**
 * FR-006 desk lookup: the copy carrying this exact identifier in the caller's
 * school, or null when none does. The server filters; nothing is matched here.
 */
export async function findLibraryCopyByIdentifier(identifier: string): Promise<LibraryCopy | null> {
  const params = new URLSearchParams({ limit: '1', copy_identifier: identifier });
  const { data } = await backendApi.get(`/library/copies?${params}`);
  return decodeLibraryPage(data, toLibraryCopy).rows[0] ?? null;
}

export async function fetchLibraryLicencesPage(
  cursor: string | null,
): Promise<LibraryPage<LibraryLicence>> {
  const { data } = await backendApi.get(`/library/licences?${pageParams(cursor)}`);
  return decodeLibraryPage(data, toLibraryLicence);
}

export interface RegisterLibraryCopyInput {
  title_id: string;
  copy_identifier: string;
  condition: LibraryCopyCondition;
}

/** POST /library/copies (RegisterLibraryCopyDto); the school comes from scope. */
export async function registerLibraryCopy(
  input: RegisterLibraryCopyInput,
  intentId: string,
): Promise<LibraryCopy> {
  const { data } = await backendApi.post(
    '/library/copies',
    { ...input, intent_id: intentId },
    intentHeaders(intentId),
  );
  return toLibraryCopy(decodeLibraryRecord(data));
}

/** POST /library/copies/:id/retire at the custody version the screen read. */
export async function retireLibraryCopy(
  copy: Pick<LibraryCopy, 'id' | 'custody_version'>,
  intentId: string,
): Promise<LibraryCopy> {
  const { data } = await backendApi.post(
    `/library/copies/${encodeURIComponent(copy.id)}/retire`,
    { expected_version: copy.custody_version, intent_id: intentId },
    intentHeaders(intentId),
  );
  return toLibraryCopy(decodeLibraryRecord(data));
}

export interface RegisterLibraryLicenceInput {
  entitlement_ref: string;
  concurrency_limit: number;
  /** ISO 8601 instant. */
  expires_at: string;
}

/** POST /library/licences (RegisterLibraryLicenceDto). */
export async function registerLibraryLicence(
  input: RegisterLibraryLicenceInput,
  intentId: string,
): Promise<LibraryLicence> {
  const { data } = await backendApi.post(
    '/library/licences',
    { ...input, intent_id: intentId },
    intentHeaders(intentId),
  );
  return toLibraryLicence(decodeLibraryRecord(data));
}

/**
 * Plain-language custody status from the copy status CHECK values. A loan does
 * not change `status` (it bumps the custody version), so `available` means "in
 * circulation", not "on the shelf".
 * OPEN QUESTION (FR-006): the copy list does not say whether a copy is on loan.
 */
export function copyStatusLabel(status: string): string {
  switch (status) {
    case 'available':
      return 'In circulation';
    case 'retired':
      return 'Retired';
    case 'lost':
      return 'Recorded as lost';
    case 'damaged':
      return 'Recorded as damaged';
    default:
      return 'Status not recognised';
  }
}

export function copyConditionLabel(condition: string): string {
  switch (condition) {
    case 'good':
      return 'Good';
    case 'fair':
      return 'Fair';
    case 'poor':
      return 'Poor';
    case 'damaged':
      return 'Damaged';
    default:
      return 'Not recorded';
  }
}

/** True when the licence expiry instant has passed. */
export function isLicenceExpired(licence: LibraryLicence, now = new Date()): boolean {
  const expiry = new Date(licence.expires_at);
  return !Number.isNaN(expiry.getTime()) && expiry.getTime() <= now.getTime();
}
