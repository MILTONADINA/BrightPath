import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentProviderQueryService } from './payment-provider-query.service';
import {
  CompletedProviderObservation,
  FailedProviderObservation,
  ProviderObservation,
} from './payment-provider-query-http.helper';
import {
  MobileMoneySettlementDto,
  MobileMoneySettlementKind,
  MobileMoneySettlementProvider,
} from './dto/mobile-money-settlement.dto';
import { settleSubscriptionPaymentInTransaction } from './mobile-money-settlement.queries';
import {
  ReconcileStripeSubscriptionDto,
  StripeSubscriptionSourceStatus,
  StripeSubscriptionTargetStatus,
} from './dto/stripe-settlement.dto';
import { reconcileStripeSubscriptionInTransaction } from './stripe-settlement.queries';
import type { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';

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
const SUBSCRIPTION_PROVIDER_METHODS: Record<
  FailedProviderObservation['provider'],
  ReadonlySet<string>
> = {
  mpesa: new Set(['mpesa']),
  mtn: new Set(['mtn', 'mtn_mobile_money']),
  airtel: new Set(['airtel', 'airtel_money']),
  stripe: new Set(['card']),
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
  subscriptionCache?: Pick<SubscriptionCacheService, 'invalidateTenantCache'>,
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
        const observation = await providerQuery.queryProviderStatus(
          payment.payment_method,
          payment.payment_reference,
        );
        if (
          observation.status !== 'completed' &&
          observation.status !== 'failed'
        ) {
          await deferSubscriptionPayment(prisma, payment);
          continue;
        }
        await resolveSubscriptionPayment(
          prisma,
          payment,
          observation,
          subscriptionCache,
        );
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
  payment: Pick<
    StaleSubscriptionPayment,
    'id' | 'tenant_id' | 'payment_method' | 'payment_reference'
  >,
) {
  return prisma.subscription_payments.updateMany({
    where: {
      id: payment.id,
      tenant_id: payment.tenant_id,
      payment_method: payment.payment_method,
      payment_reference: payment.payment_reference,
      status: 'pending',
    },
    data: { updated_at: new Date() },
  });
}

async function resolveSubscriptionPayment(
  prisma: PrismaService,
  payment: StaleSubscriptionPayment,
  observation: Extract<ProviderObservation, { status: 'completed' | 'failed' }>,
  subscriptionCache?: Pick<SubscriptionCacheService, 'invalidateTenantCache'>,
): Promise<void> {
  if (observation.status === 'completed') {
    await settleObservedSubscriptionPayment(
      prisma,
      payment,
      observation,
      subscriptionCache,
    );
    return;
  }
  if (
    !SUBSCRIPTION_PROVIDER_METHODS[observation.provider].has(
      payment.payment_method,
    )
  ) {
    throw new Error(
      'Provider failure did not own the subscription payment method',
    );
  }
  await prisma.$transaction(async (tx) => {
    const now = new Date();
    await tx.subscription_payments.updateMany({
      where: {
        id: payment.id,
        tenant_id: payment.tenant_id,
        payment_method: payment.payment_method,
        payment_reference: observation.provider_reference,
        status: 'pending',
      },
      data: { status: 'failed', processed_at: now, updated_at: now },
    });
  });
}

async function settleObservedSubscriptionPayment(
  prisma: PrismaService,
  payment: StaleSubscriptionPayment,
  observation: CompletedProviderObservation,
  subscriptionCache?: Pick<SubscriptionCacheService, 'invalidateTenantCache'>,
): Promise<void> {
  if (observation.provider === 'stripe') {
    if (
      payment.payment_method !== 'card' ||
      observation.provider_source !== 'platform' ||
      typeof observation.provider_livemode !== 'boolean' ||
      !payment.payment_reference
    ) {
      throw new Error(
        'Stripe subscription observation lacked platform provenance',
      );
    }
    const dto: ReconcileStripeSubscriptionDto = {
      tenant_id: payment.tenant_id,
      from_status: StripeSubscriptionSourceStatus.PENDING,
      status: StripeSubscriptionTargetStatus.COMPLETED,
      provider_amount: observation.provider_amount,
      provider_currency: observation.provider_currency,
      payment_reference: observation.provider_reference,
      provider_livemode: observation.provider_livemode,
      provider_source: 'platform',
    };
    const result = await prisma.$transaction((tx) =>
      reconcileStripeSubscriptionInTransaction(tx, dto),
    );
    if ('plan_activated' in result && result.plan_activated === true) {
      await subscriptionCache?.invalidateTenantCache(payment.tenant_id);
    }
    return;
  }
  const provider =
    observation.provider === 'mtn'
      ? MobileMoneySettlementProvider.MTN
      : observation.provider === 'mpesa'
        ? MobileMoneySettlementProvider.MPESA
        : MobileMoneySettlementProvider.AIRTEL;
  const dto: MobileMoneySettlementDto = {
    kind: MobileMoneySettlementKind.SUBSCRIPTION,
    provider,
    payment_id: payment.id,
    tenant_id: payment.tenant_id,
    processed_at: observation.observed_at,
    provider_amount: observation.provider_amount,
    provider_currency: observation.provider_currency,
    provider_reference: observation.provider_reference,
  };
  const state = await prisma.$transaction((tx) =>
    settleSubscriptionPaymentInTransaction(tx, dto),
  );
  if (state === 'settled') {
    await subscriptionCache?.invalidateTenantCache(payment.tenant_id);
  }
}
