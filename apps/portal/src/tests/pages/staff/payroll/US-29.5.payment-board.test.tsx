/**
 * US-29.5 (FR-016, FR-017, FR-021, FR-022): payment facts are distinct per
 * employee. Each state has its own text label (not colour only), an unknown
 * state is never shown as settled, indeterminate carries the do-not-pay-again
 * copy, and unresolved amounts are totalled per currency, never across them.
 * The board offers no control that could record a provider fact.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderPayroll } from './payrollTestUtils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('react-i18next', async () => (await import('./payrollTestUtils')).i18nMock());

import { PayrollPaymentBoard } from '@/pages/staff/payroll/components/PayrollPaymentBoard';
import { PayStep } from '@/pages/staff/payroll/components/PayrollWorkspaceSteps';
import { totalByCurrency, formatPayrollMoney } from '@/pages/staff/payroll/payrollMoney';
import type { PayrollPaymentSummary } from '@/pages/staff/payroll/payrollTypes';

const DO_NOT_PAY_AGAIN = 'We are checking this payment. Please do not pay again.';

const SUMMARY: PayrollPaymentSummary = {
  currencies: [
    { currency: 'KES', instructed: '600.00', accepted: '100.00', settled: '100.00' },
    { currency: 'UGX', instructed: '5000', accepted: '0', settled: '0' },
  ],
  unresolved: [
    { currency: 'KES', amount: '100.00' },
    { currency: 'UGX', amount: '5000' },
  ],
  instructions: [
    { employeeId: 'e-1', state: 'INSTRUCTED', amount: '100.00', currency: 'KES' },
    { employeeId: 'e-2', state: 'ACCEPTED', amount: '100.00', currency: 'KES' },
    { employeeId: 'e-3', state: 'SETTLED', amount: '100.00', currency: 'KES' },
    { employeeId: 'e-4', state: 'RETURNED', amount: '100.00', currency: 'KES' },
    { employeeId: 'e-5', state: 'INDETERMINATE', amount: '0.10', currency: 'KES' },
    { employeeId: 'e-6', state: 'INDETERMINATE', amount: '0.20', currency: 'KES' },
    { employeeId: 'e-7', state: 'UNRESOLVED', amount: '5000', currency: 'UGX' },
    { employeeId: 'e-8', state: 'SOMETHING_NEW', amount: '100.00', currency: 'KES' },
  ],
};

function rowFor(employeeId: string) {
  return screen.getAllByTestId('payroll-board-row').find((r) => r.textContent?.includes(employeeId)) as HTMLElement;
}

beforeEach(() => {
  vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'true');
  api.get.mockReset();
  api.post.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe('US-29.5 payment status board', () => {
  it('gives each payment fact its own text label', () => {
    renderPayroll(<PayrollPaymentBoard summary={SUMMARY} />);
    expect(within(rowFor('e-1')).getByText('Instructed')).toBeInTheDocument();
    expect(within(rowFor('e-2')).getByText('Accepted, not settled')).toBeInTheDocument();
    expect(within(rowFor('e-3')).getByText('Settled')).toBeInTheDocument();
    expect(within(rowFor('e-4')).getByText('Returned')).toBeInTheDocument();
    expect(within(rowFor('e-5')).getByText('Checking')).toBeInTheDocument();
    expect(within(rowFor('e-7')).getByText('Unresolved')).toBeInTheDocument();
  });

  it('never shows an unknown state as settled', () => {
    renderPayroll(<PayrollPaymentBoard summary={SUMMARY} />);
    const row = rowFor('e-8');
    expect(within(row).getByText('Unknown state')).toBeInTheDocument();
    expect(within(row).queryByText('Settled')).not.toBeInTheDocument();
  });

  it('tells the user not to pay again for an indeterminate payment', () => {
    renderPayroll(<PayrollPaymentBoard summary={SUMMARY} />);
    expect(screen.getByTestId('payroll-indeterminate-warning')).toHaveTextContent(DO_NOT_PAY_AGAIN);
    expect(within(rowFor('e-5')).getByText(DO_NOT_PAY_AGAIN)).toBeInTheDocument();
    expect(within(rowFor('e-3')).queryByText(DO_NOT_PAY_AGAIN)).not.toBeInTheDocument();
  });

  it('totals unresolved amounts per currency and never across currencies', () => {
    renderPayroll(<PayrollPaymentBoard summary={SUMMARY} />);
    expect(screen.getByTestId('payroll-unresolved-KES')).toHaveTextContent('KES 100.00');
    expect(screen.getByTestId('payroll-unresolved-UGX')).toHaveTextContent('UGX 5,000');
    // Exact decimal: 0.10 + 0.20 is 0.30, not 0.30000000000000004.
    expect(screen.getByTestId('payroll-checking-KES')).toHaveTextContent('KES 0.30');
    expect(screen.queryByText(/5,100/)).not.toBeInTheDocument();
  });

  it('adds exactly and keeps currencies apart in the helper', () => {
    expect(
      totalByCurrency([
        { amount: '0.1', currency: 'KES' },
        { amount: '0.2', currency: 'KES' },
        { amount: '-0.05', currency: 'KES' },
        { amount: '7', currency: 'UGX' },
      ]),
    ).toEqual([
      { currency: 'KES', amount: '0.25' },
      { currency: 'UGX', amount: '7' },
    ]);
    expect(totalByCurrency([{ amount: 'abc', currency: 'KES' }])).toEqual([{ currency: 'KES', amount: null }]);
    expect(formatPayrollMoney('1234567.5', 'KES').text).toBe('KES 1,234,567.50');
    expect(formatPayrollMoney('-3', 'KES')).toMatchObject({ text: 'KES 3.00', negative: true });
  });

  it('offers no control that records acceptance, settlement or return', () => {
    renderPayroll(<PayrollPaymentBoard summary={SUMMARY} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('keeps payment initiation disabled until a provider is admitted', async () => {
    api.get.mockResolvedValueOnce({ data: SUMMARY });
    renderPayroll(<PayStep runId="run-1" />);
    expect(screen.getByTestId('payroll-pay-unavailable')).toHaveTextContent(
      'Payment initiation is not available: no payment provider is admitted for this school.',
    );
    expect(screen.queryByRole('button', { name: 'Send payment instructions' })).not.toBeInTheDocument();
    expect(await screen.findByTestId('payroll-payment-board')).toBeInTheDocument();
    expect(api.get.mock.calls[0][0]).toBe('/payroll/runs/run-1/payment-summary');
    expect(api.post).not.toHaveBeenCalled();
  });
});
