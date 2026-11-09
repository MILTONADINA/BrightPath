import { describe, it, expect } from 'vitest';
import { formatCurrencyTotals, formatInvoiceTotalsByCurrency } from './invoice-currency-totals';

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
