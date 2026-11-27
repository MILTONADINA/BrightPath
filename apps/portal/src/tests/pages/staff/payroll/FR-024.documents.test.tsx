/**
 * FR-024 (with FR-003, FR-009, FR-023): a payslip never claims bank
 * initiation or settlement, and generating an export never marks wages paid.
 * The documents panel always shows the spec sentence; export generation and
 * payslip issue each carry one intent; download is a separate re-authorised
 * read; documents need an approved run; the employee view is read-only.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { intentOf, payrollRefusal, renderPayroll } from './payrollTestUtils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('react-i18next', async () => (await import('./payrollTestUtils')).i18nMock());

import { EXPORT_IS_NOT_PAYMENT, PayrollDocumentsPanel } from '@/pages/staff/payroll/components/PayrollDocumentsPanel';
import { PayrollPayslipView } from '@/pages/staff/payroll/components/PayrollPayslipView';
import { MyPayslipsPage } from '@/pages/staff/payroll/MyPayslipsPage';
import type { PayrollPayslip } from '@/pages/staff/payroll/payrollTypes';

const SPEC_SENTENCE = 'Export is not payment. Wages are marked paid only after the bank confirms each employee.';

const PAYSLIP: PayrollPayslip = {
  kind: 'PAYSLIP',
  employeeId: 'emp-1',
  runId: 'run-1',
  runVersion: 2,
  currency: 'KES',
  calculationDigest: 'calc-hash',
  contentDigest: 'slip-hash',
  lines: [
    { kind: 'EARNING', amount: '1000.00', ruleId: null, sourceRef: 'comp-v3' },
    { kind: 'TAX', amount: '-150.00', ruleId: 'tax-1', sourceRef: 'rule-set-7' },
    { kind: 'NET', amount: '850.00', ruleId: null, sourceRef: 'calc' },
  ],
};

const SETTLEMENT_CLAIM = /\b(paid|settled|sent to the bank|transferred)\b/i;

beforeEach(() => {
  vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'true');
  api.get.mockReset();
  api.post.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe('FR-024 documents are never proof of payment', () => {
  it('shows the exact export-is-not-payment sentence', () => {
    renderPayroll(<PayrollDocumentsPanel runId="run-1" approved />);
    expect(EXPORT_IS_NOT_PAYMENT).toBe(SPEC_SENTENCE);
    expect(screen.getByTestId('payroll-export-not-payment')).toHaveTextContent(SPEC_SENTENCE);
  });

  it('generates a bank export with one intent and claims nothing about payment', async () => {
    api.post.mockResolvedValueOnce({
      data: { exportId: 'exp-1', runId: 'run-1', runVersion: 2, purpose: 'payroll', currency: 'KES', employeeCount: 3, contentDigest: 'exp-hash' },
    });
    renderPayroll(<PayrollDocumentsPanel runId="run-1" approved />);
    fireEvent.click(screen.getByRole('button', { name: 'Generate bank export' }));
    const result = await screen.findByTestId('payroll-bank-export');

    expect(api.post.mock.calls[0][0]).toBe('/payroll/runs/run-1/bank-exports');
    intentOf(api.post.mock.calls[0], 'intentId');
    expect(api.post.mock.calls[0][1]).not.toHaveProperty('intent_id');
    expect(result).toHaveTextContent('Bank export exp-1 for 3 employees in KES.');
    expect(result).toHaveTextContent('Downloading is a separate, re-checked step. It does not pay anyone.');
    expect(result.textContent).not.toMatch(SETTLEMENT_CLAIM);
    expect(screen.getByTestId('payroll-export-not-payment')).toHaveTextContent(SPEC_SENTENCE);
  });

  it('issues payslips with one intent and previews one through the scoped route', async () => {
    api.post.mockResolvedValueOnce({ data: { payslips: [{ payslipId: 'ps-1', employeeId: 'emp-1', contentDigest: 'slip-hash' }] } });
    api.get.mockResolvedValueOnce({ data: PAYSLIP });
    renderPayroll(<PayrollDocumentsPanel runId="run-1" approved />);
    fireEvent.click(screen.getByRole('button', { name: 'Issue payslips' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Preview payslip' }));
    await screen.findByTestId('payroll-payslip');

    expect(api.post.mock.calls[0][0]).toBe('/payroll/runs/run-1/payslips');
    intentOf(api.post.mock.calls[0], 'intentId');
    expect(api.get.mock.calls[0][0]).toBe('/payroll/runs/run-1/employees/emp-1/payslip');
  });

  it('downloads the bank file through the separate purpose-bound read and keeps no bytes on screen', async () => {
    const createUrl = vi.fn(() => 'blob:payroll');
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const meta = { exportId: 'exp-1', runId: 'run-1', runVersion: 2, purpose: 'payroll.bank_file', currency: 'KES', employeeCount: 3, contentDigest: 'exp-hash' };
    api.post.mockResolvedValueOnce({ data: meta });
    api.get.mockResolvedValueOnce({ data: { ...meta, bytes: 'ACCOUNT,AMOUNT\n****1234,850.00' } });
    renderPayroll(<PayrollDocumentsPanel runId="run-1" approved />);
    fireEvent.click(screen.getByRole('button', { name: 'Generate bank export' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Download bank file' }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));

    const [path, config] = api.get.mock.calls[0];
    expect(path).toBe('/payroll/runs/run-1/bank-exports/exp-1');
    expect(config.params).toEqual({ purpose: 'payroll.bank_file' });
    expect(createUrl).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/\*\*\*\*1234/)).not.toBeInTheDocument();
    click.mockRestore();
  });

  it('keeps document actions disabled until the run is approved', () => {
    renderPayroll(<PayrollDocumentsPanel runId="run-1" approved={false} />);
    expect(screen.getByRole('button', { name: 'Issue payslips' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Generate bank export' })).toBeDisabled();
    expect(screen.getByText('Documents are available only for an approved run.')).toBeInTheDocument();
  });

  it('renders a stale approval refusal by code', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(409, 'payroll.approval_stale'));
    renderPayroll(<PayrollDocumentsPanel runId="run-1" approved />);
    fireEvent.click(screen.getByRole('button', { name: 'Generate bank export' }));
    expect(
      await screen.findByText('The run changed after review. Review the new version before approving or exporting.'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('payroll-bank-export')).not.toBeInTheDocument();
  });
});

describe('FR-024 payslip content', () => {
  it('shows approved figures with currency, version and hash but no settlement claim', () => {
    renderPayroll(<PayrollPayslipView payslip={PAYSLIP} />);
    const slip = screen.getByTestId('payroll-payslip');
    expect(within(slip).getByText('KES 1,000.00')).toBeInTheDocument();
    expect(slip).toHaveTextContent('KES 150.00 (negative)');
    expect(slip).toHaveTextContent('slip-hash');
    expect(screen.getByTestId('payroll-payslip-notice')).toHaveTextContent(
      'This payslip shows your approved pay figures. It does not show whether the bank has sent your wages.',
    );
    expect(slip.textContent).not.toMatch(SETTLEMENT_CLAIM);
  });

  it('opens the employee payslip read-only from the relationship-scoped route', async () => {
    const { MemoryRouter, Route, Routes } = await import('react-router-dom');
    const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
    const { render } = await import('@testing-library/react');
    api.get.mockResolvedValueOnce({ data: PAYSLIP });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/staff/payroll/my-payslips/ps-1']}>
          <Routes>
            <Route path="/staff/payroll/my-payslips/:payslipId" element={<MyPayslipsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByTestId('payroll-payslip');
    expect(api.get.mock.calls[0][0]).toBe('/payroll/payslips/ps-1');
    expect(screen.getByText('Your payslips are read-only.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('lists only the caller own payslips through the bounded my-payslips read', async () => {
    const { MemoryRouter, Route, Routes } = await import('react-router-dom');
    const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
    const { render } = await import('@testing-library/react');
    api.get.mockResolvedValueOnce({
      data: {
        items: [{ payslipId: 'ps-1', runId: 'run-1', runVersion: 2, employeeId: 'emp-1', currency: 'KES', calculationDigest: 'c', contentDigest: 's', issuedAt: '2026-11-30' }],
        nextCursor: null,
      },
    });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/staff/payroll/my-payslips']}>
          <Routes>
            <Route path="/staff/payroll/my-payslips" element={<MyPayslipsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const link = await screen.findByRole('link', { name: /Open payslip/ });
    expect(link).toHaveAttribute('href', '/staff/payroll/my-payslips/ps-1');
    const [path, config] = api.get.mock.calls[0];
    expect(path).toBe('/payroll/payslips');
    expect(config.params.limit).toBeLessThanOrEqual(100);
  });

  it('shows a non-disclosing not-found state for another employee payslip', async () => {
    api.get.mockRejectedValueOnce(payrollRefusal(404, 'NOT_FOUND'));
    const { MemoryRouter, Route, Routes } = await import('react-router-dom');
    const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
    const { render } = await import('@testing-library/react');
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/staff/payroll/my-payslips/ps-other']}>
          <Routes>
            <Route path="/staff/payroll/my-payslips/:payslipId" element={<MyPayslipsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByTestId('payroll-not-found')).toHaveTextContent(
      'This payroll item was not found or is not visible to you.',
    );
  });
});
