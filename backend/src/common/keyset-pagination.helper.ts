import { BadRequestException } from '@nestjs/common';

export interface CreatedAtCursor {
  id: string;
  /** Version 3 cursors point at the first row not returned to the client. */
  inclusive?: true;
}

type CursorRow = { id: string; created_at: Date | string | null };

const INVALID_CURSOR = 'Invalid pagination cursor';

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
      return { id: parsed.id, inclusive: true };
    } else {
      throw new Error(INVALID_CURSOR);
    }
    return { id: parsed.id };
  } catch {
    throw new BadRequestException(INVALID_CURSOR);
  }
}

/** A cursor position named by a caller outside the createdAt cursor codec. */
export function callerCursor(id: string): CreatedAtCursor {
  return { id };
}

export function createdAtCursorArgs(cursor: CreatedAtCursor | null): {
  cursor?: { id: string };
  skip?: number;
} {
  return cursor
    ? { cursor: { id: cursor.id }, skip: cursor.inclusive ? 0 : 1 }
    : {};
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
