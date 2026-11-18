import { describe, it, expect } from 'vitest';
import {
  mapInvoiceRow,
  mapInvoiceRows,
} from '@/lib/api/financial/invoice-row-mapper';
import { deriveStoredFeeBalance } from '@/lib/fee-currency';

/**
 * The database column is `amount_paid`; the portal's `Invoice` type calls it
 * `paid_amount`. Three finance fetchers returned raw Prisma rows without
 * converting, so `paid_amount` was `undefined` and every consumer's `?? 0`
 * turned it into zero — most seriously in MTNMobileMoneyPayments, which charged
 * `total_amount - (paid_amount ?? 0)`, i.e. the FULL invoice, to a parent who
 * had already paid most of it.
 */
describe('mapInvoiceRow', () => {
  it('renames amount_paid to paid_amount', () => {
    const row = mapInvoiceRow({ amount_paid: '40000', total_amount: '50000' });
    expect(row.paid_amount).toBe('40000');
    expect(row.total_amount).toBe('50000');
  });

  // This is the overcharge, expressed directly: the outstanding balance a
  // payment screen computes must be the REMAINDER, never the face value.
  it('yields the true outstanding balance, not the full invoice', () => {
    const row = mapInvoiceRow({ amount_paid: '40000', total_amount: '50000' });
    expect(deriveStoredFeeBalance(row.total_amount, row.paid_amount)).toBe('10000.00');
  });

  it('leaves a fully-paid invoice with a zero balance so it filters out', () => {
    const row = mapInvoiceRow({ amount_paid: '50000', total_amount: '50000' });
    expect(deriveStoredFeeBalance(row.total_amount, row.paid_amount)).toBe('0.00');
  });

  // @db.Decimal serialises as a STRING over JSON, so the raw values are not
  // necessarily numbers — untouched, `"40000" - 0` style arithmetic and
  // toLocaleString() both misbehave.
  it('preserves Decimal strings rather than coercing them to floats', () => {
    const row = mapInvoiceRow({ amount_paid: '40000.50', total_amount: '50000.00' });
    expect(row.paid_amount).toBe('40000.50');
    expect(row.total_amount).toBe('50000.00');
    expect(typeof row.paid_amount).toBe('string');
  });

  it('treats a null/absent amount_paid as zero paid', () => {
    expect(mapInvoiceRow({ amount_paid: null, total_amount: '100' }).paid_amount).toBe('0');
    expect(mapInvoiceRow({ total_amount: '100' }).paid_amount).toBe('0');
  });

  it('normalizes every Decimal-backed invoice and line-item field as exact text', () => {
    const row = mapInvoiceRow({
      subtotal: '100.10',
      discount_amount: '0.10',
      total_amount: '100.00',
      amount_paid: '25.00',
      balance: '75.00',
      invoiceItems: [
        {
          id: 'item-1', tenant_id: 't1', invoice_id: 'inv-1', description: 'Tuition',
          quantity: 1, unit_price: '100.10', amount: '100.10', created_at: '2026-01-01', updated_at: '2026-01-01',
        },
      ],
    });
    expect(row).toMatchObject({
      subtotal: '100.10', discount_amount: '0.10', total_amount: '100.00',
      paid_amount: '25.00', balance: '75.00',
      invoiceItems: [{ unit_price: '100.10', amount: '100.10' }],
    });
  });

  it('drops the raw key so two names cannot drift apart', () => {
    const row = mapInvoiceRow({ amount_paid: '1', total_amount: '2' });
    expect('amount_paid' in row).toBe(false);
  });

  // The mapper must not widen the row: an earlier version used an index
  // signature and erased every other column's type, which the portal typecheck
  // ratchet caught as 20 new errors.
  it('preserves every other field on the row', () => {
    const row = mapInvoiceRow({
      id: 'inv-1',
      invoice_number: 'INV-001',
      status: 'partial',
      amount_paid: '10',
      total_amount: '100',
      students: { first_name: 'Amina', last_name: 'Otieno' },
    });
    expect(row.id).toBe('inv-1');
    expect(row.invoice_number).toBe('INV-001');
    expect(row.status).toBe('partial');
    expect(row.students.first_name).toBe('Amina');
  });
});

describe('mapInvoiceRows', () => {
  it('maps every row in a list', () => {
    const rows = mapInvoiceRows([
      { amount_paid: '10', total_amount: '100' },
      { amount_paid: '20', total_amount: '200' },
    ]);
    expect(rows.map((r) => r.paid_amount)).toEqual(['10', '20']);
  });

  // A non-array body (error envelope, 204, proxy HTML) must not throw inside a
  // react-query fetcher.
  it('returns [] for a non-array body instead of throwing', () => {
    expect(mapInvoiceRows(undefined as never)).toEqual([]);
    expect(mapInvoiceRows({ error: 'boom' } as never)).toEqual([]);
  });
});
