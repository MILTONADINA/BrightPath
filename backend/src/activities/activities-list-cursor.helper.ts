import { createHash } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LeafScope } from './activities-facts.port';

/**
 * LIVE_KEYSET cursor for the BP-ACTIVITY list reads (feature 03, API
 * Requirements). Rows are ordered by (created_at DESC, id DESC); the cursor is
 * the last row's key plus a digest of the list kind, the caller's tenant and
 * leaf, and the filters. A cursor that does not decode, carries a malformed
 * key, or was minted for another list, scope or filter set answers 400
 * VALIDATION.FIELD_INVALID. The digest is a binding, not a secret: the query is
 * still predicated on tenant_id + organization_id (FR-008), so a forged cursor
 * can only move within the caller's own scope.
 */
export const ACTIVITY_LIST_DEFAULT_LIMIT = 25;
export const ACTIVITY_LIST_MAX_LIMIT = 100;

export type ActivityListKind = 'events' | 'participations' | 'results';

export interface ActivityListKey {
  createdAt: Date;
  id: string;
}

interface CursorPayload {
  v: 1;
  t: string;
  i: string;
  d: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_CURSOR_LENGTH = 512;

/** Default 25, never above 100, never below 1 (explicitly bounded list). */
export function clampActivityListLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) {
    return ACTIVITY_LIST_DEFAULT_LIMIT;
  }
  return Math.min(Math.max(Math.trunc(limit), 1), ACTIVITY_LIST_MAX_LIMIT);
}

function bindingDigest(
  kind: ActivityListKind,
  scope: LeafScope,
  filters: Readonly<Record<string, string | undefined>>,
): string {
  const filterPart = Object.keys(filters)
    .sort()
    .map((key) => `${key}=${filters[key] ?? ''}`)
    .join('&');
  return createHash('sha256')
    .update(
      `${kind}|${scope.tenantId}|${scope.organizationId}|${filterPart}`,
      'utf8',
    )
    .digest('base64url')
    .slice(0, 22);
}

function badCursor(): DomainException {
  return new DomainException(
    ErrorCode.VALIDATION_FIELD_INVALID,
    'The cursor is not valid for this list.',
  );
}

export function encodeActivityListCursor(
  kind: ActivityListKind,
  scope: LeafScope,
  filters: Readonly<Record<string, string | undefined>>,
  key: ActivityListKey,
): string {
  const payload: CursorPayload = {
    v: 1,
    t: key.createdAt.toISOString(),
    i: key.id,
    d: bindingDigest(kind, scope, filters),
  };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

/** Undefined cursor = first page. Any defect in a supplied cursor is a 400. */
export function decodeActivityListCursor(
  kind: ActivityListKind,
  scope: LeafScope,
  filters: Readonly<Record<string, string | undefined>>,
  cursor: string | undefined,
): ActivityListKey | undefined {
  if (cursor === undefined) return undefined;
  if (
    cursor.length === 0 ||
    cursor.length > MAX_CURSOR_LENGTH ||
    !/^[A-Za-z0-9_-]+$/.test(cursor)
  ) {
    throw badCursor();
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    throw badCursor();
  }
  if (typeof parsed !== 'object' || parsed === null) throw badCursor();
  const payload = parsed as Partial<CursorPayload>;
  if (
    payload.v !== 1 ||
    typeof payload.t !== 'string' ||
    typeof payload.i !== 'string' ||
    typeof payload.d !== 'string' ||
    !UUID.test(payload.i)
  ) {
    throw badCursor();
  }
  const createdAt = new Date(payload.t);
  if (
    Number.isNaN(createdAt.getTime()) ||
    createdAt.toISOString() !== payload.t
  ) {
    throw badCursor();
  }
  if (payload.d !== bindingDigest(kind, scope, filters)) throw badCursor();
  return { createdAt, id: payload.i };
}

/** Keyset predicate strictly after `key` in (created_at DESC, id DESC) order. */
export function activityKeysetWhere(key: ActivityListKey | undefined) {
  if (!key) return {};
  return {
    OR: [
      { created_at: { lt: key.createdAt } },
      { created_at: key.createdAt, id: { lt: key.id } },
    ],
  };
}

export const ACTIVITY_KEYSET_ORDER = [
  { created_at: 'desc' as const },
  { id: 'desc' as const },
];

/** Splits the limit+1 probe row off and mints the next cursor from the last kept row. */
export function activityPage<T extends { id: string; created_at: Date }>(
  rows: T[],
  limit: number,
  mint: (key: ActivityListKey) => string,
): { rows: T[]; has_more: boolean; next_cursor: string | null } {
  const has_more = rows.length > limit;
  const kept = has_more ? rows.slice(0, limit) : rows;
  const last = kept[kept.length - 1];
  return {
    rows: kept,
    has_more,
    next_cursor:
      has_more && last
        ? mint({ createdAt: last.created_at, id: last.id })
        : null,
  };
}

/** Limit, decoded cursor key and a cursor minter bound to this list, scope and filters. */
export function activityListPaging(
  kind: ActivityListKind,
  scope: LeafScope,
  filters: Readonly<Record<string, string | undefined>>,
  query: { limit?: number; cursor?: string },
) {
  return {
    limit: clampActivityListLimit(query.limit),
    key: decodeActivityListCursor(kind, scope, filters, query.cursor),
    mint: (key: ActivityListKey) =>
      encodeActivityListCursor(kind, scope, filters, key),
  };
}

/** FR-008: the two scope predicates every BP-ACTIVITY list query carries. */
export function activityLeafWhere(scope: LeafScope) {
  return { tenant_id: scope.tenantId, organization_id: scope.organizationId };
}
