import { Prisma } from '@prisma/client';

/** SEC-124 / INV-AUTHZ-174: hold until commit, including mirror and audit writes.
 * The PLATFORM advisory lock does not serialize a profile's first tenant binding.
 * Lock by identity before reading eligibility, including when binding won first.
 */
export async function lockPlatformProfile(
  tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
  principalId: string,
): Promise<void> {
  await tx.$executeRaw(
    Prisma.sql`SELECT id FROM public.profiles WHERE id = ${principalId}::uuid FOR UPDATE`,
  );
}
