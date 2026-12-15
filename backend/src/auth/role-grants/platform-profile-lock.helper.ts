import { Prisma } from '@prisma/client';

/** SEC-124 / INV-AUTHZ-174: hold until commit, including mirror and audit writes.
 * The PLATFORM advisory lock does not serialize a profile's first tenant binding.
 * Lock by identity before reading eligibility, including when binding won first.
 */
export async function lockPlatformProfile(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  principalId: string,
): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>(
    Prisma.sql`SELECT id FROM public.profiles WHERE id = ${principalId}::uuid FOR UPDATE`,
  );
  // READ COMMITTED can see a concurrent insert on a later read. An empty
  // SELECT did not lock that profile and must never authorize a grant.
  return rows.length === 1;
}
