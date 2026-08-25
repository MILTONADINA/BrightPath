import { Prisma } from '@prisma/client';

/**
 * Serialize the tenant-wide primary-bank election across every API instance.
 * A process-local mutex cannot protect two Render workers, while the
 * transaction advisory lock is released automatically on commit/rollback.
 */
export async function lockPrimaryBankElection(
  tx: Prisma.TransactionClient,
  tenantId: string,
): Promise<void> {
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${`bank-primary:${tenantId}`}, 0))`,
  );
}

/** Demote all elected rows before the transaction promotes its chosen row. */
export async function clearPrimaryBankElection(
  tx: Prisma.TransactionClient,
  tenantId: string,
  exceptId?: string,
): Promise<void> {
  await tx.bank_accounts.updateMany({
    where: {
      tenant_id: tenantId,
      ...(exceptId ? { id: { not: exceptId } } : {}),
      is_primary: true,
    },
    data: { is_primary: false, updated_at: new Date() },
  });
}
