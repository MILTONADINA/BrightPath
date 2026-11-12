import { createHash } from 'node:crypto';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';

/**
 * Feature 37 FR-008 / FR-009 (BP-PAGE-COMPLETENESS-001): every list declares
 * its page-consistency semantics, caps a page at 100 rows, and hands out an
 * opaque cursor that is bound to the principal, tenant, canonical query and
 * (for SNAPSHOT) the snapshot id and expiry that produced it.
 *
 * - LIVE_KEYSET: index-backed keyset over live rows. Pages are duplicate-free
 *   and ordered, but a traversal is NOT a historical cohort and never carries
 *   a completeness total (O-52-3).
 * - SNAPSHOT: every page is bound to one stable authorized cohort; a change of
 *   cohort or an expired snapshot answers PAGE.SNAPSHOT.EXPIRED (typed restart).
 * - STATIC_BOUNDED: a closed catalogue that fits in one bounded read.
 */
export type PageConsistency = 'LIVE_KEYSET' | 'SNAPSHOT' | 'STATIC_BOUNDED';

export const PAGE_LIMIT_DEFAULT = 25;
export const PAGE_LIMIT_MAX = 100;

/** Clamp a requested page size into 1..100 (default 25). */
export function clampPageLimit(requested?: number | null): number {
  if (requested == null || !Number.isFinite(requested)) {
    return PAGE_LIMIT_DEFAULT;
  }
  const whole = Math.trunc(requested);
  if (whole < 1) return PAGE_LIMIT_DEFAULT;
  return Math.min(PAGE_LIMIT_MAX, whole);
}

/** Canonical JSON: keys sorted at every depth, undefined dropped. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries
    .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`)
    .join(',')}}`;
}

/** SHA-256 hex digest of the canonical form of a value. */
export function canonicalDigest(value: unknown): string {
  return createHash('sha256').update(canonicalJson(value)).digest('hex');
}

/** Everything a cursor is bound to. Never serialised in clear text. */
export interface CursorBinding {
  principalId: string;
  /** null only for the closed platform control-plane class. */
  tenantId: string | null;
  /** canonicalDigest of the filters, scope and sort that define the query. */
  queryDigest: string;
  consistency: PageConsistency;
  /** SNAPSHOT only: the bound snapshot id. */
  snapshotId?: string;
}

interface CursorPayload {
  v: 4;
  /** Row id of the first unreturned row (keyset seek position). */
  at: string;
  /** Binding digest. */
  b: string;
  /** Expiry, epoch milliseconds. */
  exp: number;
}

/** Live cursors expire so a stale one cannot be replayed indefinitely. */
export const LIVE_CURSOR_TTL_MS = 15 * 60 * 1000;
const MAX_CURSOR_LENGTH = 2048;

function bindingDigest(binding: CursorBinding): string {
  return canonicalDigest({
    p: binding.principalId,
    t: binding.tenantId,
    q: binding.queryDigest,
    c: binding.consistency,
    s: binding.snapshotId ?? null,
  });
}

function cursorInvalid(): DomainException {
  // No detail: a cursor failure never echoes ids or the binding it carried.
  return new DomainException(
    ErrorCode.PAGE_CURSOR_INVALID,
    'This page cursor is not valid for this query. Run the query again.',
  );
}

export function encodeBoundCursor(
  rowId: string,
  binding: CursorBinding,
  expiresAtMs: number,
): string {
  const payload: CursorPayload = {
    v: 4,
    at: rowId,
    b: bindingDigest(binding),
    exp: expiresAtMs,
  };
  return Buffer.from(JSON.stringify(payload)).toString('base64url');
}

/**
 * Decode a cursor and prove it belongs to this principal, tenant, query and
 * snapshot. Any mismatch, expiry or malformation is PAGE.CURSOR.INVALID (400)
 * and returns no data. Returns the keyset seek row id, or null with no cursor.
 */
export function decodeBoundCursor(
  cursor: string | undefined,
  binding: CursorBinding,
  nowMs: number,
): string | null {
  if (!cursor) return null;
  if (cursor.length > MAX_CURSOR_LENGTH) throw cursorInvalid();
  let parsed: Partial<CursorPayload>;
  try {
    parsed = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    ) as Partial<CursorPayload>;
  } catch {
    throw cursorInvalid();
  }
  if (
    parsed === null ||
    typeof parsed !== 'object' ||
    parsed.v !== 4 ||
    typeof parsed.at !== 'string' ||
    parsed.at.length === 0 ||
    typeof parsed.b !== 'string' ||
    typeof parsed.exp !== 'number'
  ) {
    throw cursorInvalid();
  }
  if (parsed.b !== bindingDigest(binding)) throw cursorInvalid();
  if (parsed.exp <= nowMs) throw cursorInvalid();
  return parsed.at;
}

/** Typed restart for a SNAPSHOT whose cohort expired or moved. */
export function snapshotExpired(): DomainException {
  return new DomainException(
    ErrorCode.PAGE_SNAPSHOT_EXPIRED,
    'The snapshot behind this traversal expired or changed. Create a new snapshot and restart from the first page.',
    { restart: 'CREATE_NEW_SNAPSHOT' },
  );
}

/**
 * FR-009: a SNAPSHOT page is served only while the snapshot is unexpired and
 * the bound cohort still has exactly the recorded size. A drifted cohort is a
 * typed restart, never a silently different cohort.
 */
export function assertSnapshotStable(
  snapshot: { expires_at: Date; cohort_count: number },
  liveCohortCount: number,
  nowMs: number,
): void {
  if (snapshot.expires_at.getTime() <= nowMs) throw snapshotExpired();
  if (snapshot.cohort_count !== liveCohortCount) throw snapshotExpired();
}

export interface PageMeta {
  consistency: PageConsistency;
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
  /** SNAPSHOT only (O-52-3): the authorized cohort size and its as-of time. */
  cohort?: { total: number; as_of: string; snapshot_id: string };
  /** LIVE_KEYSET pages state that they are not a complete cohort. */
  complete_cohort: boolean;
}

/**
 * Slice a `take: limit + 1` result into one page. The next cursor points at
 * the first unreturned row so deleting the last returned row cannot break the
 * continuation.
 */
export function toBoundPage<T extends { id: string }>(
  rows: T[],
  limit: number,
  binding: CursorBinding,
  expiresAtMs: number,
  cohort?: PageMeta['cohort'],
): { data: T[]; meta: PageMeta } {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const firstUnseen = hasMore ? rows[limit] : undefined;
  return {
    data,
    meta: {
      consistency: binding.consistency,
      limit,
      hasMore,
      nextCursor: firstUnseen
        ? encodeBoundCursor(firstUnseen.id, binding, expiresAtMs)
        : null,
      ...(binding.consistency === 'SNAPSHOT' && cohort ? { cohort } : {}),
      complete_cohort: binding.consistency === 'SNAPSHOT' && !!cohort,
    },
  };
}
