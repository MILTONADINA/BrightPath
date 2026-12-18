import { Prisma } from '@prisma/client';
import { EncryptionService } from '../common/encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  Config,
  decodeConfig,
  mergeDefined,
} from './settings-integrations-ext.helper';

export type IntegrationSettingsRow = {
  id: string;
  provider: string;
  is_active: boolean | null;
  config_encrypted: string | null;
  created_at: Date | null;
  updated_at: Date | null;
};

const selection = {
  id: true,
  provider: true,
  is_active: true,
  config_encrypted: true,
  created_at: true,
  updated_at: true,
} as const;

export function findIntegrationSettings(
  prisma: Pick<PrismaService, 'integration_settings'>,
  tenantId: string,
  type: string,
): Promise<IntegrationSettingsRow | null> {
  return prisma.integration_settings.findFirst({
    where: { tenant_id: tenantId, integration_type: type },
    select: selection,
  });
}

/**
 * Serialize decrypt/merge/encrypt for this tenant/type. The advisory lock also
 * covers the no-row case, while the database unique key remains the backstop.
 */
export function saveIntegrationSettings(
  prisma: PrismaService,
  encryption: EncryptionService,
  tenantId: string,
  type: string,
  provider: string,
  isEnabled: boolean | undefined,
  patch: Config,
): Promise<IntegrationSettingsRow> {
  return prisma.$transaction(async (tx) => {
    const lockKey = `${tenantId}:${type}`;
    await tx.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
    );
    const existing = await findIntegrationSettings(tx, tenantId, type);
    const prior = existing
      ? decodeConfig(
          (ciphertext) => encryption.decrypt(ciphertext),
          existing.config_encrypted,
        )
      : {};
    const config_encrypted = encryption.encrypt(
      JSON.stringify(mergeDefined(prior, patch)),
    );
    if (existing) {
      return tx.integration_settings.update({
        where: { id: existing.id, tenant_id: tenantId },
        data: {
          provider,
          is_active: isEnabled ?? existing.is_active,
          config_encrypted,
          updated_at: new Date(),
        },
        select: selection,
      });
    }
    return tx.integration_settings.create({
      data: {
        tenant_id: tenantId,
        integration_type: type,
        provider,
        is_active: isEnabled ?? false,
        config_encrypted,
      },
      select: selection,
    });
  });
}
