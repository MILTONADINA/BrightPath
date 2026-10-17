import { BadRequestException } from '@nestjs/common';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';

export interface BoardingPageQuery {
  limit?: number;
  after?: string;
}

export function boardingPageArgs(
  query: BoardingPageQuery = {},
  defaultLimit = 100,
) {
  const limit = query.limit ?? defaultLimit;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new BadRequestException('limit must be an integer from 1 to 100');
  }
  const pageCursor = decodeCreatedAtCursor(query.after);
  return { limit, pageCursor, ...createdAtCursorArgs(pageCursor) };
}

export function boardingPage<
  T extends { id: string; created_at: Date | string | null },
>(rows: T[], limit: number, total: number) {
  return { success: true, ...toCursorPage(rows, limit, total) };
}
