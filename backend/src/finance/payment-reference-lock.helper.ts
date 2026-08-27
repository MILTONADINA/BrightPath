import { Prisma } from '@prisma/client';

/**
 * Current applied DDL has no tenant/reference unique constraint. Serialize the
 * exact duplicate decision in PostgreSQL so two service instances cannot both
 * clear a check-then-insert window. The planned unique index remains a second
 * line of defence; correctness does not depend on it being deployed.
 */
export async function lockPaymentReference(
  tx: Prisma.TransactionClient,
  tenantId: string,
  paymentReference: string,
): Promise<void> {
  const key = `finance:payment-reference:${tenantId}:${paymentReference}`;
  await tx.$queryRaw(Prisma.sql`
    WITH acquired AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))
    )
    SELECT TRUE AS locked FROM acquired
  `);
}
