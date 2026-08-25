import { ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { creditInvoice, InvoiceOverCreditException } from './credit-invoice';
import { persistCleanupMobileMoneyReceipt } from './mobile-money-receipt.helper';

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
}

export interface ResolutionAudit {
  entry: ResolvablePayment;
  status: 'completed' | 'failed' | 'needs_review';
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
      const claimed = await completeOne(prisma, logger, entry);
      if (claimed) audits.push({ entry, status: 'completed' });
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof InvoiceOverCreditException
      ) {
        const quarantined = await quarantineUncreditable(prisma, logger, entry);
        if (quarantined) audits.push({ entry, status: 'needs_review' });
      } else {
        logger.error(
          `Failed to resolve completed payment ${entry.payment.id}: ${String(error)}`,
        );
      }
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
  logger: Logger,
  entry: ResolvablePayment,
): Promise<boolean> {
  const { payment, metadata } = entry;
  return prisma.$transaction(async (tx) => {
    // Idempotency guard: only transition payments still in 'pending' status.
    const result = await tx.payments.updateMany({
      where: {
        id: payment.id,
        tenant_id: payment.tenant_id,
        status: 'pending',
      },
      data: {
        status: 'completed',
        metadata: {
          ...metadata,
          resolved_by: 'cleanup_job',
          resolved_at: new Date().toISOString(),
        },
      },
    });

    if (result.count === 0) {
      logger.warn(
        `Payment ${payment.id} — skipped, no longer pending (already processed)`,
      );
      return false;
    }

    if (payment.invoice_id) {
      // Route through the canonical helper so amount_paid AND status are
      // recomputed together. Tenant-scoped to the payment's own tenant.
      const credited = await creditInvoice(
        tx,
        payment.tenant_id,
        payment.invoice_id,
        payment.amount,
      );
      if (credited === null) {
        throw new ConflictException(
          `Invoice ${payment.invoice_id} changed while payment ${payment.id} was completing`,
        );
      }
      await persistCleanupMobileMoneyReceipt(tx, logger, payment);
    }
    logger.log(`Payment ${payment.id} → COMPLETED (confirmed by provider)`);
    return true;
  });
}

async function quarantineUncreditable(
  prisma: PrismaService,
  logger: Logger,
  entry: ResolvablePayment,
): Promise<boolean> {
  const { payment, metadata, retryCount } = entry;
  // The completion transaction rolled back, so this CAS sees 'pending'. The
  // provider receipt is nevertheless real cash: make it terminal/completed and
  // unlink the stale invoice so the unmatched-cash and refund workflows can
  // consume it. `needs_review` remains metadata because it is not a DB status.
  const result = await prisma.$transaction(async (tx) => {
    const linkedInvoice = payment.invoice_id
      ? await tx.invoices.findFirst({
          where: {
            id: payment.invoice_id,
            tenant_id: payment.tenant_id,
          },
          select: { status: true },
        })
      : null;
    return tx.payments.updateMany({
      where: {
        id: payment.id,
        tenant_id: payment.tenant_id,
        status: 'pending',
        invoice_id: payment.invoice_id,
      },
      data: {
        status: 'completed',
        invoice_id: null,
        metadata: {
          ...metadata,
          cleanup_retries: retryCount + 1,
          needs_review: true,
          provider_confirmed: true,
          original_invoice_id: payment.invoice_id,
          linked_invoice_status: linkedInvoice?.status ?? null,
          review_reason: payment.invoice_id
            ? `Provider completed payment but invoice ${payment.invoice_id} could not be credited`
            : 'Provider completed payment could not be applied',
          resolved_by: 'cleanup_job',
          resolved_at: new Date().toISOString(),
          reviewed_at: null,
        },
      },
    });
  });
  if (result.count > 0) {
    logger.error(
      `Payment ${payment.id} quarantined for review: provider completed but invoice credit failed`,
    );
    return true;
  }
  logger.warn(
    `Payment ${payment.id} quarantine skipped, no longer pending or linked to the original invoice (callback won race)`,
  );
  return false;
}

async function failOne(
  prisma: PrismaService,
  logger: Logger,
  entry: ResolvablePayment,
): Promise<boolean> {
  const { payment, metadata, retryCount } = entry;
  return prisma.$transaction(async (tx) => {
    const result = await tx.payments.updateMany({
      where: {
        id: payment.id,
        tenant_id: payment.tenant_id,
        status: 'pending',
      },
      data: {
        status: 'failed',
        metadata: {
          ...metadata,
          cleanup_retries: retryCount + 1,
          failed_reason: 'Provider confirmed failure',
          resolved_at: new Date().toISOString(),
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
  const { payment, metadata, retryCount } = entry;
  await prisma.$transaction(async (tx) => {
    const result = await tx.payments.updateMany({
      where: {
        id: payment.id,
        tenant_id: payment.tenant_id,
        status: 'pending',
      },
      data: {
        metadata: { ...metadata, cleanup_retries: retryCount + 1 },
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
