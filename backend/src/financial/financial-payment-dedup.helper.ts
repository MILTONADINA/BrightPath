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
 * RESIDUAL RACE: two truly-concurrent keyless submits can both pass this read
 * before either insert commits. The proposed partial unique index
 * @@unique([tenant_id, invoice_id, student_id, amount, payment_date]) WHERE
 * payment_reference IS NULL AND deleted_at IS NULL would make the keyless path
 * durable; not added here (read-only on schema — migration proposed).
 */

// Window in which an identical keyless payment is treated as a replay, not a
// distinct second instalment of the same amount on the same day.
const DEDUP_WINDOW_MS = 5 * 60 * 1000;

// The transaction-client's `payments` delegate (tx.payments). Typed off the
// PrismaClient so the real findFirst overloads (and the test mock) both satisfy it.
type PaymentDelegate = Pick<PrismaClient['payments'], 'findFirst'>;

export async function findDuplicatePayment(
  payments: PaymentDelegate,
  tenantId: string,
  args: {
    transactionReference?: string;
    invoiceId?: string;
    studentId: string;
    amount: number;
    paymentMethod?: string;
    // Date | string: resolveTenantLocalDate yields a YYYY-MM-DD string for the
    // @db.Date column; Prisma accepts a date-only string in the filter below.
    paymentDate: Date | string;
  },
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
