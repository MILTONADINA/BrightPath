import { BadRequestException } from '@nestjs/common';

type CursorAnchor = Readonly<{ id: string }> | null;
type AnchorLookup = (id: string) => PromiseLike<{ id: string } | null>;

const RFC_4122_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Prove that an opaque cursor names a real row in the caller's complete
 * authority/filter scope before Prisma receives it as a unique cursor.
 * Malformed, missing, and out-of-scope anchors intentionally fail alike.
 */
export async function assertScopedUuidPaginationAnchor(
  cursor: CursorAnchor,
  findAnchor: AnchorLookup,
  invalidMessage = 'Invalid pagination cursor',
): Promise<void> {
  if (!cursor) return;
  if (!RFC_4122_UUID.test(cursor.id)) {
    throw new BadRequestException(invalidMessage);
  }
  const anchor = await findAnchor(cursor.id);
  if (!anchor) throw new BadRequestException(invalidMessage);
}
