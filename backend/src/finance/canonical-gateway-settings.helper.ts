import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { EncryptionService } from '../common/encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  decryptGatewaySettings,
  isGatewayReady,
  mergeGatewaySecrets,
  stripeKeysMatchMode,
} from './finance-gateway-settings.util';
import { findOrMigrateMpesaGatewayRow } from './mpesa-canonical-settings.helper';
import { assertProviderCredentialRotationSafe } from './gateway-credential-rotation-guard';

export type CanonicalGatewayRow = {
  id: string;
  tenant_id: string;
  gateway: string;
  settings: unknown;
  is_active: boolean | null;
  test_mode: boolean | null;
  created_at?: Date | null;
  updated_at?: Date | null;
};

type GatewayPatch = Record<string, unknown> & {
  is_enabled?: boolean;
  is_sandbox?: boolean;
  is_test_mode?: boolean;
};

function decryptLegacy(
  encryption: EncryptionService,
  ciphertext: string | null,
): Record<string, unknown> {
  if (!ciphertext) return {};
  return decryptGatewaySettings({ _enc: ciphertext }, (value) =>
    encryption.decrypt(value),
  );
}

/**
 * Resolve the sole authoritative gateway row. Historical `payment_gateways`
 * rows are imported only when no canonical row exists; they never override a
 * canonical save on a charge read.
 */
export async function findOrMigrateCanonicalGateway(
  prisma: PrismaService,
  encryption: EncryptionService,
  tenantId: string,
  gateway: string,
): Promise<CanonicalGatewayRow | null> {
  const canonical =
    gateway === 'mpesa'
      ? await findOrMigrateMpesaGatewayRow(prisma, encryption, tenantId)
      : await prisma.payment_gateway_settings.findFirst({
          where: { tenant_id: tenantId, gateway },
        });
  if (canonical) return canonical;

  const legacy = await prisma.payment_gateways.findFirst({
    where: { tenant_id: tenantId, provider: gateway },
    select: {
      config_encrypted: true,
      is_active: true,
      environment: true,
    },
  });
  if (!legacy) return null;
  const data = {
    tenant_id: tenantId,
    gateway,
    settings: {
      _enc: encryption.encrypt(
        JSON.stringify(decryptLegacy(encryption, legacy.config_encrypted)),
      ),
    },
    is_active: legacy.is_active ?? false,
    test_mode: !['live', 'production'].includes(
      (legacy.environment ?? 'sandbox').toLowerCase(),
    ),
  };
  try {
    return await prisma.payment_gateway_settings.create({ data });
  } catch (error) {
    if ((error as { code?: string })?.code !== 'P2002') throw error;
    return prisma.payment_gateway_settings.findFirst({
      where: { tenant_id: tenantId, gateway },
    });
  }
}

/** Patch the canonical row with omission-preserving flags and CAS arbitration. */
export async function patchCanonicalGateway(args: {
  prisma: PrismaService;
  encryption: EncryptionService;
  tenantId: string;
  gateway: string;
  patch: GatewayPatch;
}): Promise<void> {
  const { is_enabled, is_sandbox, is_test_mode, ...incoming } = args.patch;
  const existing = await findOrMigrateCanonicalGateway(
    args.prisma,
    args.encryption,
    args.tenantId,
    args.gateway,
  );
  const current = decryptGatewaySettings(existing?.settings, (cipher) =>
    args.encryption.decrypt(cipher),
  );
  const merged = mergeGatewaySecrets(current, incoming);
  const requestedTestMode =
    args.gateway === 'stripe' ? is_test_mode : is_sandbox;
  const effectiveTestMode = requestedTestMode ?? existing?.test_mode ?? true;
  if (
    is_enabled === true &&
    (!isGatewayReady(args.gateway, merged) ||
      (args.gateway === 'stripe' &&
        !stripeKeysMatchMode(merged, effectiveTestMode)))
  ) {
    throw new BadRequestException(
      `Complete ${args.gateway} credentials are required before enabling the gateway`,
    );
  }
  await assertProviderCredentialRotationSafe({
    prisma: args.prisma,
    tenantId: args.tenantId,
    gateway: args.gateway,
    settingsPatch: incoming,
  });
  const data = {
    settings: {
      _enc: args.encryption.encrypt(JSON.stringify(merged)),
    },
    is_active: is_enabled ?? existing?.is_active ?? false,
    test_mode: requestedTestMode ?? existing?.test_mode ?? true,
    updated_at: new Date(
      Math.max(Date.now(), (existing?.updated_at?.getTime() ?? 0) + 1),
    ),
  };
  if (!existing) {
    try {
      await args.prisma.payment_gateway_settings.create({
        data: {
          tenant_id: args.tenantId,
          gateway: args.gateway,
          ...data,
        },
      });
      return;
    } catch (error) {
      if ((error as { code?: string })?.code !== 'P2002') throw error;
      throw new ConflictException(
        'Gateway settings changed while you were editing. Reload and retry.',
      );
    }
  }
  const saved = await args.prisma.payment_gateway_settings.updateMany({
    where: {
      id: existing.id,
      tenant_id: args.tenantId,
      updated_at: existing.updated_at ?? null,
    },
    data,
  });
  if (saved.count !== 1) {
    throw new ConflictException(
      'Gateway settings changed while you were editing. Reload and retry.',
    );
  }
}

/** Resolve a historical route id to its provider without ever writing legacy. */
export async function resolveGatewayProvider(
  prisma: PrismaService,
  tenantId: string,
  gatewayId: string,
): Promise<string> {
  const [legacy, canonical] = await Promise.all([
    prisma.payment_gateways.findFirst({
      where: { id: gatewayId, tenant_id: tenantId },
      select: { provider: true },
    }),
    prisma.payment_gateway_settings.findFirst({
      where: { id: gatewayId, tenant_id: tenantId },
      select: { gateway: true },
    }),
  ]);
  const provider = legacy?.provider ?? canonical?.gateway;
  if (!provider) throw new NotFoundException('Gateway not found');
  return provider;
}
