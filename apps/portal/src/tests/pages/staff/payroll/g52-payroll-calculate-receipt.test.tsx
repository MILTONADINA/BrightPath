/**
 * G5.2 / INV-VERIFY-191 (payroll, feature 29): every payroll step shows a
 * failed save through `PayrollErrorState save`. Driven through "Calculate
 * exact lines": no answer, an abort, a 408 or any 5xx without a known code
 * reads "We could not confirm whether this step was saved" (never "Payroll
 * could not be loaded" or the offline "Nothing is saved") and the retry
 * reuses the intent; a coded refusal keeps its copy and the next attempt is a
 * new intent. Real step, hooks and API client; only the HTTP client is mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { intentOf, payrollRefusal, renderPayroll } from './payrollTestUtils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('react-i18next', async () => (await import('./payrollTestUtils')).i18nMock());

import { CalculateStep } from '@/pages/staff/payroll/components/PayrollWorkspaceSteps';
import type { PayrollRunDetail } from '@/pages/staff/payroll/payrollTypes';

const RUN: PayrollRunDetail = { runId: 'run-1', version: 1, status: 'FROZEN', cohortDigest: 'cohort-abc',
  calculationDigest: null, memberCount: 2 };
const DONE = { data: { run: RUN, result: { lines: [] }, effects: {} } };
const UNKNOWN = /We could not confirm whether this step was saved/;
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data, headers: {} } });

function calculate() {
  const onCalculated = vi.fn();
  renderPayroll(<CalculateStep run={RUN} onCalculated={onCalculated} />);
  fireEvent.click(screen.getByRole('button', { name: 'Calculate exact lines' }));
  return onCalculated;
}

describe('G5.2 payroll calculate: saved only with the server receipt', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'true');
    api.get.mockReset();
    api.post.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after a step is "not confirmed" and the retry reuses the intent', async (_l, failure) => {
    api.post.mockRejectedValueOnce(failure).mockResolvedValueOnce(DONE);
    const onCalculated = calculate();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(/could not be loaded|Nothing is saved or queued/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Calculate exact lines' }));
    await waitFor(() => expect(onCalculated).toHaveBeenCalledTimes(1));
    expect(intentOf(api.post.mock.calls[1])).toBe(intentOf(api.post.mock.calls[0]));
  });

  it('a coded 409 refusal keeps its copy, and the next attempt is a new intent', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(409, 'payroll.run_state_invalid')).mockResolvedValueOnce(DONE);
    const onCalculated = calculate();
    expect(await screen.findByTestId('payroll-error')).toBeInTheDocument();
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Calculate exact lines' }));
    await waitFor(() => expect(onCalculated).toHaveBeenCalledTimes(1));
    expect(intentOf(api.post.mock.calls[1])).not.toBe(intentOf(api.post.mock.calls[0]));
  });
});
