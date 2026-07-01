import { PrismaService } from '../prisma/prisma.service';
import { RecordSubscriptionPaymentDto } from './dto/finance-writes.dto';

/**
 * R77-style idempotency for recordSubscriptionPayment (POST
 * /finance/invoices/:id/payments). That path creates a `completed`
 * subscription_payments row and then recomputes invoice coverage from the
 * aggregate of ALL completed payments. Without a dedup backstop a double-click /
 * retry inserts a 2nd `completed` row for the same real-world payment, the
 * aggregate double-counts it (two $100 rows vs a $100 invoice → paid=$200) and
 * the invoice flips to 'paid' on a phantom overpayment.
 *
 * Mirrors the sibling money write-paths (payments-write.service /
 * pending-payment-idempotency.helper): a tenant-scoped natural-key read
 * short-circuits to the existing row instead of inserting a duplicate.
 *
 * Tenant-scoped because the Prisma `postgres` role bypasses RLS — an unscoped
 * read could match another tenant's row.
 *
 * RESIDUAL RACE: two truly-concurrent submits can both clear this read before
 * either insert commits. The proposed partial unique index on
 * subscription_payments(tenant_id, invoice_id, payment_reference)
 * WHERE payment_reference IS NOT NULL
 * (docs/audit/proposed-migrations/r77_idempotency_unique_indexes.sql) turns the
 * loser into a P2002; the caller catches it and returns the prior row
 * (findSubscriptionPaymentByReference) so the guard is authoritative.
 */

/** Recency window (ms) for the transactionId-less replay guard: a double-click
 * lands well inside this, but a genuine re-payment later is NOT absorbed. */
export const SUBSCRIPTION_PAYMENT_DEDUPE_WINDOW_MS = 30_000;

/** Minimal Prisma tx surface used by the dedup read (interactive-tx client). */
type SubscriptionPaymentTx = {
  subscription_payments: {
    findFirst(args: unknown): Promise<{ id: string } | null>;
  };
};

/**
 * Pre-insert duplicate lookup inside the settlement transaction. When a
 * transactionId is supplied it is the natural key; otherwise an identical-amount
 * completed row within the recency window is treated as the replay.
 */
export function findDuplicateSubscriptionPayment(
  tx: SubscriptionPaymentTx,
  args: {
    tenantId: string;
    invoiceId: string;
    dto: RecordSubscriptionPaymentDto;
    now: Date;
  },
): Promise<{ id: string } | null> {
  const { tenantId, invoiceId, dto, now } = args;
  const key = dto.transactionId
    ? { payment_reference: dto.transactionId }
    : {
        amount: dto.amount,
        processed_at: {
          gte: new Date(now.getTime() - SUBSCRIPTION_PAYMENT_DEDUPE_WINDOW_MS),
        },
      };
  return tx.subscription_payments.findFirst({
    where: {
      tenant_id: tenantId,
      invoice_id: invoiceId,
      status: 'completed',
      ...key,
    },
    select: { id: true },
  });
}

/**
 * P2002 fallback (post-transaction): the row that won the unique-index race,
 * looked up by its transactionId so the loser returns it instead of erroring.
 */
export function findSubscriptionPaymentByReference(
  prisma: PrismaService,
  tenantId: string,
  invoiceId: string,
  transactionId: string,
): Promise<{ id: string } | null> {
  return prisma.subscription_payments.findFirst({
    where: {
      tenant_id: tenantId,
      invoice_id: invoiceId,
      payment_reference: transactionId,
    },
    select: { id: true },
  });
}
