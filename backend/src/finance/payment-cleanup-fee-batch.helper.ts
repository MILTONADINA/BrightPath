import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { PaymentCleanupResolverService } from './payment-cleanup-resolver.service';
import { PaymentProviderQueryService } from './payment-provider-query.service';
import { PrismaService } from '../prisma/prisma.service';

export type StaleFeePayment = {
  id: string;
  tenant_id: string;
  payment_reference: string | null;
  payment_method: string | null;
  created_at: Date | null;
  metadata: Prisma.JsonValue;
  invoice_id: string | null;
  amount: Prisma.Decimal | number | null;
  currency: string | null;
  student_id: string;
  guardian_id: string | null;
  processed_by: string | null;
};

function gatewayName(method: string | null): string | null {
  const value = (method ?? '').toLowerCase();
  if (value.includes('mpesa') || value.includes('m-pesa')) return 'mpesa';
  if (value.includes('mtn') || value.includes('momo')) return 'mtn';
  if (value.includes('airtel')) return 'airtel';
  if (value.includes('stripe') || value === 'card') return 'stripe';
  return null;
}

/** Query and classify one batch of tenant-owned student-fee payments. */
export async function processStaleFeePaymentBatch(
  deps: {
    prisma: PrismaService;
    providerQuery: PaymentProviderQueryService;
    resolver: PaymentCleanupResolverService;
    gateways: FinanceGatewaySettingsService;
    logger: Logger;
  },
  stalePayments: StaleFeePayment[],
): Promise<void> {
  const { prisma, providerQuery, resolver, gateways, logger } = deps;
  logger.log(`Found ${stalePayments.length} stale PENDING payments`);

  // Separate payments that have exceeded retries (no HTTP call needed)
  const needsReviewPayments: StaleFeePayment[] = [];
  const toQuery: StaleFeePayment[] = [];

  for (const payment of stalePayments) {
    const metadata = (payment.metadata as Record<string, unknown>) || {};
    const retryCount = (metadata.cleanup_retries as number) || 0;
    // Already flagged — skip to stop re-flag/audit churn on every cron run.
    if (metadata.needs_review === true) continue;
    if (retryCount >= 5) needsReviewPayments.push(payment);
    else toQuery.push(payment);
  }

  // Flag for review via metadata ONLY (status stays 'pending'): the status
  // CHECK has no 'needs_review' (23514 aborts the cron), and 'failed' could
  // mislabel a paid customer whose provider callback was merely lost.
  if (needsReviewPayments.length > 0) {
    await Promise.all(
      needsReviewPayments.map(async (payment) => {
        const metadata = (payment.metadata as Record<string, unknown>) || {};
        const retryCount = (metadata.cleanup_retries as number) || 0;
        logger.warn(
          `Payment ${payment.id} → NEEDS_REVIEW after ${retryCount} retries`,
        );
        // CAS: skip if a callback already resolved it (no longer 'pending').
        const { count } = await prisma.payments.updateMany({
          where: {
            id: payment.id,
            tenant_id: payment.tenant_id,
            status: 'pending',
          },
          data: {
            metadata: {
              ...metadata,
              cleanup_retries: retryCount,
              needs_review: true,
              review_reason: `provider status unknown after ${retryCount} retries`,
              reviewed_at: null,
            },
          },
        });
        // Audit the transition (parity with completed/failed) only when it
        // actually flipped; a 0-row CAS means a callback already resolved it.
        if (count > 0) {
          await resolver.logResolution(payment, 'needs_review', retryCount);
        }
      }),
    );
  }

  // Query providers sequentially (external HTTP calls are inherently sequential)
  // Then collect results for batched DB updates.
  const completedPayments: Array<{
    payment: StaleFeePayment;
    metadata: Record<string, unknown>;
    retryCount: number;
  }> = [];
  const failedPayments: typeof completedPayments = [];
  const stillPendingPayments: typeof completedPayments = [];
  const configCache = new Map<string, Record<string, unknown> | null>();

  for (const payment of toQuery) {
    const metadata = (payment.metadata as Record<string, unknown>) || {};
    const retryCount = (metadata.cleanup_retries as number) || 0;
    try {
      const gateway = gatewayName(payment.payment_method);
      let config: Record<string, unknown> | null = null;
      if (gateway) {
        const key = `${payment.tenant_id}:${gateway}`;
        if (!configCache.has(key)) {
          configCache.set(
            key,
            await gateways.getForTenant(payment.tenant_id, gateway),
          );
        }
        config = configCache.get(key) ?? null;
      }
      const providerStatus = await providerQuery.queryProviderStatus(
        payment.payment_method,
        payment.payment_reference,
        config,
      );

      const entry = { payment, metadata, retryCount };
      if (providerStatus === 'completed') completedPayments.push(entry);
      else if (providerStatus === 'failed') failedPayments.push(entry);
      else stillPendingPayments.push(entry);
    } catch (error) {
      logger.error(`Failed to resolve payment ${payment.id}: ${String(error)}`);
      stillPendingPayments.push({ payment, metadata, retryCount });
    }
  }

  // Hand the classified buckets to the resolver, which owns the idempotent
  // write transaction (status transitions + invoice increments) and the
  // post-transaction payment_history logging.
  await resolver.applyResolutions(
    completedPayments,
    failedPayments,
    stillPendingPayments,
  );
}
