import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PLATFORM_DEFAULT_CURRENCY } from './currency-default';
import { PaymentProviderQueryService } from './payment-provider-query.service';
import {
  applySubscriptionCoverage,
  lockSubscriptionInvoice,
} from './subscription-invoice-lock.helper';

type StaleSubscriptionPayment = {
  id: string;
  tenant_id: string;
  invoice_id: string | null;
  amount: unknown;
  currency: string | null;
  payment_method: string;
  payment_reference: string | null;
};

const SUBSCRIPTION_BATCH_SIZE = 1000;
const MAX_SUBSCRIPTION_PAYMENTS_PER_RUN = 10_000;
const TERMINAL_SUBSCRIPTION_INVOICE_STATUSES = new Set([
  'paid',
  'cancelled',
  'void',
  'refunded',
]);

/**
 * Reconcile owner-subscription payments created by the platform edge flows.
 * Those initiators use the platform merchant environment credentials, unlike
 * tenant-owned student-fee gateways, so providerQuery intentionally receives
 * no tenant config here.
 */
export async function reconcileStaleSubscriptionPayments(
  prisma: PrismaService,
  providerQuery: PaymentProviderQueryService,
  logger: Logger,
  olderThan: Date,
): Promise<void> {
  const seenIds: string[] = [];
  while (seenIds.length < MAX_SUBSCRIPTION_PAYMENTS_PER_RUN) {
    const take = Math.min(
      SUBSCRIPTION_BATCH_SIZE,
      MAX_SUBSCRIPTION_PAYMENTS_PER_RUN - seenIds.length,
    );
    const rows = (await prisma.subscription_payments.findMany({
      where: {
        status: 'pending',
        created_at: { lt: olderThan },
        ...(seenIds.length > 0 ? { id: { notIn: seenIds } } : {}),
      },
      select: {
        id: true,
        tenant_id: true,
        invoice_id: true,
        amount: true,
        currency: true,
        payment_method: true,
        payment_reference: true,
      },
      // Unresolved provider rows are touched below, rotating them behind older
      // untouched work on the next cron run instead of monopolising page one.
      orderBy: [{ updated_at: 'asc' }, { id: 'asc' }],
      take,
    })) as StaleSubscriptionPayment[];
    if (rows.length === 0) break;
    seenIds.push(...rows.map(({ id }) => id));

    for (const payment of rows) {
      try {
        const status = await providerQuery.queryProviderStatus(
          payment.payment_method,
          payment.payment_reference,
        );
        if (status !== 'completed' && status !== 'failed') {
          await deferSubscriptionPayment(prisma, payment);
          continue;
        }
        await resolveSubscriptionPayment(prisma, payment, status);
      } catch (error) {
        // One provider/accounting failure must not stop unrelated tenants from
        // being recovered in the same cron invocation.
        logger.error(
          `Failed to resolve subscription payment ${payment.id}: ${String(error)}`,
        );
        try {
          await deferSubscriptionPayment(prisma, payment);
        } catch (deferError) {
          logger.error(
            `Failed to defer subscription payment ${payment.id}: ${String(deferError)}`,
          );
        }
      }
    }

    if (rows.length < take) break;
  }
}

function deferSubscriptionPayment(
  prisma: PrismaService,
  payment: Pick<StaleSubscriptionPayment, 'id' | 'tenant_id'>,
) {
  return prisma.subscription_payments.updateMany({
    where: {
      id: payment.id,
      tenant_id: payment.tenant_id,
      status: 'pending',
    },
    data: { updated_at: new Date() },
  });
}

async function resolveSubscriptionPayment(
  prisma: PrismaService,
  payment: StaleSubscriptionPayment,
  status: 'completed' | 'failed',
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    if (status === 'completed' && payment.invoice_id) {
      await lockSubscriptionInvoice(tx, payment.invoice_id, payment.tenant_id);
    }

    const now = new Date();
    const claim = await tx.subscription_payments.updateMany({
      where: {
        id: payment.id,
        tenant_id: payment.tenant_id,
        status: 'pending',
      },
      data: { status, processed_at: now, updated_at: now },
    });
    if (claim.count === 0 || status === 'failed' || !payment.invoice_id) return;

    const invoice = await tx.subscription_invoices.findFirst({
      where: { id: payment.invoice_id, tenant_id: payment.tenant_id },
      select: { id: true, total_amount: true, currency: true, status: true },
    });
    if (!invoice) {
      throw new Error(
        `Subscription invoice ${payment.invoice_id} no longer exists`,
      );
    }
    if (
      TERMINAL_SUBSCRIPTION_INVOICE_STATUSES.has(
        String(invoice.status ?? '').toLowerCase(),
      )
    ) {
      const refundRequired = await tx.subscription_payments.updateMany({
        where: {
          id: payment.id,
          tenant_id: payment.tenant_id,
          status: 'completed',
        },
        data: { status: 'refund_required', updated_at: now },
      });
      if (refundRequired.count !== 1) {
        throw new Error(
          `Subscription payment ${payment.id} changed before late cash could be marked for refund`,
        );
      }
      return;
    }
    await applySubscriptionCoverage(tx, {
      tenantId: payment.tenant_id,
      invoiceId: payment.invoice_id,
      total: invoice.total_amount,
      currency: invoice.currency ?? PLATFORM_DEFAULT_CURRENCY,
      now,
    });
  });
}
