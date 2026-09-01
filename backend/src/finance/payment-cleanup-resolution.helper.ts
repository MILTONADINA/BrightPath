import { ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { FinanceRelationIntegrityException } from './finance-relation-integrity-preflight.helper';
import type {
  CompletedProviderObservation,
  FailedProviderObservation,
} from './payment-provider-query-http.helper';
import {
  MobileMoneySettlementDto,
  MobileMoneySettlementKind,
  MobileMoneySettlementProvider,
} from './dto/mobile-money-settlement.dto';
import {
  MobileMoneySettlementState,
  settleFeePaymentInTransaction,
} from './mobile-money-settlement.queries';

/** Stale payment classified by the cleanup core for idempotent resolution. */
export interface ResolvablePayment {
  payment: {
    id: string;
    tenant_id: string;
    payment_reference: string | null;
    payment_method: string | null;
    invoice_id: string | null;
    amount: Prisma.Decimal | number | null;
    currency: string | null;
    student_id: string;
    guardian_id: string | null;
    processed_by: string | null;
  };
  metadata: Record<string, unknown>;
  retryCount: number;
  providerObservation?:
    CompletedProviderObservation | FailedProviderObservation;
}

export interface ResolutionAudit {
  entry: ResolvablePayment;
  status: 'completed' | 'failed' | 'needs_review';
}

const FAILED_PROVIDER_METHODS: Record<
  FailedProviderObservation['provider'],
  ReadonlySet<string>
> = {
  mpesa: new Set(['mpesa']),
  mtn: new Set(['mtn', 'mtn_mobile_money']),
  airtel: new Set(['airtel', 'airtel_money']),
  stripe: new Set(['stripe']),
};

function liveMetadata(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * Resolve every payment independently. A terminal/deleted invoice can make one
 * provider-completed payment uncreditable; that row is quarantined without
 * rolling back unrelated tenants' transitions from the same cron batch.
 */
export async function applyCleanupEntries(
  prisma: PrismaService,
  logger: Logger,
  completedPayments: ResolvablePayment[],
  failedPayments: ResolvablePayment[],
  stillPendingPayments: ResolvablePayment[],
): Promise<ResolutionAudit[]> {
  const audits: ResolutionAudit[] = [];

  for (const entry of completedPayments) {
    try {
      const outcome = await completeOne(prisma, entry);
      if (outcome === 'settled') audits.push({ entry, status: 'completed' });
      if (outcome === 'quarantined') {
        audits.push({ entry, status: 'needs_review' });
      }
    } catch (error) {
      logger.error(
        `Failed to resolve completed payment ${entry.payment.id}: ${String(error)}`,
      );
    }
  }

  for (const entry of failedPayments) {
    try {
      const claimed = await failOne(prisma, logger, entry);
      if (claimed) audits.push({ entry, status: 'failed' });
    } catch (error) {
      logger.error(
        `Failed to resolve provider-failed payment ${entry.payment.id}: ${String(error)}`,
      );
    }
  }

  for (const entry of stillPendingPayments) {
    try {
      await retryOne(prisma, logger, entry);
    } catch (error) {
      logger.error(
        `Failed to update cleanup retry for payment ${entry.payment.id}: ${String(error)}`,
      );
    }
  }

  return audits;
}

async function completeOne(
  prisma: PrismaService,
  entry: ResolvablePayment,
): Promise<MobileMoneySettlementState> {
  const { payment, metadata, providerObservation } = entry;
  if (!providerObservation || providerObservation.status !== 'completed') {
    throw new ConflictException(
      'Provider completion lacked authenticated money observation',
    );
  }
  const provider = {
    mpesa: MobileMoneySettlementProvider.MPESA,
    mtn: MobileMoneySettlementProvider.MTN,
    airtel: MobileMoneySettlementProvider.AIRTEL,
    stripe: MobileMoneySettlementProvider.STRIPE,
  }[providerObservation.provider];
  if (
    !provider ||
    !/^(?!0\.00$)(?:0|[1-9]\d{0,7})\.\d{2}$/.test(
      providerObservation.provider_amount,
    ) ||
    !/^[A-Z]{3}$/.test(providerObservation.provider_currency) ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(
      providerObservation.observed_at,
    )
  ) {
    throw new ConflictException(
      'Provider completion observation was not canonical',
    );
  }
  const dto: MobileMoneySettlementDto = {
    kind: MobileMoneySettlementKind.FEE,
    provider,
    payment_id: payment.id,
    tenant_id: payment.tenant_id,
    provider_reference: providerObservation.provider_reference,
    processed_at: providerObservation.observed_at,
    provider_amount: providerObservation.provider_amount,
    provider_currency: providerObservation.provider_currency,
    provider_livemode: providerObservation.provider_livemode,
    provider_source:
      providerObservation.provider_source === 'tenant' ? 'tenant' : undefined,
    metadata: {
      ...metadata,
      resolved_by: 'cleanup_job',
      provider: providerObservation.provider,
      provider_observed_at: providerObservation.observed_at,
    },
  };
  return prisma.$transaction((tx) => settleFeePaymentInTransaction(tx, dto));
}

async function failOne(
  prisma: PrismaService,
  logger: Logger,
  entry: ResolvablePayment,
): Promise<boolean> {
  const { payment, retryCount, providerObservation } = entry;
  if (!providerObservation || providerObservation.status !== 'failed') {
    throw new ConflictException(
      'Provider failure lacked an authenticated reference observation',
    );
  }
  const paymentMethod = payment.payment_method;
  if (
    typeof paymentMethod !== 'string' ||
    !FAILED_PROVIDER_METHODS[providerObservation.provider].has(paymentMethod)
  ) {
    throw new ConflictException(
      'Provider failure did not own the snapshotted payment method',
    );
  }
  return prisma.$transaction(async (tx) => {
    let relationPoisoned = false;
    try {
      await lockAndAssertPaymentRelations(tx, {
        tenantId: payment.tenant_id,
        paymentId: payment.id,
        context: 'Provider-failed cleanup payment',
      });
    } catch (error) {
      if (!(error instanceof FinanceRelationIntegrityException)) throw error;
      relationPoisoned = true;
    }
    const live = await tx.payments.findFirst({
      where: {
        id: payment.id,
        tenant_id: payment.tenant_id,
        payment_method: paymentMethod,
        payment_reference: providerObservation.provider_reference,
        status: 'pending',
        deleted_at: null,
      },
      select: { id: true, invoice_id: true, metadata: true },
    });
    if (!live) return false;
    const canonicalMetadata = liveMetadata(live.metadata);
    const result = await tx.payments.updateMany({
      where: {
        id: live.id,
        tenant_id: payment.tenant_id,
        payment_method: paymentMethod,
        payment_reference: providerObservation.provider_reference,
        status: 'pending',
      },
      data: {
        status: 'failed',
        metadata: {
          ...canonicalMetadata,
          cleanup_retries: retryCount + 1,
          failed_reason: 'Provider confirmed failure',
          resolved_at: new Date().toISOString(),
          ...(relationPoisoned
            ? {
                needs_review: true,
                review_reason: 'relation_integrity_failure',
              }
            : {}),
        },
      },
    });
    if (result.count > 0) {
      logger.log(`Payment ${payment.id} → FAILED (confirmed by provider)`);
      return true;
    }
    logger.warn(
      `Payment ${payment.id} — skipped, no longer pending (already processed)`,
    );
    return false;
  });
}

async function retryOne(
  prisma: PrismaService,
  logger: Logger,
  entry: ResolvablePayment,
): Promise<void> {
  const { payment, retryCount } = entry;
  const paymentMethod = payment.payment_method;
  if (typeof paymentMethod !== 'string' || paymentMethod.length === 0) return;
  await prisma.$transaction(async (tx) => {
    let relationPoisoned = false;
    try {
      await lockAndAssertPaymentRelations(tx, {
        tenantId: payment.tenant_id,
        paymentId: payment.id,
        context: 'Provider-pending cleanup payment',
      });
    } catch (error) {
      if (!(error instanceof FinanceRelationIntegrityException)) throw error;
      relationPoisoned = true;
    }
    const live = await tx.payments.findFirst({
      where: {
        id: payment.id,
        tenant_id: payment.tenant_id,
        payment_method: paymentMethod,
        payment_reference: payment.payment_reference,
        status: 'pending',
        deleted_at: null,
      },
      select: { id: true, invoice_id: true, metadata: true },
    });
    if (!live) return;
    const canonicalMetadata = liveMetadata(live.metadata);
    const result = await tx.payments.updateMany({
      where: {
        id: live.id,
        tenant_id: payment.tenant_id,
        payment_method: paymentMethod,
        payment_reference: payment.payment_reference,
        status: 'pending',
      },
      data: {
        metadata: {
          ...canonicalMetadata,
          cleanup_retries: retryCount + 1,
          ...(relationPoisoned
            ? {
                needs_review: true,
                review_reason: 'relation_integrity_failure',
              }
            : {}),
        },
      },
    });
    if (result.count > 0) {
      logger.log(
        `Payment ${payment.id} — still pending, retry ${retryCount + 1}/5`,
      );
    } else {
      logger.warn(`Payment ${payment.id} — retry skipped, no longer pending`);
    }
  });
}

/** Mark an unresolved base row without trusting its detached relation graph. */
export async function markCleanupPaymentNeedsReview(
  prisma: PrismaService,
  payment: ResolvablePayment['payment'],
  _metadata: Record<string, unknown>,
  retryCount: number,
): Promise<boolean> {
  const paymentMethod = payment.payment_method;
  if (typeof paymentMethod !== 'string' || paymentMethod.length === 0) {
    return false;
  }
  return prisma.$transaction(async (tx) => {
    let relationPoisoned = false;
    try {
      await lockAndAssertPaymentRelations(tx, {
        tenantId: payment.tenant_id,
        paymentId: payment.id,
        context: 'Cleanup review payment',
      });
    } catch (error) {
      if (!(error instanceof FinanceRelationIntegrityException)) throw error;
      relationPoisoned = true;
    }
    const live = await tx.payments.findFirst({
      where: {
        id: payment.id,
        tenant_id: payment.tenant_id,
        payment_method: paymentMethod,
        payment_reference: payment.payment_reference,
        status: 'pending',
        deleted_at: null,
      },
      select: { id: true, invoice_id: true, metadata: true },
    });
    if (!live) return false;
    const canonicalMetadata = liveMetadata(live.metadata);
    const result = await tx.payments.updateMany({
      where: {
        id: live.id,
        tenant_id: payment.tenant_id,
        payment_method: paymentMethod,
        payment_reference: payment.payment_reference,
        status: 'pending',
      },
      data: {
        metadata: {
          ...canonicalMetadata,
          cleanup_retries: retryCount,
          needs_review: true,
          review_reason: relationPoisoned
            ? 'relation_integrity_failure'
            : `provider status unknown after ${retryCount} retries`,
          reviewed_at: null,
        },
      },
    });
    return result.count === 1;
  });
}
