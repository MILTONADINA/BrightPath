/**
 * US-29.5 (BP-PAYROLL-PAYMENT-RECONCILE-AC-001): the Reconcile step of the run
 * workspace. With the deny-by-default reconcile flag off it keeps the
 * "unavailable" notice and makes no recovery or reconciliation call; with it
 * on it shows the reconcile panel. The payment status board is shown in both
 * cases. The flag is never on without the payroll portal flag.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderPayroll } from './payrollTestUtils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('react-i18next', async () => (await import('./payrollTestUtils')).i18nMock());

import { ReconcileStep } from '@/pages/staff/payroll/components/PayrollWorkspaceSteps';
import { isPayrollReconcileEnabled, PAYROLL_RECONCILE_FLAG } from '@/pages/staff/payroll/payrollGate';

const SUMMARY = {
  currencies: [{ currency: 'KES', instructed: '100.00', accepted: '0', settled: '0' }],
  unresolved: [],
  instructions: [{ employeeId: 'e-1', state: 'INDETERMINATE', amount: '100.00', currency: 'KES' }],
};
const RECOVERY = {
  runId: 'run-1',
  instructions: [{ instructionId: 'ins-1', employeeId: 'e-1', amount: '100.00', currency: 'KES', state: 'INDETERMINATE' }],
};

function routeGets() {
  api.get.mockImplementation((path: string) =>
    Promise.resolve({ data: path.endsWith('/recovery/instructions') ? RECOVERY : SUMMARY }),
  );
}

beforeEach(() => {
  vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'true');
  api.get.mockReset();
  api.post.mockReset();
  routeGets();
});
afterEach(() => vi.unstubAllEnvs());

describe('US-29.5 reconcile step', () => {
  it('keeps the unavailable notice and calls no reconcile route while the flag is off', async () => {
    renderPayroll(<ReconcileStep runId="run-1" />);
    expect(screen.getByTestId('payroll-reconcile-unavailable')).toHaveTextContent(
      'Reconciliation is recorded only from authenticated bank or provider evidence.',
    );
    expect(await screen.findByTestId('payroll-payment-board')).toBeInTheDocument();
    const paths = api.get.mock.calls.map((call) => call[0]);
    expect(paths).toEqual(['/payroll/runs/run-1/payment-summary']);
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.queryByTestId('payroll-reconcile-panel')).not.toBeInTheDocument();
  });

  it('shows the reconcile panel and the payment board when the flag is on', async () => {
    vi.stubEnv('VITE_FF_PAYROLL_RECONCILE', 'true');
    renderPayroll(<ReconcileStep runId="run-1" />);
    expect(await screen.findByTestId('payroll-reconcile-panel')).toBeInTheDocument();
    expect(await screen.findByTestId('payroll-payment-board')).toBeInTheDocument();
    expect(screen.queryByTestId('payroll-reconcile-unavailable')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(api.get.mock.calls.map((call) => call[0])).toEqual(
        expect.arrayContaining(['/payroll/runs/run-1/recovery/instructions', '/payroll/runs/run-1/payment-summary']),
      ),
    );
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /mark.*paid|pay again|resend|Send payment instructions/i })).not.toBeInTheDocument();
  });

  it('is deny-by-default and never on without the portal flag', () => {
    expect(PAYROLL_RECONCILE_FLAG).toBe('VITE_FF_PAYROLL_RECONCILE');
    expect(isPayrollReconcileEnabled({})).toBe(false);
    expect(isPayrollReconcileEnabled({ VITE_FF_PAYROLL_RECONCILE: 'true' })).toBe(false);
    expect(isPayrollReconcileEnabled({ VITE_FF_PAYROLL_PORTAL: 'true', VITE_FF_PAYROLL_RECONCILE: 'yes' })).toBe(false);
    expect(isPayrollReconcileEnabled({ VITE_FF_PAYROLL_PORTAL: 'true', VITE_FF_PAYROLL_RECONCILE: 'true' })).toBe(true);
  });
});
