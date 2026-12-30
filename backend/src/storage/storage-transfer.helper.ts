/**
 * Feature 26 FR-012 (BP-FILE-TRANSFER-001): server-selected transfer.
 *
 * Bytes move only to or from the exact one-purpose capability or proxy that a
 * NestJS reservation or read decision selected. The client never chooses or
 * persists a bucket path or a signed capability, and business metadata and
 * client queues never retain an authority-bearing URL. A transient transfer
 * may USE a provider URL (BP-BLUEPRINT-0398-AC-001); it may not STORE one.
 */
import {
  StorageTransferErrorCode,
  StorageTransferException,
} from './storage-transfer.errors';

/** The server-issued reservation a confirm or transfer is bound to. */
export interface ServerSelectedReservation {
  intentId: string;
  tenantId: string;
  requestedBy: string;
  /** Object key chosen by the server when the reservation was issued. */
  objectPath: string;
  expiresAt: Date;
  consumedAt: Date | null;
}

/**
 * FR-012: the object path is the reservation's server-selected path. A client
 * path that is absent is ignored; one that is present and differs in any way
 * (including an empty string or a case/encoding variant) is refused. The
 * refusal carries no path so neither key leaks into logs or responses.
 */
export function selectServerObjectPath(
  reservation: Pick<ServerSelectedReservation, 'objectPath'>,
  clientPath?: string | null,
): string {
  if (clientPath !== undefined && clientPath !== null) {
    if (clientPath !== reservation.objectPath) {
      throw new StorageTransferException(
        StorageTransferErrorCode.CLIENT_PATH_REFUSED,
        'The object path is selected by the server reservation; a different client path is refused',
      );
    }
  }
  return reservation.objectPath;
}

/** A reservation is usable only while unconsumed and unexpired. */
export function isReservationActive(
  reservation: Pick<ServerSelectedReservation, 'expiresAt' | 'consumedAt'>,
  now: Date,
): boolean {
  return (
    reservation.consumedAt === null &&
    reservation.expiresAt.getTime() > now.getTime()
  );
}

/** Deny-by-default body for the disabled legacy client-path upload route. */
export function refuseLegacyDirectUpload(): never {
  throw new StorageTransferException(
    StorageTransferErrorCode.LEGACY_UPLOAD_DISABLED,
    'Direct client-path uploads are disabled; request a server-issued upload reservation instead',
  );
}

// ---------------------------------------------------------------------------
// Authority-bearing URL detection
// ---------------------------------------------------------------------------

const URL_IN_TEXT =
  /\b[a-z][a-z0-9+.-]*:\/\/[^\s"'<>]+|\/storage\/v1\/[^\s"'<>]+/gi;

/** Provider path segments that are bearer access in themselves. */
const BEARER_PATH_SEGMENTS = [
  '/object/sign/',
  '/object/upload/sign/',
  '/object/public/',
  '/render/image/sign/',
  '/render/image/public/',
];

/** Query parameters that carry signing or bearer authority (lower-cased). */
const AUTHORITY_QUERY_KEYS = new Set<string>([
  'token',
  'access_token',
  'apikey',
  'signature',
  'sig',
  'x-amz-signature',
  'x-amz-credential',
  'x-amz-security-token',
  'x-goog-signature',
  'x-goog-credential',
  'key-pair-id',
]);

/** A compact JWS (three base64url segments, JOSE header) is a signed capability. */
const COMPACT_JWS =
  /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/;

function urlCarriesAuthority(raw: string): boolean {
  const lower = raw.toLowerCase();
  if (BEARER_PATH_SEGMENTS.some((s) => lower.includes(s))) return true;
  const queryStart = lower.indexOf('?');
  const authority = lower.split('/')[2] ?? '';
  if (authority.includes('@')) return true; // userinfo credentials
  if (queryStart < 0) return false;
  const query = lower.slice(queryStart + 1).split('#')[0];
  const keys = query
    .split('&')
    .map((pair) => decodeKey(pair.split('=')[0]))
    .filter((k) => k.length > 0);
  if (keys.some((k) => AUTHORITY_QUERY_KEYS.has(k))) return true;
  // Azure SAS: signed expiry plus signed permissions.
  return keys.includes('se') && keys.includes('sp');
}

function decodeKey(key: string): string {
  try {
    return decodeURIComponent(key).trim();
  } catch {
    return key.trim();
  }
}

/** True when `text` contains a bearer URL or a signed capability token. */
export function containsAuthorityBearingUrl(text: string): boolean {
  if (COMPACT_JWS.test(text)) return true;
  const matches = text.match(URL_IN_TEXT) ?? [];
  return matches.some(urlCarriesAuthority);
}

/** Traversal bounds; exceeding them fails closed. */
export const AUTHORITY_SCAN_LIMITS = Object.freeze({
  maxDepth: 12,
  maxNodes: 5000,
});

export type AuthorityScanResult =
  | { clean: true }
  | { clean: false; pointers: string[]; boundExceeded: boolean };

/**
 * Walk a payload and return JSON pointers (never values) of every string or
 * key carrying authority. A cycle is skipped; exceeding a bound is reported
 * as unclean because an unscanned remainder cannot be proved clean.
 */
export function scanForAuthorityBearingUrls(
  payload: unknown,
): AuthorityScanResult {
  const pointers: string[] = [];
  const seen = new WeakSet<object>();
  let nodes = 0;
  let boundExceeded = false;

  const visit = (value: unknown, pointer: string, depth: number): void => {
    if (boundExceeded) return;
    nodes += 1;
    if (
      nodes > AUTHORITY_SCAN_LIMITS.maxNodes ||
      depth > AUTHORITY_SCAN_LIMITS.maxDepth
    ) {
      boundExceeded = true;
      return;
    }
    if (typeof value === 'string') {
      if (containsAuthorityBearingUrl(value)) pointers.push(pointer || '/');
      return;
    }
    if (value === null || typeof value !== 'object') return;
    if (seen.has(value)) return;
    seen.add(value);
    const entries: Array<[string, unknown]> = Array.isArray(value)
      ? value.map((v, i) => [String(i), v])
      : Object.entries(value as Record<string, unknown>);
    for (const [key, child] of entries) {
      const childPointer = `${pointer}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`;
      if (!Array.isArray(value) && containsAuthorityBearingUrl(key)) {
        pointers.push(`${childPointer}#key`);
      }
      visit(child, childPointer, depth + 1);
    }
  };

  visit(payload, '', 0);
  if (pointers.length === 0 && !boundExceeded) return { clean: true };
  return { clean: false, pointers, boundExceeded };
}

export type AuthorityFreeContext =
  'BUSINESS_METADATA' | 'CLIENT_QUEUE' | 'AUDIT' | 'EXPORT' | 'LOG';

/**
 * FR-012: refuse to retain a payload that carries an authority-bearing URL or
 * signed capability. Details carry only JSON pointers and the context.
 */
export function assertNoAuthorityBearingUrl(
  payload: unknown,
  context: AuthorityFreeContext,
): void {
  const result = scanForAuthorityBearingUrls(payload);
  if (result.clean) return;
  throw new StorageTransferException(
    StorageTransferErrorCode.AUTHORITY_URL_REFUSED,
    'An authority-bearing URL or signed capability cannot be retained in this payload',
    { context, pointers: result.pointers, boundExceeded: result.boundExceeded },
  );
}
