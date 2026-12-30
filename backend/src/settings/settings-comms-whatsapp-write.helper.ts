import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { EncryptionService } from '../common/encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  MetaFetch,
  assertRoutingKeyUnclaimed,
  normalizeRoutingKey,
  resolveWhatsappRoutingKey,
} from './settings-comms-whatsapp-claim.helper';

export interface WhatsappSettingsWrite {
  provider?: string;
  api_key?: string;
  phone_number_id?: string;
  business_account_id?: string;
  is_active?: boolean;
}

const ROUTING_CLAIM_LOCK = 'brightpath:whatsapp-routing-claims';

/**
 * Persist WhatsApp settings while serializing the routing-key claim decision.
 *
 * Meta verification is performed before opening the transaction. The database
 * claim is then re-checked under one transaction-scoped advisory lock shared by
 * every tenant. This makes the absent-row check and the winning write one
 * database-serialized operation even though the applied schema has no unique
 * index on phone_number_id.
 */
export async function upsertWhatsappSettingsWithClaimLock(
  prisma: PrismaService,
  encryption: EncryptionService,
  metaFetch: MetaFetch | undefined,
  tenantId: string,
  data: WhatsappSettingsWrite,
): Promise<void> {
  const observed = await prisma.whatsapp_settings.findFirst({
    where: { tenant_id: tenantId },
    select: { id: true, phone_number_id: true, api_key_encrypted: true },
  });
  const apiKey = encryption.encryptIfPresent(data.api_key);
  const routingKey = await resolveWhatsappRoutingKey(prisma, encryption, {
    tenantId,
    submitted: data.phone_number_id,
    submittedApiKey: data.api_key,
    existingRoutingKey: observed?.phone_number_id,
    existingApiKeyEncrypted: observed?.api_key_encrypted,
    fetchImpl: metaFetch,
  });
  const preflightVerifiedNewClaim =
    routingKey !== null &&
    routingKey !== undefined &&
    routingKey !== normalizeRoutingKey(observed?.phone_number_id);

  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw(
        Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${ROUTING_CLAIM_LOCK}, 0))`,
      );
      const current = await tx.whatsapp_settings.findFirst({
        where: { tenant_id: tenantId },
        select: { id: true, phone_number_id: true },
      });

      const isNewClaimAtCommit =
        routingKey !== null &&
        routingKey !== undefined &&
        routingKey !== normalizeRoutingKey(current?.phone_number_id);
      if (isNewClaimAtCommit) {
        // A same-tenant concurrent edit can invalidate an "unchanged" preflight.
        // Fail closed instead of claiming a newly-different key without Meta proof.
        if (!preflightVerifiedNewClaim) {
          throw new ConflictException(
            'WhatsApp settings changed concurrently; retry with the access token',
          );
        }
        await assertRoutingKeyUnclaimed(tx as unknown as PrismaService, {
          tenantId,
          phoneNumberId: routingKey,
        });
      }

      if (current) {
        await tx.whatsapp_settings.update({
          where: { id: current.id, tenant_id: tenantId },
          data: {
            ...(data.provider !== undefined && { provider: data.provider }),
            ...(apiKey && { api_key_encrypted: apiKey }),
            ...(routingKey !== undefined && { phone_number_id: routingKey }),
            ...(data.business_account_id !== undefined && {
              business_account_id: data.business_account_id,
            }),
            ...(data.is_active !== undefined && {
              is_active: data.is_active,
            }),
            updated_at: new Date(),
          },
        });
      } else {
        await tx.whatsapp_settings.create({
          data: {
            tenant_id: tenantId,
            provider: data.provider || 'meta',
            api_key_encrypted: apiKey,
            phone_number_id: routingKey ?? null,
            business_account_id: data.business_account_id || null,
            is_active: data.is_active ?? false,
          },
        });
      }
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
