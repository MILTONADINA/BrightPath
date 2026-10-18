import { BadRequestException } from '@nestjs/common';

export interface TvetPageQuery {
  limit?: number;
  after?: string;
}

interface CursorMap {
  units: { level: number; unitCode: string; id: string };
  partners: { name: string; id: string };
  placements: { startDate: string; id: string };
  trades: { name: string; id: string };
}

type CursorKind = keyof CursorMap;

export function tvetPageLimit(query?: TvetPageQuery): number {
  const limit = query?.limit ?? 100;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new BadRequestException('limit must be an integer between 1 and 100');
  }
  return limit;
}

export function readTvetCursor<K extends CursorKind>(
  raw: string | undefined,
  kind: K,
): CursorMap[K] | undefined {
  if (!raw) return undefined;
  try {
    const envelope = JSON.parse(
      Buffer.from(raw, 'base64url').toString('utf8'),
    ) as { kind?: string; value?: Record<string, unknown> };
    const value = envelope.value;
    const validCommon =
      envelope.kind === kind &&
      value !== undefined &&
      typeof value.id === 'string';
    const valid =
      validCommon &&
      ((kind === 'units' &&
        Number.isInteger(value.level) &&
        typeof value.unitCode === 'string') ||
        ((kind === 'partners' || kind === 'trades') &&
          typeof value.name === 'string') ||
        (kind === 'placements' &&
          typeof value.startDate === 'string' &&
          !Number.isNaN(Date.parse(value.startDate))));
    if (!valid) throw new Error('invalid cursor shape');
    return value as CursorMap[K];
  } catch {
    throw new BadRequestException('Invalid TVET catalog cursor');
  }
}

export function tvetCursorPage<Row, K extends CursorKind>(
  rows: Row[],
  limit: number,
  kind: K,
  cursorFor: (row: Row) => CursorMap[K],
) {
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit);
  const last = data[data.length - 1];
  return {
    data,
    meta: {
      limit,
      hasMore,
      nextCursor:
        hasMore && last
          ? Buffer.from(
              JSON.stringify({ kind, value: cursorFor(last) }),
            ).toString('base64url')
          : null,
    },
  };
}
