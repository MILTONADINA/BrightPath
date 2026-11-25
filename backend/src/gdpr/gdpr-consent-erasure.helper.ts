import { Prisma } from '@prisma/client';

/**
 * Revoke processing consent for one identity.
 *
 * INV-TENANCY-001 (class IDENTITY_LIFECYCLE): the returned count is the number
 * of rows revoked in the caller's TENANT, and that is the only part of the
 * revocation this flow reports. When the caller has proved the identity keeps
 * no grant anywhere (`alsoOtherTenants`), the remaining tenants' rows and the
 * global (tenant-less) rows are revoked in a second, deliberately uncounted
 * pass — the tenant receipt must not change with that answer.
 */
export async function revokeStructuredConsents(
  tx: Prisma.TransactionClient,
  userId: string,
  tenantId: string,
  alsoOtherTenants: boolean,
  now: Date,
): Promise<number> {
  const tenantRevoked = await revokeConsentRows(
    tx,
    userId,
    Prisma.sql`AND tenant_id = ${tenantId}::uuid`,
    now,
  );
  if (alsoOtherTenants) {
    await revokeConsentRows(
      tx,
      userId,
      Prisma.sql`AND tenant_id IS DISTINCT FROM ${tenantId}::uuid`,
      now,
    );
  }
  return tenantRevoked;
}

async function revokeConsentRows(
  tx: Prisma.TransactionClient,
  userId: string,
  tenantFilter: Prisma.Sql,
  now: Date,
): Promise<number> {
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
