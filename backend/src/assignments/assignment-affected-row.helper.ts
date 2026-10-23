import { NotFoundException } from '@nestjs/common';

/**
 * A tenant-predicated deleteMany/updateMany that matched nothing means the row
 * was removed concurrently after the authorizing read; report 404 rather than a
 * successful `{ deleted: true }` for work this request did not do.
 */
export async function requireAffectedRow(
  write: Promise<{ count: number }>,
  message: string,
): Promise<void> {
  const { count } = await write;
  if (count < 1) throw new NotFoundException(message);
}
