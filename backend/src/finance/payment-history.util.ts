/**
 * Payment-history timeline mapping.
 *
 * Maps a tenant-scoped `payments` row to the flat shape the parent/student
 * timeline (portal PaymentHistoryTimeline) consumes. The portal type carries a
 * `transaction_id`, but the DB column is `payment_reference`, so we map that
 * across here (falling back to the row id) instead of leaking the raw column
 * name to the client.
 */
export interface PaymentHistoryItem {
  id: string;
  amount: string;
  currency: string | null;
  payment_method: string;
  payment_date: string;
  transaction_id: string;
  status: string;
}

interface PaymentRow {
  id: string;
  amount: { toString(): string } | number | null;
  currency: string | null;
  payment_method: string | null;
  payment_date: Date | string | null;
  payment_reference: string | null;
  status: string | null;
}

export function toPaymentHistoryItem(p: PaymentRow): PaymentHistoryItem {
  if (p.amount === null || p.currency === null || p.status === null) {
    throw new UnprocessableEntityException(
      `Payment ${p.id} is missing an authoritative amount, currency, or status`,
    );
  }
  const date =
    p.payment_date instanceof Date
      ? p.payment_date.toISOString()
      : (p.payment_date ?? new Date().toISOString());
  return {
    id: p.id,
    amount: p.amount.toString(),
    currency: p.currency,
    payment_method: p.payment_method ?? 'unknown',
    payment_date: date,
    transaction_id: p.payment_reference ?? p.id,
    status: p.status,
  };
}
import { UnprocessableEntityException } from '@nestjs/common';
