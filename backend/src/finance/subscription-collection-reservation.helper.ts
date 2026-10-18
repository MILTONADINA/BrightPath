import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ReserveStripeSubscriptionDto } from './dto/stripe-settlement.dto';
import {
  isProviderPayableInvoiceStatus,
  isProviderRepairablePaidStatus,
} from './provider-invoice-payability';

type Tx = Prisma.TransactionClient;

type ReservationInvoice = {
  total_amount: string;
  currency: string | null;
  status: string | null;
};

type PendingSubscriptionPayment = {
  id: string;
  payment_reference: string | null;
  payment_method: string;
  amount: string;
  currency: string | null;
};

export type SubscriptionCollectionProvider = 'stripe' | 'mpesa';

export type SubscriptionCollectionReservation =
  | { outcome: 'not_found' }
  | { outcome: 'not_payable' }
  | { outcome: 'in_progress' }
  | { outcome: 'currency_not_supported' }
  | { outcome: 'whole_unit_required' }
  | {
      outcome: 'recover';
      payment_id: string;
      payment_reference: string;
      amount: string;
      currency: string;
    }
  | {
      outcome: 'reserved';
      payment_id: string;
      payment_reference: string;
      reservation_key: string;
      amount: string;
      currency: string;
    }
  | {
      outcome: 'resume';
      payment_id: string;
      payment_reference: string;
      reservation_key: string;
      amount: string;
      currency: string;
    };

const MONEY = /^(?:0|[1-9]\d*)\.\d{2}$/;

function fail(message: string): never {
  throw new ConflictException(message);
}

function moneyCents(value: unknown, context: string): bigint {
  if (typeof value !== 'string' || !MONEY.test(value)) {
    return fail(`${context} was not exact two-decimal money`);
  }
  return BigInt(value.replace('.', ''));
}

function moneyText(value: bigint): string {
  if (value < 0n) return fail('financial amount became negative');
  const digits = value.toString().padStart(3, '0');
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

function currency(value: string | null): string {
  const normalized = (value ?? 'USD').toUpperCase();
  if (!/^[A-Z]{3}$/.test(normalized)) return fail('invalid ledger currency');
  return normalized;
}

function oneWrite(rows: Array<{ id: string }>, message: string): void {
  if (rows.length !== 1) fail(message);
}

function providerTerms(provider: SubscriptionCollectionProvider) {
  return provider === 'stripe'
    ? { paymentMethod: 'card', referencePrefix: 'stripe-reservation:' }
    : { paymentMethod: 'mpesa', referencePrefix: 'mpesa-reservation:' };
}

/**
 * Reserve one exact, tenant-scoped subscription balance before any provider
 * request. The invoice lock and tenant finance advisory lock make Stripe,
 * M-Pesa, manual settlement and callbacks share one serialization boundary.
 */
export async function reserveSubscriptionCollectionInTransaction(
  tx: Tx,
  dto: ReserveStripeSubscriptionDto,
  provider: SubscriptionCollectionProvider,
): Promise<SubscriptionCollectionReservation> {
  const terms = providerTerms(provider);
  const invoices = await tx.$queryRaw<ReservationInvoice[]>(Prisma.sql`
    WITH writer_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(
        hashtextextended('brightpath:finance:' || ${dto.tenant_id}::text, 0)
      ) AS locked
    )
    SELECT invoice.total_amount::numeric(10, 2)::text AS total_amount,
      invoice.currency, invoice.status
    FROM public.subscription_invoices AS invoice
    CROSS JOIN writer_lock
    WHERE invoice.id = ${dto.invoice_id}::uuid
      AND invoice.tenant_id = ${dto.tenant_id}::uuid
    FOR UPDATE
  `);
  const invoice = invoices[0];
  if (!invoice) return { outcome: 'not_found' };
  const repairablePaid = isProviderRepairablePaidStatus(invoice.status);
  if (!isProviderPayableInvoiceStatus(invoice.status) && !repairablePaid) {
    return { outcome: 'not_payable' };
  }
  const invoiceCurrency = currency(invoice.currency);
  const mismatches = await tx.$queryRaw<Array<{ present: boolean }>>(Prisma.sql`
    SELECT EXISTS (
      SELECT 1 FROM public.subscription_payments AS payment
      WHERE payment.invoice_id = ${dto.invoice_id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
        AND payment.status = 'completed'
        AND upper(COALESCE(payment.currency, 'USD')) <> ${invoiceCurrency}
    ) AS present
  `);
  if (mismatches[0]?.present) fail('completed payment currency mismatch');

  const coverageRows = await tx.$queryRaw<Array<{ amount: string }>>(Prisma.sql`
    SELECT COALESCE(sum(payment.amount), 0)::numeric(10, 2)::text AS amount
    FROM public.subscription_payments AS payment
    WHERE payment.invoice_id = ${dto.invoice_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.status = 'completed'
      AND upper(COALESCE(payment.currency, 'USD')) = ${invoiceCurrency}
  `);
  const total = moneyCents(invoice.total_amount, 'subscription invoice total');
  const covered = moneyCents(
    coverageRows[0]?.amount,
    'completed subscription coverage',
  );
  const outstanding = total - covered;
  if (outstanding <= 0n) {
    const paid = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE public.subscription_invoices AS invoice
      SET status = 'paid', paid_at = COALESCE(invoice.paid_at, CURRENT_TIMESTAMP),
          updated_at = CURRENT_TIMESTAMP
      WHERE invoice.id = ${dto.invoice_id}::uuid
        AND invoice.tenant_id = ${dto.tenant_id}::uuid
      RETURNING invoice.id
    `);
    oneWrite(paid, 'subscription invoice paid state was not durable');
    return { outcome: 'not_payable' };
  }
  if (repairablePaid) {
    const repaired = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE public.subscription_invoices AS invoice
      SET status = 'partial', paid_at = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE invoice.id = ${dto.invoice_id}::uuid
        AND invoice.tenant_id = ${dto.tenant_id}::uuid
        AND lower(COALESCE(invoice.status, '')) = 'paid'
      RETURNING invoice.id
    `);
    oneWrite(repaired, 'stale subscription paid state was not repaired');
  }
  if (provider === 'mpesa' && invoiceCurrency !== 'KES') {
    return { outcome: 'currency_not_supported' };
  }
  if (provider === 'mpesa' && outstanding % 100n !== 0n) {
    return { outcome: 'whole_unit_required' };
  }

  const pending = await tx.$queryRaw<PendingSubscriptionPayment[]>(Prisma.sql`
    SELECT payment.id, payment.payment_reference, payment.payment_method,
      payment.amount::numeric(10, 2)::text AS amount, payment.currency
    FROM public.subscription_payments AS payment
    WHERE payment.invoice_id = ${dto.invoice_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.status = 'pending'
    ORDER BY payment.created_at, payment.id
    FOR UPDATE
  `);
  if (pending.length > 1)
    fail('subscription invoice has competing reservations');
  const existing = pending[0];
  if (existing) {
    const reference = existing.payment_reference?.trim() ?? '';
    const response = {
      payment_id: existing.id,
      payment_reference: reference,
      amount: moneyText(moneyCents(existing.amount, 'reservation amount')),
      currency: currency(existing.currency),
    };
    if (
      provider === 'stripe' &&
      existing.payment_method.toLowerCase() === terms.paymentMethod &&
      reference.startsWith(terms.referencePrefix) &&
      reference.length > terms.referencePrefix.length
    ) {
      return {
        outcome: 'resume',
        ...response,
        reservation_key: reference.slice(terms.referencePrefix.length),
      };
    }
    if (
      provider === 'stripe' &&
      existing.payment_method.toLowerCase() === terms.paymentMethod &&
      reference
    ) {
      return { outcome: 'recover', ...response };
    }
    return { outcome: 'in_progress' };
  }

  const amount = moneyText(outstanding);
  const inserted = await tx.$queryRaw<PendingSubscriptionPayment[]>(Prisma.sql`
    WITH identity AS (SELECT gen_random_uuid() AS id)
    INSERT INTO public.subscription_payments (
      id, tenant_id, invoice_id, amount, currency, payment_method,
      payment_reference, status, created_at
    )
    SELECT identity.id, ${dto.tenant_id}::uuid, ${dto.invoice_id}::uuid,
      ${amount}::numeric(10, 2), ${invoiceCurrency}, ${terms.paymentMethod},
      ${terms.referencePrefix} || identity.id::text, 'pending', CURRENT_TIMESTAMP
    FROM identity
    RETURNING id, payment_reference, payment_method,
      amount::numeric(10, 2)::text AS amount, currency
  `);
  if (inserted.length !== 1 || !inserted[0].payment_reference) {
    return fail(`${provider} subscription reservation was not durable`);
  }
  return {
    outcome: 'reserved',
    payment_id: inserted[0].id,
    payment_reference: inserted[0].payment_reference,
    reservation_key: inserted[0].id,
    amount: moneyText(moneyCents(inserted[0].amount, 'reservation amount')),
    currency: currency(inserted[0].currency),
  };
}
