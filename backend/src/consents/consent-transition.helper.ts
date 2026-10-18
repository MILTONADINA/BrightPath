import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type ConsentTx = Prisma.TransactionClient;

async function lockConsentKey(
  tx: ConsentTx,
  tenantId: string,
  userId: string,
  type: string,
): Promise<void> {
  const key = `consent:${tenantId}:${userId}:${type}`;
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
  );
}

/** Serialize one tenant-scoped grant and keep a single active ledger row. */
export function grantTenantConsent(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  type: string,
): Promise<void> {
  return prisma.$transaction(async (tx) => {
    await lockConsentKey(tx, tenantId, userId, type);
    const active = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM public.data_processing_consents
      WHERE tenant_id = ${tenantId}::uuid
        AND user_id = ${userId}::uuid
        AND consent_type = ${type}
        AND granted = true
        AND revoked_at IS NULL
      LIMIT 1
    `);
    if (active.length > 0) return;
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO public.data_processing_consents
        (user_id, tenant_id, consent_type, granted, granted_at, created_at)
      VALUES (${userId}::uuid, ${tenantId}::uuid, ${type}, true, NOW(), NOW())
    `);
  });
}

/** Serialize revoke/marker creation so never-granted opt-outs cannot duplicate. */
export function revokeTenantConsent(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  type: string,
): Promise<void> {
  return prisma.$transaction(async (tx) => {
    await lockConsentKey(tx, tenantId, userId, type);
    const updated = await tx.$executeRaw(Prisma.sql`
      UPDATE public.data_processing_consents
      SET revoked_at = NOW()
      WHERE tenant_id = ${tenantId}::uuid
        AND user_id = ${userId}::uuid
        AND consent_type = ${type}
        AND granted = true
        AND revoked_at IS NULL
    `);
    if (Number(updated) > 0) return;

    const marker = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM public.data_processing_consents
      WHERE tenant_id = ${tenantId}::uuid
        AND user_id = ${userId}::uuid
        AND consent_type = ${type}
        AND granted = false
        AND revoked_at IS NOT NULL
      LIMIT 1
    `);
    if (marker.length > 0) return;
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO public.data_processing_consents
        (user_id, tenant_id, consent_type, granted, revoked_at, created_at)
      VALUES (${userId}::uuid, ${tenantId}::uuid, ${type}, false, NOW(), NOW())
    `);
  });
}
