import { Prisma } from '@prisma/client';

export async function revokeStructuredConsents(
  tx: Prisma.TransactionClient,
  userId: string,
  tenantId: string,
  global: boolean,
  now: Date,
): Promise<number> {
  const tenantFilter = global
    ? Prisma.empty
    : Prisma.sql`AND tenant_id = ${tenantId}::uuid`;
  const processing = await tx.$executeRaw(Prisma.sql`
    UPDATE data_processing_consents
       SET granted = false, revoked_at = ${now}
     WHERE user_id = ${userId}::uuid
       AND granted = true AND revoked_at IS NULL
       ${tenantFilter}
  `);
  const history = await tx.$executeRaw(Prisma.sql`
    WITH latest AS (
      SELECT DISTINCT ON (purpose, tenant_id)
             user_id, tenant_id, purpose, version, accepted
        FROM user_consents
       WHERE user_id = ${userId}::uuid ${tenantFilter}
       ORDER BY purpose, tenant_id, accepted_at DESC, id DESC
    )
    INSERT INTO user_consents
      (user_id, tenant_id, purpose, version, accepted, accepted_at, created_at)
    SELECT user_id, tenant_id, purpose, version, false, ${now}, ${now}
      FROM latest WHERE accepted = true
  `);
  return Number(processing) + Number(history);
}
