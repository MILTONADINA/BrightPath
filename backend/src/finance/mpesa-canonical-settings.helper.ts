import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import {
  decryptGatewaySettings,
  isGatewayReady,
  mergeGatewaySecrets,
} from './finance-gateway-settings.util';
import { ConflictException } from '@nestjs/common';

export interface MpesaIntegrationInput {
  consumer_key: string;
  consumer_secret?: string;
  passkey?: string;
  environment?: string;
  shortcode?: string;
  /**
   * Feature 73 FR-016/FR-020: the ISO-4217 currency of the declared provider
   * binding. Kept with the account so a later connection test from stored
   * credentials is evaluated against the same binding the save declared.
   */
  currency?: string;
  is_enabled?: boolean;
}

type GatewayRow = {
  id: string;
  tenant_id: string;
  gateway: string;
  settings: unknown;
  is_active: boolean | null;
  test_mode: boolean | null;
  created_at?: Date | null;
  updated_at?: Date | null;
};

function decryptLegacySecret(
  encryption: EncryptionService,
  value: string | null,
): string | undefined {
  return value ? encryption.decrypt(value) : undefined;
}

/**
 * Resolve the one canonical M-Pesa row, migrating the former integrations row
 * on demand so existing tenants do not need to re-enter write-only secrets.
 */
export async function findOrMigrateMpesaGatewayRow(
  prisma: PrismaService,
  encryption: EncryptionService,
  tenantId: string,
): Promise<GatewayRow | null> {
  const canonical = await prisma.payment_gateway_settings.findFirst({
    where: { tenant_id: tenantId, gateway: 'mpesa' },
  });
  if (canonical) return canonical;

  const legacy = await prisma.mpesa_settings.findFirst({
    where: { tenant_id: tenantId },
  });
  if (!legacy) return null;

  const config = {
    consumer_key: legacy.consumer_key,
    consumer_secret: decryptLegacySecret(encryption, legacy.consumer_secret),
    passkey: decryptLegacySecret(encryption, legacy.passkey),
    business_shortcode: legacy.shortcode ?? undefined,
  };
  return await prisma.payment_gateway_settings.create({
    data: {
      tenant_id: tenantId,
      gateway: 'mpesa',
      settings: { _enc: encryption.encrypt(JSON.stringify(config)) },
      // An incomplete legacy row must never become charge-ready merely because
      // migration materialised it in the canonical table.
      is_active: isGatewayReady('mpesa', config),
      test_mode: legacy.environment !== 'production',
    },
  });
}

function integrationView(
  encryption: EncryptionService,
  row: GatewayRow | null,
) {
  if (!row) return null;
  const config = decryptGatewaySettings(row.settings, (cipher) =>
    encryption.decrypt(cipher),
  );
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    consumer_key: config.consumer_key as string | undefined,
    shortcode: config.business_shortcode as string | undefined,
    environment: row.test_mode === false ? 'production' : 'sandbox',
    is_enabled: row.is_active ?? false,
    is_configured: isGatewayReady('mpesa', config),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function readCanonicalMpesaIntegration(
  prisma: PrismaService,
  encryption: EncryptionService,
  tenantId: string,
) {
  return integrationView(
    encryption,
    await findOrMigrateMpesaGatewayRow(prisma, encryption, tenantId),
  );
}

export async function upsertCanonicalMpesaIntegration(
  prisma: PrismaService,
  encryption: EncryptionService,
  tenantId: string,
  input: MpesaIntegrationInput,
) {
  const existing = await findOrMigrateMpesaGatewayRow(
    prisma,
    encryption,
    tenantId,
  );
  const current = decryptGatewaySettings(existing?.settings, (cipher) =>
    encryption.decrypt(cipher),
  );
  const merged = mergeGatewaySecrets(current, {
    consumer_key: input.consumer_key,
    consumer_secret: input.consumer_secret,
    passkey: input.passkey,
    business_shortcode: input.shortcode,
    currency: input.currency,
  });
  const data = {
    settings: { _enc: encryption.encrypt(JSON.stringify(merged)) },
    is_active: input.is_enabled ?? existing?.is_active ?? true,
    test_mode:
      input.environment !== undefined
        ? input.environment !== 'production'
        : (existing?.test_mode ?? true),
    updated_at: new Date(),
  };
  let saved: GatewayRow;
  if (existing) {
    const updated = await prisma.payment_gateway_settings.updateMany({
      where: {
        id: existing.id,
        tenant_id: tenantId,
        updated_at: existing.updated_at ?? null,
      },
      data,
    });
    if (updated.count !== 1) {
      throw new ConflictException(
        'M-Pesa settings changed while you were editing. Reload and retry.',
      );
    }
    saved = (await prisma.payment_gateway_settings.findFirst({
      where: { id: existing.id, tenant_id: tenantId, gateway: 'mpesa' },
    })) as GatewayRow;
  } else {
    try {
      saved = await prisma.payment_gateway_settings.create({
        data: { tenant_id: tenantId, gateway: 'mpesa', ...data },
      });
    } catch (error) {
      if ((error as { code?: string })?.code !== 'P2002') throw error;
      throw new ConflictException(
        'M-Pesa settings changed while you were editing. Reload and retry.',
      );
    }
  }
  return integrationView(encryption, saved);
}
