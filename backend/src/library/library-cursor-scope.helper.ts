import { BadRequestException } from '@nestjs/common';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
} from '../common/keyset-pagination.helper';

/**
 * A keyset cursor names a row id. Prisma positions on that id before it applies
 * the filters, so a cursor naming a row of another tenant or school would
 * otherwise answer differently from an unknown id: an existence oracle. The
 * cursor is accepted only when its row lies inside the caller's own scope, and
 * every other id is refused identically to a malformed token.
 */
export async function libraryCursorArgs(
  token: string | undefined,
  countInScope: (id: string) => Promise<number>,
) {
  const cursor = decodeCreatedAtCursor(token);
  if (cursor && (await countInScope(cursor.id)) === 0) {
    throw new BadRequestException('Invalid pagination cursor');
  }
  return createdAtCursorArgs(cursor);
}
