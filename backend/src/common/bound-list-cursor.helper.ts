import { timingSafeEqual } from 'node:crypto';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { canonicalDigest, canonicalJson } from './page-consistency.helper';
import { purposeDigest } from './purpose-keys.helper';

/**
 * PREFLIGHT G4.2 (API_DESIGN_SPEC §1 "NestJS Implementation", API-PAGE-AC-001):
 * one integrity-protected LIVE_KEYSET list cursor.
 *
 * A cursor is `c1.<payload>.<mac>`. The payload carries only the last
 * returned key (a value the client already received in `data`). The MAC is
 * HMAC-SHA256 under the server-held `LIST_CURSOR` purpose key (HKDF from
 * ENCRYPTION_KEY, purpose-keys.helper.ts; no new secret) over the version,
 * the endpoint id, the key kind, the canonical filter digest, the tenant, the
 * school scope partition and the payload. Decoding recomputes that MAC from
 * the CURRENT request, so a cursor minted for another endpoint, filter,
 * tenant or school scope, a forged or edited key, an unknown version and a
 * pre-G4.2 bare last key are all refused with the registered
 * PAGE.CURSOR.INVALID (400) before any query; nothing is reset to page one.
 * A cursor never grants access: callers still derive tenant and school
 * predicates from the request on every page.
 */

export const LIST_CURSOR_VERSION = 'c1';
const OPAQUE = 'c1\\.[A-Za-z0-9_-]{1,160}\\.[A-Za-z0-9_-]{43}';
/** Bounded opaque form (payload ≤160, MAC 43). */
export const LIST_CURSOR_PATTERN = new RegExp(`^${OPAQUE}$`);
export const LIST_CURSOR_MAX_LENGTH = 220;

const HEX = '[0-9a-fA-F]';
const LEGACY_ID = `${HEX}{8}-${HEX}{4}-${HEX}{4}-${HEX}{4}-${HEX}{12}`;
/**
 * DTO shapes. Besides the opaque form they admit the pre-G4.2 bare last key
 * (a uuid, or a sequence), so an old client's cursor reaches the decoder and
 * is answered with the typed PAGE.CURSOR.INVALID, never seeks.
 */
export const LIST_CURSOR_ID_DTO_PATTERN = new RegExp(
  `^(?:${OPAQUE}|${LEGACY_ID})$`,
);
export const LIST_CURSOR_SEQUENCE_DTO_PATTERN = new RegExp(
  `^(?:${OPAQUE}|0|[1-9][0-9]{0,8})$`,
);

export const LIST_CURSOR_QUERY_DESCRIPTION =
  'Opaque integrity-bound cursor: the next_cursor of the previous page of the same endpoint, filters and scope';
export const LIST_CURSOR_RESPONSE_DESCRIPTION =
  'Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page';

export type ListCursorKeyKind = 'id' | 'sequence';

export interface ListCursorBinding {
  /** Closed endpoint id, e.g. `GET /finance/fee-items`. */
  endpoint: string;
  keyKind: ListCursorKeyKind;
  /** Every request filter that shapes the result set (undefined dropped). */
  filter: Readonly<Record<string, unknown>>;
  tenantId: string;
  /** School partition the page is read under; null means tenant-wide. */
  schoolIds: readonly string[] | null;
}

function cursorInvalid(): DomainException {
  // No detail: a refusal never echoes the key or the binding it carried.
  return new DomainException(
    ErrorCode.PAGE_CURSOR_INVALID,
    'This page cursor is not valid for this query. Run the query again.',
  );
}

function mac(binding: ListCursorBinding, payload: string): string {
  const schools =
    binding.schoolIds === null ? null : [...binding.schoolIds].sort();
  return purposeDigest(
    'LIST_CURSOR',
    [
      LIST_CURSOR_VERSION,
      binding.endpoint,
      binding.keyKind,
      canonicalDigest(binding.filter),
      binding.tenantId,
      canonicalJson(schools),
      payload,
    ],
    'base64url',
  );
}

function keyMatchesKind(key: unknown, kind: ListCursorKeyKind): boolean {
  if (kind === 'sequence')
    return (
      typeof key === 'number' &&
      Number.isSafeInteger(key) &&
      key >= 0 &&
      key <= 2147483647
    );
  return typeof key === 'string' && key.length > 0 && key.length <= 64;
}

/** Mint the next-page cursor for `lastKey` under the request's binding. */
export function encodeListCursor(
  lastKey: string | number,
  binding: ListCursorBinding,
): string {
  if (!keyMatchesKind(lastKey, binding.keyKind)) throw cursorInvalid();
  const payload = Buffer.from(JSON.stringify({ k: lastKey })).toString(
    'base64url',
  );
  return `${LIST_CURSOR_VERSION}.${payload}.${mac(binding, payload)}`;
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, 'utf8');
  const b = Buffer.from(right, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

function decode(
  cursor: string | undefined,
  binding: ListCursorBinding,
): unknown {
  if (cursor === undefined || cursor === '') return undefined;
  if (
    typeof cursor !== 'string' ||
    cursor.length > LIST_CURSOR_MAX_LENGTH ||
    !LIST_CURSOR_PATTERN.test(cursor)
  )
    throw cursorInvalid();
  const [, payload, tag] = cursor.split('.');
  if (!safeEqual(tag, mac(binding, payload))) throw cursorInvalid();
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    throw cursorInvalid();
  }
  const key = (parsed as { k?: unknown } | null)?.k;
  if (!keyMatchesKind(key, binding.keyKind)) throw cursorInvalid();
  return key;
}

/** Last returned id for an `id`-keyed list, or undefined on a first page. */
export function decodeListCursorId(
  cursor: string | undefined,
  binding: ListCursorBinding & { keyKind: 'id' },
): string | undefined {
  return decode(cursor, binding) as string | undefined;
}

/** Last returned sequence for a `sequence`-keyed list, or undefined. */
export function decodeListCursorSequence(
  cursor: string | undefined,
  binding: ListCursorBinding & { keyKind: 'sequence' },
): number | undefined {
  return decode(cursor, binding) as number | undefined;
}
