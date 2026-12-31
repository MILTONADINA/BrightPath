import { BadRequestException } from '@nestjs/common';

export interface CreatedAtCursor {
  id: string;
  /** Version 3 cursors point at the first row not returned to the client. */
  inclusive?: true;
}

type CursorRow = { id: string; created_at: Date | string | null };

export const INVALID_CURSOR = 'Invalid pagination cursor';

/** The 400 for a cursor that is malformed or cannot position its list. */
export function invalidCursorError(): BadRequestException {
  return new BadRequestException(INVALID_CURSOR);
}

/** What a list answers when the caller's cursor row is not in its scope. */
type WhenAbsent = 'empty' | 'refuse';

interface CallerMarks {
  rowState: readonly string[];
  whenAbsent: WhenAbsent;
}

/**
 * Cursors a caller named, and the Prisma `cursor` objects made from them
 * (API-PAGE-AC-002, keyset-cursor-scope.helper.ts), each with the
 * workflow-state columns its list named and its answer for an absent row.
 * Held by object identity:
 * hand the `cursor` object on as it is, because a rebuilt copy is not checked.
 * A cursor the server builds from a row it has just read is not held here.
 */
const callerSupplied = new WeakMap<object, CallerMarks>();

/**
 * A cursor id a caller named, wherever it did not come through the codec.
 * A list that would read an empty answer as its end asks to `refuse` instead.
 */
export function callerCursor(
  id: string,
  inclusive?: true,
  rowState: readonly string[] = [],
  whenAbsent: WhenAbsent = 'empty',
): CreatedAtCursor {
  const cursor: CreatedAtCursor = inclusive ? { id, inclusive } : { id };
  callerSupplied.set(cursor, { rowState, whenAbsent });
  return cursor;
}

/** True for the Prisma `cursor` object of a caller-supplied cursor. */
export function isCallerCursor(cursor: unknown): cursor is object {
  return (
    typeof cursor === 'object' && cursor !== null && callerSupplied.has(cursor)
  );
}

/** The workflow-state columns named for a caller cursor's own list. */
export function callerRowState(cursor: object): readonly string[] {
  return callerSupplied.get(cursor)?.rowState ?? [];
}

/** True when the cursor's list refuses a row it cannot find in its scope. */
export function callerRefusesAbsent(cursor: object): boolean {
  return callerSupplied.get(cursor)?.whenAbsent === 'refuse';
}

export function encodeCreatedAtCursor(row: CursorRow): string {
  // Prisma materialises PostgreSQL timestamptz(6) as a JavaScript Date, which
  // has only millisecond precision. Serialising created_at here would therefore
  // move a microsecond boundary. Keep only the unique row identity; Prisma (or
  // the raw SQL caller) resolves the exact boundary timestamp inside Postgres.
  return Buffer.from(JSON.stringify({ version: 2, id: row.id })).toString(
    'base64url',
  );
}

function encodeFirstUnseenCursor(row: CursorRow): string {
  return Buffer.from(
    JSON.stringify({ version: 3, id: row.id, position: 'at' }),
  ).toString('base64url');
}

export function decodeCreatedAtCursor(after?: string): CreatedAtCursor | null {
  if (!after) return null;
  if (after.length > 2048) throw new BadRequestException(INVALID_CURSOR);
  try {
    const parsed = JSON.parse(
      Buffer.from(after, 'base64url').toString('utf8'),
    ) as {
      version?: unknown;
      createdAt?: unknown;
      id?: unknown;
      position?: unknown;
    };
    if (typeof parsed.id !== 'string' || parsed.id.length === 0) {
      throw new Error(INVALID_CURSOR);
    }

    // Version 1 cursors are accepted during rollout, but their truncated
    // timestamp is deliberately ignored. The unique id lets the database
    // recover the original timestamptz(6) value without precision loss.
    if (parsed.version === 1) {
      if (
        parsed.position !== undefined ||
        (parsed.createdAt !== null &&
          (typeof parsed.createdAt !== 'string' ||
            Number.isNaN(new Date(parsed.createdAt).getTime())))
      ) {
        throw new Error(INVALID_CURSOR);
      }
    } else if (parsed.version === 2) {
      if (parsed.createdAt !== undefined || parsed.position !== undefined) {
        throw new Error(INVALID_CURSOR);
      }
    } else if (
      parsed.version === 3 &&
      parsed.createdAt === undefined &&
      parsed.position === 'at'
    ) {
      return callerCursor(parsed.id, true);
    } else {
      throw new Error(INVALID_CURSOR);
    }
    return callerCursor(parsed.id);
  } catch {
    throw new BadRequestException(INVALID_CURSOR);
  }
}

export function createdAtCursorArgs(cursor: CreatedAtCursor | null): {
  cursor?: { id: string };
  skip?: number;
} {
  if (!cursor) return {};
  const position = { id: cursor.id };
  const marks = callerSupplied.get(cursor);
  if (marks) callerSupplied.set(position, marks);
  return { cursor: position, skip: cursor.inclusive ? 0 : 1 };
}

/**
 * Prisma args for a list whose cursor is the bare id of the last row the caller
 * holds. `rowState` names the workflow-state columns that list's own actions
 * change between pages. Never a tenant, school, resource, conflict or
 * visibility column.
 */
export function callerCursorArgs(
  id?: string | null,
  rowState?: readonly string[],
): { cursor?: { id: string }; skip?: number } {
  return createdAtCursorArgs(id ? callerCursor(id, undefined, rowState) : null);
}

/** The page returned when the caller has no tenant context (nothing to list). */
export function emptyCursorPage(limit: number) {
  return {
    data: [],
    meta: { total: 0, limit, hasMore: false, nextCursor: null },
  };
}

export function toCursorPage<T extends CursorRow>(
  rows: T[],
  limit: number,
  total: number,
) {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const firstUnseen = hasMore ? rows[limit] : undefined;
  return {
    data,
    meta: {
      total,
      limit,
      hasMore,
      // The cursor is the first unreturned row, so a concurrent deletion of
      // the last returned row cannot invalidate the continuation. Prisma
      // still resolves the exact timestamptz(6) ordering from this live row.
      nextCursor: firstUnseen ? encodeFirstUnseenCursor(firstUnseen) : null,
    },
  };
}
