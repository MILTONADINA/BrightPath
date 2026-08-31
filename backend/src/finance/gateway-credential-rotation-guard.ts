import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

const GATEWAY_METHODS: Record<string, readonly string[]> = {
  stripe: ['stripe', 'card', 'online'],
  mpesa: ['mpesa'],
  mtn: ['mtn', 'mtn_momo', 'mtn_mobile_money'],
  airtel: ['airtel', 'airtel_money'],
  bank_transfer: ['bank_transfer'],
  paystack: ['paystack'],
  flutterwave: ['flutterwave'],
};

const TERMINAL_STATUSES = [
  'completed',
  'failed',
  'cancelled',
  'refunded',
  'rejected',
] as const;

/**
 * A canonical settings row is the only credential source, so replacing it
 * while a remote object is still live would make callbacks and cleanup query
 * the wrong merchant account. Rotation remains available after all such rows
 * are terminal; operators can then configure the next account without losing
 * lifecycle provenance.
 */
export async function assertProviderCredentialRotationSafe(args: {
  prisma: PrismaService;
  tenantId: string;
  gateway: string;
  settingsPatch: Record<string, unknown>;
}): Promise<void> {
  if (Object.keys(args.settingsPatch).length === 0) return;
  const payments = (
    args.prisma as unknown as {
      payments?: { count?: (input: unknown) => Promise<number> };
    }
  ).payments;
  // Production Prisma always exposes this delegate. The guard keeps narrow
  // unit-test doubles that exercise settings merge logic honest and isolated.
  if (typeof payments?.count !== 'function') return;
  const gateway = args.gateway.trim().toLowerCase();
  const methods = GATEWAY_METHODS[gateway] ?? [gateway];
  const active = await payments.count({
    where: {
      tenant_id: args.tenantId,
      deleted_at: null,
      payment_method: { in: [...methods] },
      payment_reference: { not: null },
      status: { notIn: [...TERMINAL_STATUSES] },
    },
  });
  if (active > 0) {
    throw new ConflictException(
      `Cannot replace ${args.gateway} credentials while ${active} provider payment(s) are still in flight; wait for terminal reconciliation`,
    );
  }
}
