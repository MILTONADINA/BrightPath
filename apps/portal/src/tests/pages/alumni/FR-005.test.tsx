// FR-005 (BP-BLUEPRINT-0710-FUND-ALLOCATE-001): a separately authorized
// allocation binds an EXACT settled amount and currency to its approved
// restricted fund/purpose. Exact-money strings only; never a number; never a
// fee/invoice field.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { setOnline, ORG_ID } from './alumni-oec-test-helpers';

expect.extend(toHaveNoViolations);

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...args: unknown[]) => post(...args) } }));

import FundAllocationDialog from '@/pages/alumni/FundAllocationDialog';
import { decimalToMinorUnits, minorUnitsToDecimal } from '@/lib/api/fund-allocations';

const settlement = { id: 's-1', contributionFamilyId: 'cf-1', settledMinor: '1000000', currency: 'KES' };
const funds = [
  { id: 'f-kes', label: 'Library fund', version: '3', purposeRef: 'purpose-library', purposeLabel: 'Library books', currency: 'KES' },
  { id: 'f-usd', label: 'Bursary fund', version: '1', purposeRef: 'purpose-bursary', purposeLabel: 'Bursaries', currency: 'USD' },
];

function openDialog() {
  return render(<FundAllocationDialog open onClose={vi.fn()} organizationId={ORG_ID} settlement={settlement} funds={funds} />);
}

async function chooseFund(label: RegExp) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /restricted fund and purpose/i }));
  fireEvent.click(within(await screen.findByRole('listbox')).getByText(label));
}

describe('FR-005 exact restricted-fund allocation', () => {
  beforeEach(() => {
    post.mockReset();
    setOnline(true);
  });

  it('converts exact decimal text to minor units without floating point', () => {
    expect(decimalToMinorUnits('4000.50', 'KES')).toBe('400050');
    expect(decimalToMinorUnits('0.10', 'KES')).toBe('10');
    expect(decimalToMinorUnits('4000.505', 'KES')).toBeNull();
    expect(decimalToMinorUnits('4,000.50', 'KES')).toBeNull();
    expect(decimalToMinorUnits('0', 'KES')).toBeNull();
    expect(decimalToMinorUnits('1e3', 'KES')).toBeNull();
    expect(decimalToMinorUnits('9007199254740993.01', 'KES')).toBeNull();
    expect(decimalToMinorUnits('90071992547409.93', 'KES')).toBe('9007199254740993');
    expect(minorUnitsToDecimal('400050', 'KES')).toBe('4000.50');
    expect(minorUnitsToDecimal('5', 'KES')).toBe('0.05');
  });

  it('shows the settled amount with its currency code', () => {
    openDialog();
    expect(screen.getByText('10000.00 KES')).toBeInTheDocument();
  });

  it('sends exact strings, the fund version and purpose, with Idempotency-Key = intent_id', async () => {
    post.mockResolvedValue({ data: { id: 'a-1', fund_id: 'f-kes', corrects_id: null, currency: 'KES', amount_minor: '400000', created_at: '2026-11-12T00:00:00Z' } });
    openDialog();
    await chooseFund(/Library fund/);
    fireEvent.change(screen.getByLabelText(/Amount \(KES\)/), { target: { value: '4000.00' } });
    fireEvent.click(screen.getByRole('button', { name: /^allocate$/i }));
    await screen.findByText('Allocation recorded');
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/finance/fund-allocations');
    expect(body).toMatchObject({
      organization_id: ORG_ID, settlement_id: 's-1', contribution_family_id: 'cf-1', fund_id: 'f-kes',
      fund_version: '3', purpose_ref: 'purpose-library', currency: 'KES', amount_minor: '400000',
    });
    expect(typeof body.amount_minor).toBe('string');
    expect(body).not.toHaveProperty('invoice_id');
    expect(body).not.toHaveProperty('tax_deductible');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('does not offer a fund in another currency', async () => {
    openDialog();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /restricted fund and purpose/i }));
    const usd = within(await screen.findByRole('listbox')).getByText(/Bursary fund/).closest('li');
    expect(usd).toHaveAttribute('aria-disabled', 'true');
  });

  it('refuses an inexact amount before sending', async () => {
    openDialog();
    await chooseFund(/Library fund/);
    fireEvent.change(screen.getByLabelText(/Amount \(KES\)/), { target: { value: '10.005' } });
    fireEvent.blur(screen.getByLabelText(/Amount \(KES\)/));
    expect(screen.getByText(/exact positive amount in KES/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^allocate$/i })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it('shows a truthful empty state when no settlement is supplied', () => {
    render(<FundAllocationDialog open onClose={vi.fn()} organizationId={ORG_ID} />);
    expect(screen.getByText(/No settled contribution is selected/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^allocate$/i })).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { baseElement } = openDialog();
    expect(await axe(baseElement)).toHaveNoViolations();
  });
});
