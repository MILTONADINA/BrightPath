/**
 * FR-017 (BP-PAYROLL-PAYMENT-RECONCILE-001, AC-001): each ambiguous or partial
 * payment is reconciled only by citing authenticated provider evidence; a
 * timeout or late status never authorises blind repayment. The panel offers
 * no "mark paid" or resend control, keeps the intent on a lost response (the
 * retry is the identical request) and totals unresolved amounts per currency.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { payrollRefusal, renderPayroll } from './payrollTestUtils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('react-i18next', async () => (await import('./payrollTestUtils')).i18nMock());

import { PayrollReconcilePanel } from '@/pages/staff/payroll/components/PayrollReconcilePanel';

const RECOVERY = {
  runId: 'run-1',
  instructions: [
    { instructionId: 'ins-1', employeeId: 'e-1', amount: '100.00', currency: 'KES', state: 'INDETERMINATE' },
    { instructionId: 'ins-2', employeeId: 'e-2', amount: '5000', currency: 'UGX', state: 'ACCEPTED' },
    { instructionId: 'ins-3', employeeId: 'e-3', amount: '50.50', currency: 'KES', state: 'UNRESOLVED' },
    { instructionId: 'ins-4', employeeId: 'e-4', amount: '999.00', currency: 'KES', state: 'SETTLED' },
  ],
};

type PostCall = [string, Record<string, unknown>, { headers: Record<string, string> }];

function lostResponse() {
  return Object.assign(new Error('Network Error'), {
    isAxiosError: true,
    code: 'ERR_NETWORK',
    config: { headers: { 'X-Request-Id': 'req-lost' } },
  });
}

function rowFor(instructionId: string): HTMLElement {
  return screen
    .getAllByTestId('payroll-reconcile-row')
    .find((row) => row.getAttribute('data-instruction') === instructionId) as HTMLElement;
}

function cite(instructionId: string, evidenceId: string, outcome?: 'Settled' | 'Returned') {
  const row = rowFor(instructionId);
  fireEvent.change(within(row).getByTestId('payroll-reconcile-evidence'), { target: { value: evidenceId } });
  if (outcome) fireEvent.click(within(row).getByRole('radio', { name: outcome }));
  fireEvent.click(within(row).getByRole('button', { name: /Record from evidence|Retry the same request/ }));
}

beforeEach(() => {
  vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'true');
  vi.stubEnv('VITE_FF_PAYROLL_RECONCILE', 'true');
  api.get.mockReset();
  api.post.mockReset();
  api.get.mockResolvedValue({ data: RECOVERY });
});
afterEach(() => vi.unstubAllEnvs());

describe('FR-017 reconcile panel', () => {
  it('makes zero calls and renders nothing while the reconcile flag is off', () => {
    vi.stubEnv('VITE_FF_PAYROLL_RECONCILE', 'false');
    const { container } = renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    expect(container).toBeEmptyDOMElement();
    expect(api.get).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('lists only indeterminate, partial and unresolved payments', async () => {
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    await screen.findByTestId('payroll-reconcile-panel');
    const ids = screen.getAllByTestId('payroll-reconcile-row').map((r) => r.getAttribute('data-instruction'));
    expect(ids).toEqual(['ins-1', 'ins-2', 'ins-3']);
    expect(within(rowFor('ins-3')).getByTestId('payroll-reconcile-unresolved')).toBeInTheDocument();
    expect(within(rowFor('ins-3')).queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows each unresolved amount in its own currency and never sums across currencies', async () => {
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    await screen.findByTestId('payroll-reconcile-panel');
    expect(within(rowFor('ins-1')).getByTestId('payroll-reconcile-amount')).toHaveTextContent('KES 100.00');
    expect(within(rowFor('ins-2')).getByTestId('payroll-reconcile-amount')).toHaveTextContent('UGX 5,000');
    expect(screen.getByTestId('payroll-reconcile-total-KES')).toHaveTextContent('KES 150.50');
    expect(screen.getByTestId('payroll-reconcile-total-UGX')).toHaveTextContent('UGX 5,000');
    expect(screen.queryByText(/5,150|5,100/)).not.toBeInTheDocument();
  });

  it('offers no mark-paid, pay-again or resend control', async () => {
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    await screen.findByTestId('payroll-reconcile-panel');
    expect(screen.queryByRole('button', { name: /mark.*paid|pay again|resend|repay/i })).not.toBeInTheDocument();
  });

  it('sends a reconciliation that cites the provider evidence id with one intent', async () => {
    api.post.mockResolvedValueOnce({ data: { instructionId: 'ins-1', replay: false, state: 'RETURNED' } });
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    await screen.findByTestId('payroll-reconcile-panel');
    cite('ins-1', 'ev-return-7', 'Returned');

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.post.mock.calls[0] as PostCall;
    expect(path).toBe('/payroll/payment-reconciliations');
    expect(body).toEqual({
      reconciliationId: expect.any(String),
      runId: 'run-1',
      instructionId: 'ins-1',
      providerEvidenceId: 'ev-return-7',
      outcome: 'RETURNED',
    });
    expect(body).not.toHaveProperty('intentId');
    expect(config.headers['Idempotency-Key']).toBe(body.reconciliationId);
    expect(await screen.findByTestId('payroll-reconcile-notice')).toHaveTextContent('Recorded. Current state: Returned.');
  });

  it('records nothing without an evidence id', async () => {
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    await screen.findByTestId('payroll-reconcile-panel');
    cite('ins-1', '   ');
    expect(api.post).not.toHaveBeenCalled();
    expect(within(rowFor('ins-1')).getByText('Enter the evidence id: up to 128 characters, without "|".')).toBeInTheDocument();
    cite('ins-1', 'ev|1');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('reuses the same intent and body after a lost response and locks the fields', async () => {
    api.post.mockRejectedValueOnce(lostResponse());
    api.post.mockResolvedValueOnce({ data: { instructionId: 'ins-1', replay: true, state: 'SETTLED' } });
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    await screen.findByTestId('payroll-reconcile-panel');
    cite('ins-1', 'ev-settle-1', 'Settled');

    await screen.findByTestId('payroll-reconcile-pending');
    const row = rowFor('ins-1');
    expect(within(row).getByTestId('payroll-reconcile-evidence')).toBeDisabled();
    fireEvent.click(within(row).getByRole('button', { name: 'Retry the same request' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const first = api.post.mock.calls[0] as PostCall;
    const second = api.post.mock.calls[1] as PostCall;
    expect(second[1]).toEqual(first[1]);
    expect(second[2].headers['Idempotency-Key']).toBe(first[2].headers['Idempotency-Key']);
    expect(await screen.findByTestId('payroll-reconcile-notice')).toHaveTextContent('This was already recorded.');
  });

  it('keeps the intent on an unknown server error too', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(500, 'INTERNAL_ERROR'));
    api.post.mockResolvedValueOnce({ data: { instructionId: 'ins-1', replay: true, state: 'SETTLED' } });
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    await screen.findByTestId('payroll-reconcile-panel');
    cite('ins-1', 'ev-settle-1');
    expect(await screen.findByTestId('payroll-correlation')).toHaveTextContent('req-test-1');
    fireEvent.click(within(rowFor('ins-1')).getByRole('button', { name: 'Retry the same request' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect((api.post.mock.calls[1] as PostCall)[1].reconciliationId).toBe(
      (api.post.mock.calls[0] as PostCall)[1].reconciliationId,
    );
  });

  it('renews the intent after a coded evidence refusal and records nothing', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(422, 'payroll.provider_evidence_required'));
    api.post.mockResolvedValueOnce({ data: { instructionId: 'ins-1', replay: false, state: 'SETTLED' } });
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    await screen.findByTestId('payroll-reconcile-panel');
    cite('ins-1', 'ev-wrong');
    expect(
      await screen.findByText(/No authenticated provider evidence matches this payment and outcome/),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('payroll-reconcile-pending')).not.toBeInTheDocument();
    cite('ins-1', 'ev-right');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const first = api.post.mock.calls[0] as PostCall;
    const second = api.post.mock.calls[1] as PostCall;
    expect(second[1].reconciliationId).not.toBe(first[1].reconciliationId);
    expect(second[1].providerEvidenceId).toBe('ev-right');
  });

  it('shows the non-disclosing refusals without figures', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(403, 'payroll.capability_missing'));
    renderPayroll(<PayrollReconcilePanel runId="run-1" />);
    await screen.findByTestId('payroll-reconcile-panel');
    cite('ins-1', 'ev-1');
    expect(await screen.findByTestId('payroll-denied')).toBeInTheDocument();
  });
});
