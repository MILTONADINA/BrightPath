import type { Prisma } from '@prisma/client';

const CORRELATION_TTL_MS = 90 * 24 * 60 * 60 * 1000;

export function providerCorrelationKey(provider: string, reference: string) {
  return `provider-correlation:${provider}:${reference}`;
}

/**
 * INV-TENANCY-007: idempotency_keys.key is a global primary key, so this row
 * is the server-enforced one-to-one callback provenance record shared by fee
 * and subscription payments. The callback resolves this record first and then
 * reads exactly the recorded tenant/table/id; it never searches all tenants by
 * a caller/provider-supplied reference.
 */
export function createProviderCorrelation(
  tx: Prisma.TransactionClient,
  input: {
    provider: string;
    reference: string;
    tenantId: string;
    paymentTable: 'payments' | 'subscription_payments';
    paymentId: string;
    now?: Date;
  },
) {
  const now = input.now ?? new Date();
  return tx.idempotency_keys.create({
    data: {
      key: providerCorrelationKey(input.provider, input.reference),
      tenant_id: input.tenantId,
      method: 'CALLBACK',
      path: `/payment-provider/${input.provider}/callback`,
      response: {
        __providerCorrelation: true,
        provider: input.provider,
        tenantId: input.tenantId,
        paymentTable: input.paymentTable,
        paymentId: input.paymentId,
      },
      expires_at: new Date(now.getTime() + CORRELATION_TTL_MS),
    },
    select: { key: true },
  });
}
