import { BadRequestException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

/**
 * R72-14: idempotency guard for POST /financial/payments (a registered,
 * role-gated DUPLICATE of the actively-used /finance/payments route).
 *
 * The previous guard ran ONLY inside `if (ref)` (ref = transaction_reference,
 * @IsOptional). A CASH payment carries no transaction_reference, so the guard was
 * skipped entirely and the create + invoices.amount_paid increment ran on every
 * submit — a double-click / offline-replay double-credited the student.
 * receipt_number is server-minted, so it can't anchor a dedup.
 *
 * This makes the dedup UNCONDITIONAL inside the surrounding $transaction:
 *  - WITH a transaction_reference: reject a replay outright (a duplicate external
 *    reference is an error — the @@unique([tenant_id, payment_reference]) also
 *    backstops it). Preserves the prior contract the spec asserts.
 *  - WITHOUT one: look up a matching recent completed payment on the natural key
 *    (tenant + invoice + student + amount + method + payment_date within a short
 *    window). If found, return it idempotently so the caller gets the SAME
 *    payment row and the invoice is NOT credited twice. Tenant-scoped (the Prisma
 *    `postgres` role bypasses RLS, so an unscoped match could leak/credit across
 *    tenants).
 *
 * The caller serializes keyless submissions on that complete natural key with
 * a transaction-scoped advisory lock. The waiter therefore runs this lookup
 * only after the winning insert commits and returns the same payment row.
 */

// Window in which an identical keyless payment is treated as a replay, not a
// distinct second instalment of the same amount on the same day.
const DEDUP_WINDOW_MS = 5 * 60 * 1000;

// The transaction-client's `payments` delegate (tx.payments). Typed off the
// PrismaClient so the real findFirst overloads (and the test mock) both satisfy it.
type PaymentDelegate = Pick<PrismaClient['payments'], 'findFirst'>;
type LockClient = Pick<Prisma.TransactionClient, '$executeRaw'>;

export interface PaymentDedupArgs {
  transactionReference?: string;
  invoiceId?: string;
  studentId: string;
  amount: number; // justified: validated DTO amount becomes Decimal/integer cents before comparison.
  paymentMethod?: string;
  // resolveTenantLocalDate yields YYYY-MM-DD; explicit DTO dates arrive as Date.
  paymentDate: Date | string;
}

/** Serialize a keyless natural-key lookup and insert for the transaction. */
export async function lockKeylessPayment(
  tx: LockClient,
  tenantId: string,
  args: PaymentDedupArgs,
): Promise<void> {
  if (args.transactionReference) return;
  const paymentDate =
    args.paymentDate instanceof Date
      ? args.paymentDate.toISOString().slice(0, 10)
      : String(args.paymentDate);
  const lockKey = `financial-payment:${JSON.stringify([
    tenantId,
    args.invoiceId ?? null,
    args.studentId,
    Math.round(args.amount * 100),
    args.paymentMethod ?? null,
    paymentDate,
  ])}`;
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`,
  );
}

export async function findDuplicatePayment(
  payments: PaymentDelegate,
  tenantId: string,
  args: PaymentDedupArgs,
): Promise<{ id: string } | null> {
  if (args.transactionReference) {
    const dup = await payments.findFirst({
      where: {
        payment_reference: args.transactionReference,
        tenant_id: tenantId,
      },
      select: { id: true },
    });
    if (dup) {
      throw new BadRequestException(
        `Duplicate payment: reference '${args.transactionReference}' already exists`,
      );
    }
    return null;
  }

  // Keyless (e.g. cash) path: natural-key replay detection within a short window.
  const since = new Date(Date.now() - DEDUP_WINDOW_MS);
  return payments.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: args.studentId,
      amount: new Prisma.Decimal(args.amount),
      payment_date: args.paymentDate,
      payment_method: args.paymentMethod,
      status: 'completed',
      payment_reference: null,
      invoice_id: args.invoiceId ?? null,
      created_at: { gte: since },
    },
    orderBy: { created_at: 'desc' },
    select: { id: true },
  });
}
