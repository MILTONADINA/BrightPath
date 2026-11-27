import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get },
}));

import { fetchFinancialReportByTerm } from '@/lib/api/financial/term-report-pages';

const invoice = {
  id: '11111111-1111-4111-8111-111111111111',
  invoice_number: 'INV-1',
  total_amount: '100.00',
  amount_paid: '40.00',
  currency: 'KES',
  status: 'partial',
  due_date: '2026-08-31',
  student_name: 'Ada Lovelace',
  admission_number: 'BP-1',
};

const validReport = () => ({
  currency: 'KES',
  mixedCurrency: false,
  totalExpected: '100.00',
  totalCollected: '40.00',
  totalOutstanding: '60.00',
  collectionRate: '40.0',
  currencyTotals: [{
    currency: 'KES',
    totalExpected: '100.00',
    totalCollected: '40.00',
    totalOutstanding: '60.00',
    collectionRate: '40.0',
  }],
  paidCount: 0,
  pendingCount: 1,
  overdueCount: 0,
  invoices: [invoice],
  meta: {
    total: 1,
    limit: 100,
    hasMore: false,
    nextCursor: null,
    generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  },
});

describe('term report authoritative response boundary', () => {
  beforeEach(() => get.mockReset());

  it.each([
    ['top-level money is numeric', { totalExpected: 100 }],
    ['single-currency summary contradicts its bucket', { totalCollected: '39.99' }],
    ['single-currency response claims mixed currency', { mixedCurrency: true }],
    ['count summary does not equal the authoritative total', { pendingCount: 0 }],
    ['generation is not a canonical digest', { meta: { ...validReport().meta, generation: 'generation-1' } }],
    ['EOF carries a continuation cursor', { meta: { ...validReport().meta, nextCursor: 'forged' } }],
    ['invoice money is numeric', { invoices: [{ ...invoice, total_amount: 100 }] }],
    ['invoice identity is malformed', { invoices: [{ ...invoice, id: 'invoice-1' }] }],
  ])('rejects %s', async (_label, override) => {
    get.mockResolvedValue({ data: { ...validReport(), ...override } });

    await expect(fetchFinancialReportByTerm('term-1')).rejects.toThrow();
  });

  it('accepts invoices with no recorded currency as their own null bucket (B2, FR-009)', async () => {
    const report = {
      ...validReport(),
      currency: null,
      currencyTotals: [{ ...validReport().currencyTotals[0], currency: null }],
      invoices: [{ ...invoice, currency: null }],
    };
    get.mockResolvedValue({ data: report });

    const result = await fetchFinancialReportByTerm('term-1');
    expect(result.currency).toBeNull();
    expect(result.currencyTotals[0].currency).toBeNull();
    expect(result.invoices[0].currency).toBeNull();
  });

  it('rejects an internally inconsistent currency bucket', async () => {
    const report = validReport();
    report.currencyTotals[0] = {
      ...report.currencyTotals[0],
      totalOutstanding: '59.99',
    };
    get.mockResolvedValue({ data: report });

    await expect(fetchFinancialReportByTerm('term-1')).rejects.toThrow(
      'Invalid term report response',
    );
  });

  it('rejects detail rows that do not reconcile to the reported totals', async () => {
    get.mockResolvedValue({
      data: {
        ...validReport(),
        invoices: [{ ...invoice, amount_paid: '39.99' }],
      },
    });

    await expect(fetchFinancialReportByTerm('term-1')).rejects.toThrow(
      'Term report currency totals do not reconcile to its detail',
    );
  });
});
