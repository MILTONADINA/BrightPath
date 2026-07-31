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
  const rows = (await prisma.subscription_payments.findMany({
    where: { status: 'pending', created_at: { lt: olderThan } },
    select: {
      id: true,
      tenant_id: true,
      invoice_id: true,
      amount: true,
      currency: true,
      payment_method: true,
      payment_reference: true,
    },
    orderBy: { created_at: 'asc' },
    take: 1000,
  })) as StaleSubscriptionPayment[];

  for (const payment of rows) {
    try {
      const status = await providerQuery.queryProviderStatus(
        payment.payment_method,
        payment.payment_reference,
      );
      if (status !== 'completed' && status !== 'failed') continue;
      await resolveSubscriptionPayment(prisma, payment, status);
    } catch (error) {
      // One provider/accounting failure must not stop unrelated tenants from
      // being recovered in the same cron invocation.
      logger.error(
        `Failed to resolve subscription payment ${payment.id}: ${String(error)}`,
      );
    }
  }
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
      select: { id: true, total_amount: true, currency: true },
    });
    if (!invoice) {
      throw new Error(
        `Subscription invoice ${payment.invoice_id} no longer exists`,
      );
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
