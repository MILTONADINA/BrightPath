import { describe, it, expect } from 'vitest';
import { formatCurrencyTotals, formatInvoiceTotalsByCurrency, formatRecordedMoney } from './invoice-currency-totals';
import { buildPlatformInvoiceView } from './platform-invoice-view';

describe('formatCurrencyTotals', () => {
  it('renders a dash when there are no totals', () => {
    expect(formatCurrencyTotals([])).toBe('—');
  });

  it('orders currencies alphabetically and joins them with a middle dot', () => {
    const rendered = formatCurrencyTotals([
      { amount: '1200.00', currency: 'USD' },
      { amount: '50.5', currency: 'KES' },
    ]);
    expect(rendered.indexOf('KSh')).toBeLessThan(rendered.indexOf('$'));
    expect(rendered).toContain(' · ');
    expect(rendered).toContain('1,200');
  });
});

describe('formatInvoiceTotalsByCurrency', () => {
  it('sums only invoices in the requested status, exactly, per currency', () => {
    const rendered = formatInvoiceTotalsByCurrency(
      [
        { amount: '100.00', currency: 'KES', status: 'paid' },
        { amount: '40.25', currency: 'KES', status: 'paid' },
        { amount: '9.00', currency: 'KES', status: 'pending' },
      ],
      'paid',
    );
    expect(rendered).toBe('KSh 140.25');
  });

  it('renders a dash when no invoice matches the status', () => {
    expect(
      formatInvoiceTotalsByCurrency([{ amount: '9.00', currency: 'KES', status: 'pending' }], 'overdue'),
    ).toBe('—');
  });
});

describe('null currency (B2, FR-009: never defaulted)', () => {
  it('renders an unrecorded-currency total last and without a currency symbol', () => {
    const rendered = formatCurrencyTotals([
      { amount: '5.00', currency: null },
      { amount: '1.00', currency: 'USD' },
    ]);
    expect(rendered.endsWith('5.00 (currency not recorded)')).toBe(true);
    expect(rendered.startsWith('$')).toBe(true);
  });

  it('formatRecordedMoney never invents a currency', () => {
    expect(formatRecordedMoney('7.00', null)).toBe('7.00 (currency not recorded)');
  });

  it('platform invoice view keeps a null invoice currency null instead of USD', () => {
    const view = buildPlatformInvoiceView({
      data: [{ id: 'i1', tenant_id: 't1', amount: '9.00', currency: null as unknown as string, status: 'pending', due_date: '2026-01-01' }],
      meta: { total: 1, page: 1, limit: 100, hasMore: false },
      totals: { paid: [], pending: [{ currency: null, amount: '9.00' }], overdue: [] },
    });
    expect(view.invoices[0].currency).toBeNull();
    expect(view.pendingAmount).toBe('9.00 (currency not recorded)');
  });
});
