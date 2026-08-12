import { BadRequestException } from '@nestjs/common';

export interface CreatedAtCursor {
  id: string;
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
    };
    if (typeof parsed.id !== 'string' || parsed.id.length === 0) {
      throw new Error(INVALID_CURSOR);
    }

    // Version 1 cursors are accepted during rollout, but their truncated
    // timestamp is deliberately ignored. The unique id lets the database
    // recover the original timestamptz(6) value without precision loss.
    if (parsed.version === 1) {
      if (
        parsed.createdAt !== null &&
        (typeof parsed.createdAt !== 'string' ||
          Number.isNaN(new Date(parsed.createdAt).getTime()))
      ) {
        throw new Error(INVALID_CURSOR);
      }
    } else if (parsed.version !== 2 || parsed.createdAt !== undefined) {
      throw new Error(INVALID_CURSOR);
    }
    return { id: parsed.id };
  } catch {
    throw new BadRequestException(INVALID_CURSOR);
  }
}

export function createdAtCursorArgs(
  cursor: CreatedAtCursor | null,
): { cursor?: { id: string }; skip?: number } {
  return cursor ? { cursor: { id: cursor.id }, skip: 1 } : {};
}

export function toCursorPage<T extends CursorRow>(
  rows: T[],
  limit: number,
  total: number,
) {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const boundary = data.at(-1);
  return {
    data,
    meta: {
      total,
      limit,
      hasMore,
      nextCursor: hasMore && boundary ? encodeCreatedAtCursor(boundary) : null,
    },
  };
}
