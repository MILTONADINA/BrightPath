/**
 * FR-028 (BP-PAYROLL-PRIVACY-001, AC-001): payroll aggregates never expose
 * individual compensation. The portal asks only for purpose "payroll"; a
 * suppressed small cohort shows "Suppressed" and no figure; a malformed cell
 * is suppressed, never shown as a number; totals stay per currency; another
 * purpose or tenant is denied without disclosure; status is text, not colour.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { payrollRefusal, renderPayroll } from './payrollTestUtils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('react-i18next', async () => (await import('./payrollTestUtils')).i18nMock());

import { PayrollAggregatePanel } from '@/pages/staff/payroll/components/PayrollAggregatePanel';
import { aggregateRows } from '@/pages/staff/payroll/components/PayrollAggregatePanel.helpers';
import { getPayrollAggregates } from '@/pages/staff/payroll/payrollReconcileApi';

beforeEach(() => {
  vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'true');
  api.get.mockReset();
  api.post.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe('FR-028 aggregate privacy panel', () => {
  it('requests the payroll purpose only', async () => {
    api.get.mockResolvedValueOnce({ data: { status: 'OK', totals: { KES: '100.00' }, employeeCount: 6 } });
    renderPayroll(<PayrollAggregatePanel runId="run-1" />);
    await screen.findByTestId('payroll-agg-table');
    expect(api.get).toHaveBeenCalledTimes(1);
    const [path, config] = api.get.mock.calls[0];
    expect(path).toBe('/payroll/runs/run-1/aggregates');
    expect(config.params).toEqual({ purpose: 'payroll' });
  });

  it('shows a suppressed small cohort with no figures at all', async () => {
    api.get.mockResolvedValueOnce({ data: { status: 'SUPPRESSED', reason: 'SMALL_COHORT' } });
    renderPayroll(<PayrollAggregatePanel runId="run-1" />);
    const box = await screen.findByTestId('payroll-agg-cohort-suppressed');
    expect(box).toHaveTextContent('Suppressed');
    expect(box).toHaveTextContent('Payroll totals suppressed: the group is too small to show.');
    expect(box.textContent).not.toMatch(/\d/);
    expect(screen.queryByTestId('payroll-agg-table')).not.toBeInTheDocument();
  });

  it('treats an unexpected or partial response as suppressed', async () => {
    api.get.mockResolvedValueOnce({ data: { status: 'OK', totals: { KES: '1.00' } } });
    await expect(getPayrollAggregates('run-1')).resolves.toEqual({ status: 'SUPPRESSED', reason: 'SMALL_COHORT' });
  });

  it('renders a malformed cell as suppressed, never as a number', async () => {
    expect(aggregateRows({ UGX: 'abc', KES: '12.5' })).toEqual([
      { currency: 'KES', amount: '12.5' },
      { currency: 'UGX', amount: null },
    ]);
    api.get.mockResolvedValueOnce({ data: { status: 'OK', totals: { UGX: 'n/a', KES: '12.50' }, employeeCount: 9 } });
    renderPayroll(<PayrollAggregatePanel runId="run-1" />);
    const ugx = await screen.findByTestId('payroll-agg-row-UGX');
    expect(within(ugx).getByTestId('payroll-agg-suppressed')).toHaveTextContent('Suppressed');
    expect(ugx).not.toHaveTextContent('n/a');
  });

  it('totals per currency and never sums across currencies', async () => {
    api.get.mockResolvedValueOnce({
      data: { status: 'OK', totals: { UGX: '5000', KES: '1234.5' }, employeeCount: 12 },
    });
    renderPayroll(<PayrollAggregatePanel runId="run-1" />);
    expect(await screen.findByTestId('payroll-agg-row-KES')).toHaveTextContent('KES 1,234.50');
    expect(screen.getByTestId('payroll-agg-row-UGX')).toHaveTextContent('UGX 5,000');
    expect(screen.queryByText(/6,234/)).not.toBeInTheDocument();
    expect(screen.getByText('Totals are shown per currency and never added across currencies.')).toBeInTheDocument();
  });

  it('gives a screen-reader summary of the totals', async () => {
    api.get.mockResolvedValueOnce({ data: { status: 'OK', totals: { KES: '10.00', UGX: '7' }, employeeCount: 8 } });
    renderPayroll(<PayrollAggregatePanel runId="run-1" />);
    expect(await screen.findByTestId('payroll-agg-sr-summary')).toHaveTextContent(
      'Net payroll totals for 8 employees, per currency: KES 10.00; UGX 7.',
    );
  });

  it('denies another purpose without disclosing figures', async () => {
    api.get.mockRejectedValueOnce(payrollRefusal(403, 'payroll.aggregate_denied'));
    renderPayroll(<PayrollAggregatePanel runId="run-1" />);
    expect(await screen.findByTestId('payroll-denied')).toBeInTheDocument();
    expect(screen.queryByText(/KES|UGX/)).not.toBeInTheDocument();
  });

  it('hides a run from another tenant or school behind not-found', async () => {
    api.get.mockRejectedValueOnce(payrollRefusal(404, 'NOT_FOUND'));
    renderPayroll(<PayrollAggregatePanel runId="run-x" />);
    expect(await screen.findByTestId('payroll-not-found')).toBeInTheDocument();
  });

  it('refuses when the disclosure threshold is not configured', async () => {
    api.get.mockRejectedValueOnce(payrollRefusal(422, 'payroll.disclosure_rule_missing'));
    renderPayroll(<PayrollAggregatePanel runId="run-1" />);
    expect(
      await screen.findByText('Payroll totals cannot be shown: the approved disclosure threshold is not configured.'),
    ).toBeInTheDocument();
  });

  it('makes zero calls while the payroll flag is off', () => {
    vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'false');
    renderPayroll(<PayrollAggregatePanel runId="run-1" />);
    expect(api.get).not.toHaveBeenCalled();
  });
});
