import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { CustomPlanPriceSummary } from '@/components/onboarding/CustomPlanPriceSummary';
import { quoteFixture } from '@/lib/api/self-signup/fixtures.test-helper';
import { runAxe } from '@/tests/setup/axe-helper';

afterEach(cleanup);

describe('CustomPlanPriceSummary server-quote contract (legacy assertion migration)', () => {
  it('P01 omits feature/storage surcharges and itemises the server quote', () => {
    render(<CustomPlanPriceSummary quote={quoteFixture()} />);
    // Preserves: queryByText('Selected Features') === null.
    expect(screen.queryByText('Selected Features')).not.toBeInTheDocument();
    // Preserves: queryByText('SMS Communications') === null.
    expect(screen.queryByText('SMS Communications')).not.toBeInTheDocument();
    // Replaces: getByText('Student Seats (200 units)').
    expect(screen.getByText('80 expected students in KE')).toBeInTheDocument();
    // Replaces: getByText('+5,000 KES').
    expect(screen.getByText('Per student: KES 100.00; minimum: KES 7500.00 per term')).toBeInTheDocument();
    // Replaces: getByText('Storage (GB) (10 units)').
    expect(screen.getByText('All modules included')).toBeInTheDocument();
    // Replaces: getByText('+1,000 KES').
    expect(screen.getByText('Subtotal: KES 8000.00')).toBeInTheDocument();
    // Replaces: getByText('6,500 KES').
    expect(screen.getByText('KES 8000.00 per term, prepaid')).toBeInTheDocument();
  });

  it('P02 renders an all-module heading instead of Total Monthly Cost', () => {
    render(<CustomPlanPriceSummary quote={quoteFixture()} />);
    // Replaces: getByText('Total Monthly Cost').
    expect(screen.getByRole('heading', { name: 'All modules included' })).toBeInTheDocument();
  });

  it('P03 preserves the exact server decimal total instead of a numeric estimate', () => {
    render(<CustomPlanPriceSummary quote={quoteFixture({ currency: 'USD', country: 'UG', total: '64.000000' })} />);
    // Replaces: getByText(/5,000 KES/).
    expect(screen.getByText('USD 64.000000 per term, prepaid')).toBeInTheDocument();
  });

  it('P04 displays no setup fee and server minimum, never a fixed platform fee', () => {
    render(<CustomPlanPriceSummary quote={quoteFixture({ minimum: '8123.456789', unitPrice: '123.456789' })} />);
    // Replaces: getByText('Base Platform Fee').
    expect(screen.getByText('No setup fee. Quote expires: 2026-12-22T12:05:00Z')).toBeInTheDocument();
    // Replaces: getAllByText('2,000 KES').length >= 1.
    expect(screen.getByText('Per student: KES 123.456789; minimum: KES 8123.456789 per term')).toBeInTheDocument();
    expect(screen.queryByText('Base Platform Fee')).not.toBeInTheDocument();
  });

  it('P05 uses the server billing period instead of assuming monthly billing', () => {
    const { rerender } = render(<CustomPlanPriceSummary quote={quoteFixture()} />);
    // Replaces: getByText('per month').
    expect(screen.getByText('KES 8000.00 per term, prepaid')).toBeInTheDocument();
    rerender(<CustomPlanPriceSummary quote={quoteFixture({ country: 'US', currency: 'USD', period: 'month', total: '160.00' })} />);
    expect(screen.getByText('USD 160.00 per month, prepaid')).toBeInTheDocument();
    expect(screen.queryByText('KES 8000.00 per term, prepaid')).not.toBeInTheDocument();
  });

  it('P06 shows all modules and versioned SMS allowance instead of selected extras', () => {
    render(<CustomPlanPriceSummary quote={quoteFixture({ trialDays: 45, smsAllowance: 9 })} />);
    // Replaces: getByText('Selected Features').
    expect(screen.getByRole('heading', { name: 'All modules included' })).toBeInTheDocument();
    // Replaces: getByText('SMS Communications').
    expect(screen.getByText('Trial: 45 days; SMS allowance: 9. Additional SMS is charged at cost.')).toBeInTheDocument();
  });

  it('P07 has no optional-feature pricing section', () => {
    render(<CustomPlanPriceSummary quote={quoteFixture()} />);
    // Preserves: queryByText('Selected Features') === null.
    expect(screen.queryByText('Selected Features')).not.toBeInTheDocument();
  });

  it('P08 shows the enrolment basis and subtotal instead of capacity charges', () => {
    render(<CustomPlanPriceSummary quote={quoteFixture({ basis: 'active', quantity: 0, subtotal: '0.00', total: '7500.00' })} />);
    // Replaces: getByText('Capacity Charges').
    expect(screen.getByText('Subtotal: KES 0.00')).toBeInTheDocument();
    // Replaces: getByText(/Student Seats/).
    expect(screen.getByText('0 active students in KE')).toBeInTheDocument();
    expect(screen.getByText('KES 7500.00 per term, prepaid')).toBeInTheDocument();
  });

  it('P09 shows immutable version and expiry instead of an approval estimate', () => {
    render(<CustomPlanPriceSummary quote={quoteFixture({ priceVersion: 'price-2', regionVersion: 'region-3' })} />);
    // Replaces: getByText(/Subject to approval/).
    expect(screen.getByText('Price version: price-2; region map: region-3')).toBeInTheDocument();
    expect(screen.getByText('No setup fee. Quote expires: 2026-12-22T12:05:00Z')).toBeInTheDocument();
  });

  it('P10 shows exact server tax, not an optional-feature surcharge or invented tax', () => {
    const { rerender } = render(<CustomPlanPriceSummary quote={quoteFixture({ tax: '12.345678' })} />);
    // Replaces: getByText('+1,000 KES').
    expect(screen.getByText('Tax: KES 12.345678')).toBeInTheDocument();
    rerender(<CustomPlanPriceSummary quote={quoteFixture()} />);
    expect(screen.getByText('Tax has not been determined. No tax rate is assumed.')).toBeInTheDocument();
    expect(screen.queryByText('Tax: KES 12.345678')).not.toBeInTheDocument();
  });

  it('P11 renders an accessible labelled summary instead of a mocked card container', async () => {
    const { container, rerender } = render(<CustomPlanPriceSummary quote={quoteFixture()} />);
    // Replaces: getByTestId('card').
    expect(screen.getByLabelText('Server price list quote')).toBeInTheDocument();
    expect((await runAxe(container)).violations).toEqual([]);
    rerender(<CustomPlanPriceSummary />);
    expect(screen.getByRole('alert')).toHaveTextContent('A server price list quote is required.');
    expect(screen.queryByLabelText('Server price list quote')).not.toBeInTheDocument();
    expect((await runAxe(container)).violations).toEqual([]);
  });
});