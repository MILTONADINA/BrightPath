import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';

/** The school grant lock every grant writer takes. One spelling of the id, so a
 * caller's upper-case uuid cannot select a different lock.
 */
export function lockApproverSchool(
  tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
  tenantId: string,
  organizationId: string,
) {
  return lockSchoolGrants(
    tx,
    tenantId.toLowerCase(),
    organizationId.toLowerCase(),
  );
}

/** The database's current time (not the transaction start time), read by its own
 * statement so that it follows any lock taken before it. Null when unusable.
 * Above read committed the snapshot predates a lock wait, so a revocation that
 * committed during the wait would stay invisible: refused (feature-30 FR-026).
 * Read as epoch milliseconds: the Prisma adapter drops the offset of a raw
 * timestamptz, which shifts it by the session time zone.
 */
export async function databaseNow(
  client: Pick<Prisma.TransactionClient, '$queryRaw'>,
): Promise<Date | null> {
  const rows = await client.$queryRaw<
    Array<{ epoch_ms: number; isolation: string }>
  >(Prisma.sql`
    SELECT (extract(epoch from clock_timestamp()) * 1000)::float8 AS epoch_ms,
           current_setting('transaction_isolation') AS isolation
  `);
  const row = rows[0];
  if (!row) return null;
  const now = new Date(row.epoch_ms);
  if (!Number.isFinite(now.getTime())) return null;
  if (row.isolation !== 'read committed')
    throw new ConflictException({ code: 'APPROVER_ISOLATION_UNSUPPORTED' });
  return now;
}

/** Only an interactive transaction can hold the lock until the caller commits.
 * A root client, or any other value (a time, for example), is refused.
 */
export function assertTransaction(tx: Prisma.TransactionClient): void {
  if (
    typeof tx?.$executeRaw !== 'function' ||
    typeof tx.$queryRaw !== 'function' ||
    '$connect' in tx
  )
    throw new ConflictException({ code: 'APPROVER_TRANSACTION_INVALID' });
}
