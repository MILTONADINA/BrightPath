import { describe, expect, it } from 'vitest';
import Papa from 'papaparse';

import { buildPaymentHistoryCsv } from '@/components/finance/payment-history-csv';
import type { PaymentHistoryRow } from '@/lib/api/financial/refunds';

function payment(overrides: Partial<PaymentHistoryRow> = {}): PaymentHistoryRow {
  return {
    id: 'payment-csv-1',
    amount: '1500.00',
    currency: 'KES',
    payment_type: 'tuition',
    payment_method: 'mpesa',
    status: 'completed',
    transaction_id: 'TX-ORDINARY-1',
    transaction_ref: null,
    description: 'Ordinary tuition payment',
    created_at: '2026-08-01T10:00:00.000Z',
    ...overrides,
  };
}

function parse(csv: string): string[][] {
  const result = Papa.parse<string[]>(csv);
  expect(result.errors).toEqual([]);
  return result.data;
}

describe('payment history CSV', () => {
  it('round-trips a tagged comma, quote, and CRLF field without shifting rows or columns', () => {
    const taggedDescription = 'Term 1, receipt "ORIGINAL"\r\nPaid in full';
    const rows = parse(buildPaymentHistoryCsv([
      payment({
        transaction_id: '=HYPERLINK("https://invalid.example")',
        description: taggedDescription,
      }),
    ]));

    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual([
      'Date', 'Type', 'Method', 'Amount', 'Status', 'Transaction ID', 'Description',
    ]);
    expect(rows[1]).toHaveLength(7);
    expect(rows[1][5]).toBe('\'=HYPERLINK("https://invalid.example")');
    expect(rows[1][6]).toBe(taggedDescription);
  });

  it('preserves ordinary single-row values without inventing spreadsheet prefixes', () => {
    const rows = parse(buildPaymentHistoryCsv([payment()]));

    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveLength(7);
    expect(rows[1][1]).toBe('tuition');
    expect(rows[1][2]).toBe('mpesa');
    expect(rows[1][5]).toBe('TX-ORDINARY-1');
    expect(rows[1][6]).toBe('Ordinary tuition payment');
  });
});
