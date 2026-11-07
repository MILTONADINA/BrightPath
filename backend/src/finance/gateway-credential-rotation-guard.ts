import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  AIRTEL_PAYMENT_METHODS,
  MTN_PAYMENT_METHODS,
} from './payment-method-aliases';

const GATEWAY_METHODS: Record<string, readonly string[]> = {
  stripe: ['stripe', 'card', 'online'],
  mpesa: ['mpesa'],
  mtn: MTN_PAYMENT_METHODS,
  airtel: AIRTEL_PAYMENT_METHODS,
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
  const subscriptionPayments = (
    args.prisma as unknown as {
      subscription_payments?: { count?: (input: unknown) => Promise<number> };
    }
  ).subscription_payments;
  // Production Prisma always exposes this delegate. The guard keeps narrow
  // unit-test doubles that exercise settings merge logic honest and isolated.
  const gateway = args.gateway.trim().toLowerCase();
  const methods = GATEWAY_METHODS[gateway] ?? [gateway];
  const activePayments =
    typeof payments?.count === 'function'
      ? await payments.count({
          where: {
            tenant_id: args.tenantId,
            deleted_at: null,
            payment_method: { in: [...methods] },
            payment_reference: { not: null },
            status: { notIn: [...TERMINAL_STATUSES] },
          },
        })
      : 0;
  // Platform subscription charges live in a separate ledger with no
  // deleted_at column. They still hold provider identities that must remain
  // tied to the credential set that created them.
  const activeSubscriptionPayments =
    typeof subscriptionPayments?.count === 'function'
      ? await subscriptionPayments.count({
          where: {
            tenant_id: args.tenantId,
            payment_method: { in: [...methods] },
            payment_reference: { not: null },
            status: { notIn: [...TERMINAL_STATUSES] },
          },
        })
      : 0;
  const active = activePayments + activeSubscriptionPayments;
  if (active > 0) {
    throw new ConflictException(
      `Cannot replace ${args.gateway} credentials while ${active} provider payment(s) are still in flight; wait for terminal reconciliation`,
    );
  }
}
