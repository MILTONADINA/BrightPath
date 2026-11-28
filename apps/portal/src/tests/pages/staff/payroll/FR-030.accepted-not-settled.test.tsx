/**
 * FR-030 (with FR-029, FR-021): accepted instructions remain distinct from
 * settled payroll value. Accepted rows never read as settled, accepted and
 * settled totals are reported separately per currency (with a screen-reader
 * summary), and the portal has no way to record an acceptance itself.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderPayroll } from './payrollTestUtils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('react-i18next', async () => (await import('./payrollTestUtils')).i18nMock());

import { PayrollPaymentBoard } from '@/pages/staff/payroll/components/PayrollPaymentBoard';
import { paymentStateLabelKey } from '@/pages/staff/payroll/components/PayrollPaymentBoard.helpers';
import { ReconcileStep } from '@/pages/staff/payroll/components/PayrollWorkspaceSteps';
import type { PayrollPaymentSummary } from '@/pages/staff/payroll/payrollTypes';

const SUMMARY: PayrollPaymentSummary = {
  currencies: [
    { currency: 'KES', instructed: '300.00', accepted: '200.00', settled: '0.00' },
    { currency: 'NGN', instructed: '50000.00', accepted: '0.00', settled: '50000.00' },
  ],
  unresolved: [],
  instructions: [
    { employeeId: 'e-1', state: 'ACCEPTED', amount: '100.00', currency: 'KES' },
    { employeeId: 'e-2', state: 'ACCEPTED', amount: '100.00', currency: 'KES' },
    { employeeId: 'e-3', state: 'INSTRUCTED', amount: '100.00', currency: 'KES' },
    { employeeId: 'e-4', state: 'SETTLED', amount: '50000.00', currency: 'NGN' },
  ],
};

beforeEach(() => {
  vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'true');
  api.get.mockReset();
  api.post.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe('FR-030 accepted is not settled', () => {
  it('labels an accepted instruction as not settled', () => {
    renderPayroll(<PayrollPaymentBoard summary={SUMMARY} />);
    const rows = screen.getAllByTestId('payroll-board-row');
    const accepted = rows.filter((r) => r.textContent?.includes('e-1') || r.textContent?.includes('e-2'));
    for (const row of accepted) {
      expect(within(row).getByText('Accepted, not settled')).toBeInTheDocument();
      expect(within(row).queryByText('Settled')).not.toBeInTheDocument();
    }
    expect(paymentStateLabelKey('ACCEPTED')).not.toBe(paymentStateLabelKey('SETTLED'));
  });

  it('explains that only settled wages are paid when anything is accepted', () => {
    renderPayroll(<PayrollPaymentBoard summary={SUMMARY} />);
    expect(screen.getByTestId('payroll-accepted-not-settled')).toHaveTextContent(
      'Accepted by the bank is not the same as settled. Only settled wages are paid.',
    );
  });

  it('reports accepted and settled totals separately for each currency', () => {
    renderPayroll(<PayrollPaymentBoard summary={SUMMARY} />);
    const kes = screen.getByTestId('payroll-totals-KES');
    expect(kes).toHaveTextContent('KES: instructed KES 300.00, accepted KES 200.00, settled KES 0.00.');
    const ngn = screen.getByTestId('payroll-totals-NGN');
    expect(ngn).toHaveTextContent('NGN: instructed NGN 50,000.00, accepted NGN 0.00, settled NGN 50,000.00.');
    // No cross-currency grand total exists anywhere on the board.
    expect(screen.queryByText(/50,300|50,200/)).not.toBeInTheDocument();
  });

  it('marks state chips by text and data-state, not by colour alone', () => {
    renderPayroll(<PayrollPaymentBoard summary={SUMMARY} />);
    const chips = document.querySelectorAll('[data-state]');
    const states = Array.from(chips).map((c) => [c.getAttribute('data-state'), c.textContent]);
    expect(states).toEqual([
      ['ACCEPTED', 'Accepted, not settled'],
      ['ACCEPTED', 'Accepted, not settled'],
      ['INSTRUCTED', 'Instructed'],
      ['SETTLED', 'Settled'],
    ]);
  });

  it('offers no portal control to record acceptance or reconciliation', async () => {
    api.get.mockResolvedValueOnce({ data: SUMMARY });
    renderPayroll(<ReconcileStep runId="run-1" />);
    expect(
      screen.getByText(
        'Reconciliation is recorded only from authenticated bank or provider evidence. Recording it here is not available yet.',
      ),
    ).toBeInTheDocument();
    await screen.findByTestId('payroll-payment-board');
    expect(screen.queryByRole('button', { name: /accept|settle|reconcile|record/i })).not.toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });
});
