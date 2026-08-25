import { ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { MobileMoneySettlementDto } from './dto/mobile-money-settlement.dto';
import { persistCanonicalMobileMoneyReceipt } from './mobile-money-receipt.helper';

type Tx = Prisma.TransactionClient;
export type MobileMoneySettlementState = 'settled' | 'unchanged';

type FeePaymentRow = {
  id: string;
  invoice_id: string | null;
  status: string;
  tenant_id: string;
  student_id: string;
  guardian_id: string | null;
  processed_by: string | null;
  payment_method: string | null;
  amount: Prisma.Decimal | number | string | null;
  currency: string | null;
};

type InvoiceDecisionRow = {
  id: string;
  status: string;
  no_balance: boolean;
  exceeds_balance: boolean;
};

type SubscriptionPaymentRow = {
  id: string;
  invoice_id: string | null;
  status: string | null;
};

const receiptLogger = new Logger('MobileMoneySettlement');

function requireWrite(rows: Array<{ id: string }>, message: string): void {
  if (rows.length !== 1) throw new ConflictException(message);
}

/** Applied-schema-only fee settlement; every ledger write shares one tx. */
export async function settleFeePaymentInTransaction(
  tx: Tx,
  dto: MobileMoneySettlementDto,
): Promise<MobileMoneySettlementState> {
  const payments = await tx.$queryRaw<FeePaymentRow[]>(Prisma.sql`
    SELECT payment.id, payment.invoice_id, payment.status, payment.tenant_id,
      payment.student_id, payment.guardian_id, payment.processed_by,
      payment.payment_method, payment.amount, payment.currency
    FROM public.payments AS payment
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
    FOR UPDATE
  `);
  const payment = payments[0];
  if (!payment || payment.status !== 'pending') return 'unchanged';

  const metadata = JSON.stringify(dto.metadata ?? {});
  if (!payment.invoice_id) {
    const completed = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE public.payments AS payment
      SET status = 'completed',
          metadata = COALESCE(payment.metadata, '{}'::jsonb) || ${metadata}::jsonb,
          updated_at = ${dto.processed_at}::timestamptz
      WHERE payment.id = ${dto.payment_id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
        AND payment.invoice_id IS NULL
        AND payment.status = 'pending'
      RETURNING payment.id
    `);
    requireWrite(completed, 'Fee payment claim was lost');
    return 'settled';
  }

  const invoices = await tx.$queryRaw<InvoiceDecisionRow[]>(Prisma.sql`
    SELECT invoice.id, invoice.status,
      invoice.total_amount - COALESCE(invoice.amount_paid, 0) <= 0 AS no_balance,
      payment.amount >
        invoice.total_amount - COALESCE(invoice.amount_paid, 0) AS exceeds_balance
    FROM public.invoices AS invoice
    JOIN public.payments AS payment
      ON payment.id = ${dto.payment_id}::uuid
     AND payment.tenant_id = ${dto.tenant_id}::uuid
     AND payment.invoice_id = invoice.id
    WHERE invoice.id = ${payment.invoice_id}::uuid
      AND invoice.tenant_id = ${dto.tenant_id}::uuid
    FOR UPDATE OF invoice
  `);
  const invoice = invoices[0];
  if (!invoice) throw new ConflictException('Linked fee invoice was missing');

  const invoiceStatus = invoice.status.toLowerCase();
  const terminal = ['paid', 'cancelled', 'void', 'refunded'].includes(
    invoiceStatus,
  );
  if (terminal || invoice.no_balance || invoice.exceeds_balance) {
    const reason =
      terminal || invoice.no_balance
        ? 'late_payment_for_terminal_invoice'
        : 'late_payment_exceeds_invoice_balance';
    const completed = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE public.payments AS payment
      SET status = 'completed', invoice_id = NULL,
          metadata = COALESCE(payment.metadata, '{}'::jsonb) ||
            ${metadata}::jsonb || jsonb_build_object(
            'needs_review', true,
            'review_reason', ${reason},
            'original_invoice_id', ${payment.invoice_id}::uuid,
            'linked_invoice_status', ${invoice.status}
          ),
          updated_at = ${dto.processed_at}::timestamptz
      WHERE payment.id = ${dto.payment_id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
        AND payment.invoice_id = ${payment.invoice_id}::uuid
        AND payment.status = 'pending'
      RETURNING payment.id
    `);
    requireWrite(completed, 'Late fee receipt claim was lost');
    return 'settled';
  }

  const credited = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    WITH source AS (
      SELECT payment.amount
      FROM public.payments AS payment
      WHERE payment.id = ${dto.payment_id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
        AND payment.invoice_id = ${payment.invoice_id}::uuid
        AND payment.status = 'pending'
    )
    UPDATE public.invoices AS invoice
    SET amount_paid = COALESCE(invoice.amount_paid, 0) + source.amount,
        status = CASE
          WHEN COALESCE(invoice.amount_paid, 0) + source.amount >=
            invoice.total_amount THEN 'paid'
          ELSE 'partial'
        END,
        balance = invoice.total_amount -
          (COALESCE(invoice.amount_paid, 0) + source.amount),
        updated_at = ${dto.processed_at}::timestamptz
    FROM source
    WHERE invoice.id = ${payment.invoice_id}::uuid
      AND invoice.tenant_id = ${dto.tenant_id}::uuid
    RETURNING invoice.id
  `);
  requireWrite(credited, 'Linked fee invoice was not creditable');

  const allocations = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    INSERT INTO public.payment_allocations (
      tenant_id, payment_id, invoice_id, amount
    )
    SELECT payment.tenant_id, payment.id, payment.invoice_id, payment.amount
    FROM public.payments AS payment
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.invoice_id = ${payment.invoice_id}::uuid
      AND payment.status = 'pending'
    RETURNING id
  `);
  requireWrite(allocations, 'Fee payment allocation was not recorded');

  // Airtel/MTN emit the receipt as part of the same irreversible effect. If
  // persistence fails, the enclosing Prisma transaction rolls back invoice,
  // allocation, and payment writes so stale-payment reconciliation can retry.
  await persistCanonicalMobileMoneyReceipt(tx, receiptLogger, payment);

  const completed = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    UPDATE public.payments AS payment
    SET status = 'completed',
        metadata = COALESCE(payment.metadata, '{}'::jsonb) || ${metadata}::jsonb,
        updated_at = ${dto.processed_at}::timestamptz
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.invoice_id = ${payment.invoice_id}::uuid
      AND payment.status = 'pending'
    RETURNING payment.id
  `);
  requireWrite(completed, 'Fee payment claim was lost');
  return 'settled';
}

/** Applied-schema-only subscription settlement; no desired-only columns. */
export async function settleSubscriptionPaymentInTransaction(
  tx: Tx,
  dto: MobileMoneySettlementDto,
): Promise<MobileMoneySettlementState> {
  const payments = await tx.$queryRaw<SubscriptionPaymentRow[]>(Prisma.sql`
    SELECT payment.id, payment.invoice_id, payment.status
    FROM public.subscription_payments AS payment
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
    FOR UPDATE
  `);
  const payment = payments[0];
  if (!payment || payment.status !== 'pending') return 'unchanged';

  if (payment.invoice_id) {
    const invoices = await tx.$queryRaw<Array<{ id: string; status: string }>>(
      Prisma.sql`
        SELECT invoice.id, COALESCE(invoice.status, '') AS status
        FROM public.subscription_invoices AS invoice
        JOIN public.subscription_payments AS payment
          ON payment.id = ${dto.payment_id}::uuid
         AND payment.tenant_id = ${dto.tenant_id}::uuid
         AND payment.invoice_id = invoice.id
         AND payment.status = 'pending'
        WHERE invoice.id = ${payment.invoice_id}::uuid
          AND invoice.tenant_id = ${dto.tenant_id}::uuid
        FOR UPDATE OF invoice
      `,
    );
    const invoice = invoices[0];
    if (!invoice) {
      throw new ConflictException('Linked subscription invoice was missing');
    }
    if (
      ['paid', 'cancelled', 'void', 'refunded'].includes(
        invoice.status.toLowerCase(),
      )
    ) {
      const refund = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        UPDATE public.subscription_payments AS payment
        SET status = 'refund_required',
            processed_at = ${dto.processed_at}::timestamptz
        WHERE payment.id = ${dto.payment_id}::uuid
          AND payment.tenant_id = ${dto.tenant_id}::uuid
          AND payment.invoice_id = ${payment.invoice_id}::uuid
          AND payment.status = 'pending'
        RETURNING payment.id
      `);
      requireWrite(refund, 'Subscription refund marker was not recorded');
      return 'settled';
    }

    const paid = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      WITH source AS (
        SELECT payment.id
        FROM public.subscription_payments AS payment
        WHERE payment.id = ${dto.payment_id}::uuid
          AND payment.tenant_id = ${dto.tenant_id}::uuid
          AND payment.invoice_id = ${payment.invoice_id}::uuid
          AND payment.status = 'pending'
      )
      UPDATE public.subscription_invoices AS invoice
      SET status = 'paid', paid_at = ${dto.processed_at}::timestamptz,
          updated_at = ${dto.processed_at}::timestamptz
      FROM source
      WHERE invoice.id = ${payment.invoice_id}::uuid
        AND invoice.tenant_id = ${dto.tenant_id}::uuid
      RETURNING invoice.id
    `);
    requireWrite(paid, 'Linked subscription invoice was not paid');
  }

  const completed = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    UPDATE public.subscription_payments AS payment
    SET status = 'completed', processed_at = ${dto.processed_at}::timestamptz
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.invoice_id IS NOT DISTINCT FROM ${payment.invoice_id}::uuid
      AND payment.status = 'pending'
    RETURNING payment.id
  `);
  requireWrite(completed, 'Subscription payment claim was lost');
  return 'settled';
}
