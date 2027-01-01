// The finance ledger's currency table decides minor digits, never Intl
// (feature-47 CO-4, feature-48 FR-005): Intl gives MGA and SOS none.
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { setOnline, ORG_ID } from './alumni-oec-test-helpers';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...args: unknown[]) => post(...args) } }));

import FundAllocationDialog from '@/pages/alumni/FundAllocationDialog';
import { checkMoneyInput, LEDGER_MINOR_EXPONENT, minorToDecimal } from '@/lib/api/financial/finance-adjustments/money';
import { decimalToMinorUnits, formatAllocationMoney, minorUnitsToDecimal } from '@/lib/api/fund-allocations';
import { formatExactAmount } from '@/lib/api/saas-lifecycle/money';

/** currency, typed amount, ledger minor units, decimal shown back. */
const CASES = [
  ['MGA', '2500.50', '250050', '2500.50'],
  ['SOS', '2500.50', '250050', '2500.50'],
  ['UGX', '2500', '2500', '2500'],
  ['TND', '2500.500', '2500500', '2500.500'],
] as const;

describe('one number from request to ledger', () => {
  it.each(CASES)('%s', (currency, typed, minor, shown) => {
    expect(checkMoneyInput(typed, currency)).toBeNull();
    expect(minorToDecimal(minor, LEDGER_MINOR_EXPONENT[currency])).toBe(shown);
    expect(decimalToMinorUnits(typed, currency)).toBe(minor);
    expect(minorUnitsToDecimal(minor, currency)).toBe(shown);
    expect(formatAllocationMoney(minor, currency)).toBe(`${shown} ${currency}`);
  });

  it('refuses a currency the table does not list', () => {
    expect(decimalToMinorUnits('10', 'XXX')).toBeNull();
    expect(decimalToMinorUnits('10', 'JPY')).toBeNull();
    expect(minorUnitsToDecimal('10', 'XXX')).toBeNull();
  });

  it.each([
    ['MGA', '2500', '2500.00'],
    ['SOS', '2500.5', '2500.50'],
    ['UGX', '2500', '2500'],
    ['TND', '2500.5', '2500.500'],
    // Not listed: the server's own digits, neither padded nor cut.
    ['JPY', '2500.5', '2500.5'],
  ])('formats a server %s amount without Intl digits', (currency, amount, shown) => {
    expect(formatExactAmount(amount, currency, 'en')?.replace(/[^0-9.]/g, '')).toBe(shown);
  });
});

describe('restricted-fund allocation screen', () => {
  beforeEach(() => {
    post.mockReset().mockResolvedValue({
      data: { id: 'a-1', fund_id: 'f-1', corrects_id: null, currency: 'MGA', amount_minor: '250050', created_at: '2026-12-31T00:00:00Z' },
    });
    setOnline(true);
  });

  it('sends MGA in hundredths and shows the same amount back', async () => {
    render(
      <FundAllocationDialog
        open
        onClose={vi.fn()}
        organizationId={ORG_ID}
        settlement={{ id: 's-1', contributionFamilyId: 'cf-1', settledMinor: '1000000', currency: 'MGA' }}
        funds={[{ id: 'f-1', label: 'Library fund', version: '1', purposeRef: 'p-1', purposeLabel: 'Books', currency: 'MGA' }]}
      />,
    );
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /restricted fund and purpose/i }));
    fireEvent.click(within(await screen.findByRole('listbox')).getByText(/Library fund/));
    fireEvent.change(screen.getByLabelText(/Amount \(MGA\)/), { target: { value: '2500.50' } });
    fireEvent.click(screen.getByRole('button', { name: /^allocate$/i }));
    await screen.findByText('Allocation recorded');
    expect(post.mock.calls[0][1]).toMatchObject({ currency: 'MGA', amount_minor: '250050' });
    expect(screen.getByText(/2500\.50 MGA allocated to/)).toBeInTheDocument();
  });
});
