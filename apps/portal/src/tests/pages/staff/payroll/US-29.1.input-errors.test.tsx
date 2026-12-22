/**
 * US-29.1 (FR-013, FR-014, FR-025, FR-026): payroll runs only on effective,
 * authoritative rules and explicit inputs. The portal lists every refused
 * input with field, source and approved fix, never auto-zeros, shows the
 * spec's rule-set-unavailable copy, discriminates by code (not status) and is
 * deny-by-default behind its flag.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { intentOf, payrollRefusal, renderPayroll } from './payrollTestUtils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('react-i18next', async () => (await import('./payrollTestUtils')).i18nMock());

import { CalculateStep } from '@/pages/staff/payroll/components/PayrollWorkspaceSteps';
import { describeIssue } from '@/pages/staff/payroll/components/PayrollInputErrors.helpers';
import { PayrollRunsPage } from '@/pages/staff/payroll/PayrollRunsPage';
import { payrollCopy } from '@/pages/staff/payroll/payrollCopy';
import type { PayrollRunDetail } from '@/pages/staff/payroll/payrollTypes';

const RUN: PayrollRunDetail = {
  runId: 'run-1',
  version: 1,
  status: 'FROZEN',
  cohortDigest: 'cohort-abc',
  calculationDigest: null,
  memberCount: 2,
};

const EXPIRED_COPY =
  'Payroll cannot run: the tax table for this country has expired. Ask your payroll owner to upload the current approved table, or use the manual payroll procedure.';

beforeEach(() => {
  vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'true');
  api.get.mockReset();
  api.post.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe('US-29.1 per-line input errors', () => {
  it('maps a backend issue path to field, source and the approved fix', () => {
    const row = describeIssue(
      { code: 'payroll.input_invalid', path: 'emp-7.adjustments.adj-3', reason: 'NEGATIVE_PROHIBITED' },
      payrollCopy,
    );
    expect(row).toEqual({
      field: 'adjustments.adj-3',
      source: 'Employee emp-7',
      problem: 'Negative value is not allowed here',
      fix: 'Correct the source record. Only a permitted signed correction may be negative.',
    });
    const rule = describeIssue({ code: 'payroll.input_invalid', path: 'rule.tax-2024.rate', reason: 'MISSING' }, payrollCopy);
    expect(rule.source).toBe('Rule tax-2024');
    expect(rule.field).toBe('rate');
  });

  it('lists every refused input and auto-fills nothing', async () => {
    api.post.mockRejectedValueOnce(
      payrollRefusal(422, 'payroll.input_invalid', {
        issues: [
          { code: 'payroll.input_invalid', path: 'emp-1.base', reason: 'MISSING' },
          { code: 'payroll.input_invalid', path: 'emp-2.base', reason: 'CURRENCY_MISMATCH' },
        ],
      }),
    );
    renderPayroll(<CalculateStep run={RUN} onCalculated={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Calculate exact lines' }));

    const table = await screen.findByRole('table', { name: 'Some payroll inputs need fixing' });
    expect(table).toHaveTextContent('Employee emp-1');
    expect(table).toHaveTextContent('Employee emp-2');
    expect(table).toHaveTextContent(
      'Amounts are never converted. Record the input in the run currency or ask for an approved conversion policy.',
    );
    expect(screen.getByText('Nothing was set to zero. Fix each input below, then calculate again.')).toBeInTheDocument();
    expect(table).not.toHaveTextContent(/\b0(\.0+)?\b/);
  });

  it('keeps one intent in header and body when the response is lost, so a retry cannot repeat', async () => {
    api.post.mockRejectedValueOnce(Object.assign(new Error('Network Error'), { code: 'ECONNABORTED' }));
    api.post.mockResolvedValueOnce({ data: { run: RUN, result: { lines: [] }, effects: {} } });
    const onCalculated = vi.fn();
    renderPayroll(<CalculateStep run={RUN} onCalculated={onCalculated} />);

    fireEvent.click(screen.getByRole('button', { name: 'Calculate exact lines' }));
    // INV-VERIFY-191: the lost answer is an unconfirmed save state, not the generic load error.
    await screen.findByTestId('payroll-unconfirmed');
    fireEvent.click(screen.getByRole('button', { name: 'Calculate exact lines' }));
    await waitFor(() => expect(onCalculated).toHaveBeenCalledTimes(1));

    expect(api.post.mock.calls[0][0]).toBe('/payroll/runs/run-1/calculations');
    const first = intentOf(api.post.mock.calls[0], 'intentId');
    const second = intentOf(api.post.mock.calls[1], 'intentId');
    expect(second).toBe(first);
  });

  it('uses a new intent after an input refusal, so the corrected attempt is not a replay', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(422, 'payroll.input_invalid', { issues: [] }));
    api.post.mockResolvedValueOnce({ data: { run: RUN, result: { lines: [] }, effects: {} } });
    const onCalculated = vi.fn();
    renderPayroll(<CalculateStep run={RUN} onCalculated={onCalculated} />);

    fireEvent.click(screen.getByRole('button', { name: 'Calculate exact lines' }));
    await screen.findByTestId('payroll-input-errors');
    fireEvent.click(screen.getByRole('button', { name: 'Calculate exact lines' }));
    await waitFor(() => expect(onCalculated).toHaveBeenCalledTimes(1));

    expect(intentOf(api.post.mock.calls[1], 'intentId')).not.toBe(intentOf(api.post.mock.calls[0], 'intentId'));
  });

  it('tells the user not to repeat a step whose outcome is indeterminate', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(409, 'IDEMPOTENCY_OUTCOME_INDETERMINATE'));
    renderPayroll(<CalculateStep run={RUN} onCalculated={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Calculate exact lines' }));
    expect(
      await screen.findByText('We could not confirm whether this step finished. Do not repeat it. Reload the run to see its current state.'),
    ).toBeInTheDocument();
  });

  it('shows the spec copy when the employer-country rule set has expired', async () => {
    api.post.mockRejectedValueOnce(
      payrollRefusal(422, 'payroll.rule_set_unavailable', {
        gaps: [{ reason: 'EXPIRED', ruleSetId: 'rs-1', kind: 'TAX' }],
        manualRecovery: 'MANUAL_PAYROLL_FALLBACK',
      }),
    );
    renderPayroll(<CalculateStep run={RUN} onCalculated={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Calculate exact lines' }));
    expect(await screen.findByText(EXPIRED_COPY)).toBeInTheDocument();
    expect(screen.getByTestId('payroll-rule-set-unavailable')).toHaveTextContent('EXPIRED · TAX · rs-1');
  });

  it('discriminates by code, not by HTTP status', async () => {
    // Same 422 status, different code: a generic error with its correlation id, not an input list.
    api.post.mockRejectedValueOnce(payrollRefusal(422, 'payroll.something_else', undefined, 'corr-42'));
    renderPayroll(<CalculateStep run={RUN} onCalculated={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Calculate exact lines' }));
    expect(await screen.findByTestId('payroll-error')).toBeInTheDocument();
    expect(screen.queryByTestId('payroll-input-errors')).not.toBeInTheDocument();
    expect(screen.getByTestId('payroll-correlation')).toHaveTextContent('corr-42');
  });

  it('renders the disabled state for a disabled-operation code', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(404, 'RELEASE.OPERATION.DISABLED'));
    renderPayroll(<CalculateStep run={RUN} onCalculated={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Calculate exact lines' }));
    expect(await screen.findByTestId('payroll-disabled')).toHaveTextContent('Payroll is not available for this school.');
  });
});

describe('US-29.1 payroll stays disabled unless explicitly enabled', () => {
  it('makes no API call and shows the disabled state when the flag is off', () => {
    vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'false');
    renderPayroll(<PayrollRunsPage />);
    expect(screen.getByTestId('payroll-disabled')).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('requests a bounded page and shows the empty state copy', async () => {
    api.get.mockResolvedValueOnce({ data: { items: [], nextCursor: null } });
    renderPayroll(<PayrollRunsPage />);
    expect(await screen.findByText('No payroll runs yet')).toBeInTheDocument();
    const [path, config] = api.get.mock.calls[0];
    expect(path).toBe('/payroll/runs');
    expect(config.params.limit).toBeLessThanOrEqual(100);
  });
});
