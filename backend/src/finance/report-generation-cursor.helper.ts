import { BadRequestException, ConflictException } from '@nestjs/common';

type CursorRow = { id: string; created_at: Date | string | null };

export interface ReportGenerationCursor {
  id: string;
  generation: string;
}

const INVALID_CURSOR = 'Invalid report pagination cursor';

function encodeReportCursor(row: CursorRow, generation: string): string {
  return Buffer.from(
    JSON.stringify({
      version: 1,
      kind: 'report-generation',
      id: row.id,
      position: 'at',
      generation,
    }),
  ).toString('base64url');
}

/**
 * Report cursors bind their row boundary to a fingerprint of every row/value
 * in the materialized cohort. A normal keyset cursor stabilizes ordering only;
 * it cannot stop mutable values or filter membership changing between pages.
 */
export function decodeReportGenerationCursor(
  value?: string,
): ReportGenerationCursor | null {
  if (!value) return null;
  if (value.length > 4096) throw new BadRequestException(INVALID_CURSOR);
  try {
    const parsed = JSON.parse(
      Buffer.from(value, 'base64url').toString('utf8'),
    ) as Record<string, unknown>;
    if (
      parsed.version !== 1 ||
      parsed.kind !== 'report-generation' ||
      parsed.position !== 'at' ||
      typeof parsed.id !== 'string' ||
      parsed.id.length === 0 ||
      typeof parsed.generation !== 'string' ||
      !/^[a-f0-9]{32}$/.test(parsed.generation)
    ) {
      throw new Error(INVALID_CURSOR);
    }
    return { id: parsed.id, generation: parsed.generation };
  } catch {
    throw new BadRequestException(INVALID_CURSOR);
  }
}

export function assertSameReportGeneration(
  cursor: ReportGenerationCursor | null,
  current: string,
): void {
  if (cursor && cursor.generation !== current) {
    throw new ConflictException(
      'The report changed while its pages were being read; restart from the first page',
    );
  }
}

export function toGenerationBoundPage<T extends CursorRow>(
  rows: T[],
  limit: number,
  total: number,
  generation: string,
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
      nextCursor: firstUnseen
        ? encodeReportCursor(firstUnseen, generation)
        : null,
      generation,
    },
  };
}
