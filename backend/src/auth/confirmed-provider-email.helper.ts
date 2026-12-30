import { Prisma } from '@prisma/client';

/**
 * AUTH-004 / INV-AUTH-CONFIRMED-CONTACT: the token `email` claim is a hint, not
 * proof that the caller controls the mailbox (the provider can admit an
 * account for an address nobody confirmed). Any effect that treats an address
 * as verified identity reads the provider's own confirmed-at fact for the
 * subject through this one function, inside the effect's transaction.
 */
export interface ConfirmedEmailReader {
  $queryRaw<T = unknown>(
    query: TemplateStringsArray | Prisma.Sql,
    ...values: unknown[]
  ): Prisma.PrismaPromise<T>;
}

/**
 * The subject's confirmed provider address (lower-cased), or null when the
 * subject has no live account, the address was never confirmed, or the row is
 * not unique. The subject id is the server-verified token `sub`.
 */
export async function readConfirmedProviderEmail(
  db: ConfirmedEmailReader,
  subjectId: string,
): Promise<string | null> {
  const rows = await db.$queryRaw<Array<{ email: string | null }>>(Prisma.sql`
    SELECT email FROM auth.users
     WHERE id = ${subjectId}::uuid
       AND email_confirmed_at IS NOT NULL
       AND deleted_at IS NULL
       AND (banned_until IS NULL OR banned_until <= now())
     LIMIT 2`);
  if (!Array.isArray(rows) || rows.length !== 1) return null;
  const email = rows[0]?.email;
  return typeof email === 'string' && email.length > 0
    ? email.trim().toLowerCase()
    : null;
}
