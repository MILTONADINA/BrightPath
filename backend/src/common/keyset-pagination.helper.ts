import { BadRequestException } from '@nestjs/common';

export interface CreatedAtCursor {
  createdAt: Date | null;
  id: string;
}

type CursorDirection = 'asc' | 'desc';
type CursorRow = { id: string; created_at: Date | string | null };

const INVALID_CURSOR = 'Invalid pagination cursor';

export function encodeCreatedAtCursor(row: CursorRow): string {
  const createdAt =
    row.created_at === null
      ? null
      : row.created_at instanceof Date
        ? row.created_at.toISOString()
        : new Date(row.created_at).toISOString();
  return Buffer.from(
    JSON.stringify({ version: 1, createdAt, id: row.id }),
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
    };
    if (
      parsed.version !== 1 ||
      typeof parsed.id !== 'string' ||
      parsed.id.length === 0 ||
      (parsed.createdAt !== null && typeof parsed.createdAt !== 'string')
    ) {
      throw new Error(INVALID_CURSOR);
    }
    const createdAt =
      parsed.createdAt === null ? null : new Date(parsed.createdAt);
    if (createdAt && Number.isNaN(createdAt.getTime())) {
      throw new Error(INVALID_CURSOR);
    }
    return { createdAt, id: parsed.id };
  } catch {
    throw new BadRequestException(INVALID_CURSOR);
  }
}

export function createdAtCursorFilter(
  cursor: CreatedAtCursor | null,
  direction: CursorDirection,
  nullable = false,
): Record<string, unknown> {
  if (!cursor) return {};
  const comparison = direction === 'desc' ? 'lt' : 'gt';
  if (cursor.createdAt === null) {
    if (!nullable) throw new BadRequestException(INVALID_CURSOR);
    return { created_at: null, id: { [comparison]: cursor.id } };
  }
  const clauses: Record<string, unknown>[] = [
    { created_at: { [comparison]: cursor.createdAt } },
    { created_at: cursor.createdAt, id: { [comparison]: cursor.id } },
  ];
  if (nullable && direction === 'desc') clauses.push({ created_at: null });
  return { OR: clauses };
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
