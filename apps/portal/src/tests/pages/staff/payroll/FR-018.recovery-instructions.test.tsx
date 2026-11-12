/**
 * FR-018 (BP-PAYROLL-PAYMENT-RECONCILE-001): the restricted recovery list is
 * read from GET /payroll/runs/:runId/recovery/instructions, the route that
 * survives staff exit and profile disable. The portal shows loading, empty,
 * error-with-correlation-id, denied, non-disclosing not-found and offline
 * states, and makes no call while offline or while the flags are off.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { payrollRefusal, renderPayroll } from './payrollTestUtils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const net = vi.hoisted(() => ({ online: true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => net.online }));
vi.mock('react-i18next', async () => (await import('./payrollTestUtils')).i18nMock());

import { PayrollReconcilePanel } from '@/pages/staff/payroll/components/PayrollReconcilePanel';
import { listRecoveryInstructions } from '@/pages/staff/payroll/payrollReconcileApi';

beforeEach(() => {
  net.online = true;
  vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'true');
  vi.stubEnv('VITE_FF_PAYROLL_RECONCILE', 'true');
  api.get.mockReset();
  api.post.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe('FR-018 restricted recovery list', () => {
  it('reads the restricted recovery route for the run', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        runId: 'run 1',
        instructions: [{ instructionId: 'ins-1', employeeId: 'e-1', amount: '10.00', currency: 'KES', state: 'INDETERMINATE' }],
      },
    });
    renderPayroll(<PayrollReconcilePanel runId="run 1" />);
    await screen.findByTestId('payroll-reconcile-row');
    expect(api.get.mock.calls[0][0]).toBe('/payroll/runs/run%201/recovery/instructions');
    expect(api.get.mock.calls[0][1].headers['X-Request-Id']).toEqual(expect.any(String));
    expect(screen.getByText(/stays available after staff exit or a profile disable/)).toBeInTheDocument();
  });

  it('normalises a malformed response to an empty list', async () => {
    api.get.mockResolvedValueOnce({ data: { instructions: 'nope' } });
    await expect(listRecoveryInstructions('run-9')).resolves.toEqual({ runId: 'run-9', instructions: [] });
  });

  it('shows a loading state, then the empty state', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    api.get.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    resolve({ data: { runId: 'run-1', instructions: [] } });
    expect(await screen.findByText('No payments need reconciliation.')).toBeInTheDocument();
  });

  it('answers a missing grant with the non-disclosing not-found state', async () => {
    api.get.mockRejectedValueOnce(payrollRefusal(404, 'NOT_FOUND'));
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    expect(await screen.findByTestId('payroll-not-found')).toBeInTheDocument();
    expect(screen.queryByTestId('payroll-reconcile-row')).not.toBeInTheDocument();
    expect(screen.queryByText(/KES|UGX/)).not.toBeInTheDocument();
  });

  it('shows the denied state for a missing capability', async () => {
    api.get.mockRejectedValueOnce(payrollRefusal(403, 'payroll.capability_required'));
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    expect(await screen.findByTestId('payroll-denied')).toBeInTheDocument();
  });

  it('shows an error with its correlation id and a retry', async () => {
    api.get.mockRejectedValueOnce(payrollRefusal(500, 'INTERNAL_ERROR', undefined, 'req-corr-42'));
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    expect(await screen.findByTestId('payroll-correlation')).toHaveTextContent('req-corr-42');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('shows the offline state and makes no call while offline', () => {
    net.online = false;
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    expect(screen.getByTestId('payroll-offline')).toHaveTextContent('Payroll needs a connection');
    expect(api.get).not.toHaveBeenCalled();
  });

  it('makes no call when only the reconcile flag is on', () => {
    vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'false');
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    expect(api.get).not.toHaveBeenCalled();
  });
});
