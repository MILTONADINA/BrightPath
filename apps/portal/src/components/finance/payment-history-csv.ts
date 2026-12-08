import type { PaymentHistoryRow } from '@/lib/api/financial/refunds';
import { serializeCsvRows } from '@/lib/csv/serializeCsv';

const HEADERS = [
  'Date',
  'Type',
  'Method',
  'Amount',
  'Status',
  'Transaction ID',
  'Description',
] as const;

export function paymentHistoryRows(history: PaymentHistoryRow[]) {
  const rows = history.map((payment) => [
    new Date(payment.created_at).toLocaleString(),
    payment.payment_type,
    payment.payment_method,
    `${payment.amount} ${payment.currency}`,
    payment.status,
    payment.transaction_id || payment.transaction_ref || '-',
    payment.description || '-',
  ]);
  return [HEADERS, ...rows];
}

export function buildPaymentHistoryCsv(history: PaymentHistoryRow[]): string {
  return serializeCsvRows(paymentHistoryRows(history));
}
