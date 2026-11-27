/**
 * US-29.6 (FR-007, FR-008): corrections append linked versions and conserve
 * remaining headroom. The delta is an exact signed decimal string, the
 * request carries one intent (header + intentId body key), the panel shows
 * every linked version and the server's exact headroom, and refusals are
 * discriminated by code.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { intentOf, payrollRefusal, renderPayroll } from './payrollTestUtils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('react-i18next', async () => (await import('./payrollTestUtils')).i18nMock());

import { PayrollCorrectionsPanel } from '@/pages/staff/payroll/components/PayrollCorrectionsPanel';
import type { PayrollRunVersion } from '@/pages/staff/payroll/payrollTypes';

const ORIGINAL: PayrollRunVersion = {
  runId: 'run-1', version: 1, parentRunId: null, approvedNet: '1000.00', currency: 'KES', correctionId: null, status: 'APPROVED',
};
const PENDING: PayrollRunVersion = {
  runId: 'run-1', version: 2, parentRunId: 'run-1', approvedNet: '879.50', currency: 'KES', correctionId: 'corr-1', status: 'PENDING',
};
const HEADROOM = { currency: 'KES', approvedNet: '1000.00', committed: '400.00', remaining: '600.00', returnedReleased: '100.00' };

const deltaInput = () => screen.getByRole('textbox', { name: 'Change to net pay' });
const submit = () => screen.getByRole('button', { name: 'Append correction' });

beforeEach(() => {
  vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'true');
  api.post.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe('US-29.6 corrections panel', () => {
  it('states that settled history is never edited', () => {
    renderPayroll(<PayrollCorrectionsPanel runId="run-1" initialVersions={[ORIGINAL]} />);
    expect(screen.getByText('Settled history is never edited. Each correction appends a new linked version.')).toBeInTheDocument();
    expect(screen.getByTestId('payroll-versions')).toHaveTextContent('Version 1 (original), approved net KES 1,000.00');
  });

  it('refuses a delta that is not an exact decimal', () => {
    renderPayroll(<PayrollCorrectionsPanel runId="run-1" />);
    fireEvent.change(deltaInput(), { target: { value: '12.34567' } });
    expect(submit()).toBeDisabled();
    expect(screen.getByText('Enter an exact decimal amount with at most 4 decimal places.')).toBeInTheDocument();
    fireEvent.change(deltaInput(), { target: { value: '1e3' } });
    expect(submit()).toBeDisabled();
  });

  it('appends a linked version and shows exact remaining headroom', async () => {
    api.post.mockResolvedValueOnce({ data: { version: PENDING, replay: false, headroom: HEADROOM } });
    renderPayroll(<PayrollCorrectionsPanel runId="run-1" initialVersions={[ORIGINAL]} />);
    fireEvent.change(deltaInput(), { target: { value: '-120.50' } });
    fireEvent.click(submit());

    await screen.findByTestId('payroll-headroom');
    const [path, body] = api.post.mock.calls[0];
    expect(path).toBe('/payroll/runs/run-1/corrections');
    expect(body).toMatchObject({ kind: 'LATE_RETURN', deltaNet: '-120.50' });
    expect(typeof body.deltaNet).toBe('string');
    expect(body).not.toHaveProperty('intent_id');
    intentOf(api.post.mock.calls[0], 'intentId');

    const headroom = screen.getByTestId('payroll-headroom');
    expect(headroom).toHaveTextContent('KES 600.00');
    expect(headroom).toHaveTextContent('KES 400.00');
    expect(headroom).toHaveAttribute('aria-label', 'Remaining: KES 600.00');
    const versions = screen.getByTestId('payroll-versions');
    expect(versions).toHaveTextContent('Version 1 (original)');
    expect(versions).toHaveTextContent('Version 2 (PENDING), approved net KES 879.50');
  });

  it('uses a new intent when the correction body changes', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(422, 'payroll.correction_below_committed'));
    api.post.mockRejectedValueOnce(payrollRefusal(422, 'payroll.correction_below_committed'));
    renderPayroll(<PayrollCorrectionsPanel runId="run-1" />);
    fireEvent.change(deltaInput(), { target: { value: '-900' } });
    fireEvent.click(submit());
    expect(
      await screen.findByText('This correction would go below what is already committed to employees. It was not applied.'),
    ).toBeInTheDocument();
    fireEvent.change(deltaInput(), { target: { value: '-901' } });
    fireEvent.click(submit());
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(intentOf(api.post.mock.calls[1], 'intentId')).not.toBe(intentOf(api.post.mock.calls[0], 'intentId'));
  });

  it('approves a pending correction through its own route and intent', async () => {
    api.post.mockResolvedValueOnce({
      data: { version: { ...PENDING, status: 'APPROVED', approverId: 'u-2' }, replay: false, headroom: HEADROOM },
    });
    renderPayroll(<PayrollCorrectionsPanel runId="run-1" initialVersions={[ORIGINAL, PENDING]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Approve correction' }));
    await waitFor(() => expect(screen.getByTestId('payroll-versions')).toHaveTextContent('Version 2 (APPROVED)'));
    expect(api.post.mock.calls[0][0]).toBe('/payroll/runs/run-1/corrections/corr-1/approval');
    intentOf(api.post.mock.calls[0], 'intentId');
  });

  it('explains a refused self-approval of a correction by its code', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(403, 'payroll.self_approval_denied'));
    renderPayroll(<PayrollCorrectionsPanel runId="run-1" initialVersions={[ORIGINAL, PENDING]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Approve correction' }));
    expect(await screen.findByText('You prepared this correction, so you cannot approve it.')).toBeInTheDocument();
  });

  it('reports a parent correction still pending', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(409, 'payroll.correction_parent_pending'));
    renderPayroll(<PayrollCorrectionsPanel runId="run-1" initialVersions={[ORIGINAL, PENDING]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Approve correction' }));
    expect(await screen.findByText('An earlier correction is still waiting for approval.')).toBeInTheDocument();
  });
});
