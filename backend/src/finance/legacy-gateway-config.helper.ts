import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  decryptGatewaySettings,
  mergeGatewaySecrets,
} from './finance-gateway-settings.util';

export async function mergeLegacyGatewayConfig(args: {
  prisma: PrismaService;
  tenantId: string;
  gatewayId: string;
  incoming: Record<string, unknown>;
  decrypt: (ciphertext: string) => string;
  encrypt: (plaintext: string) => string;
}): Promise<void> {
  const existing = await args.prisma.payment_gateways.findFirst({
    where: { id: args.gatewayId, tenant_id: args.tenantId },
    select: { config_encrypted: true, updated_at: true },
  });
  if (!existing) throw new NotFoundException('Gateway not found');
  const stored = existing.config_encrypted
    ? decryptGatewaySettings({ _enc: existing.config_encrypted }, args.decrypt)
    : {};
  const merged = mergeGatewaySecrets(stored, args.incoming);
  const updated = await args.prisma.payment_gateways.updateMany({
    where: {
      id: args.gatewayId,
      tenant_id: args.tenantId,
      updated_at: existing.updated_at ?? null,
    },
    data: {
      config_encrypted: args.encrypt(JSON.stringify(merged)),
      updated_at: new Date(
        Math.max(Date.now(), (existing.updated_at?.getTime() ?? 0) + 1),
      ),
    },
  });
  if (updated.count !== 1) {
    throw new ConflictException(
      'Gateway configuration changed while you were editing. Reload and retry.',
    );
  }
}
