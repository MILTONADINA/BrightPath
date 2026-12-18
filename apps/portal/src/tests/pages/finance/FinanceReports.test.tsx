import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const fin = vi.hoisted(() => ({
  navigate: vi.fn(),
  setShowExportDialog: vi.fn(),
  setShowStatementDialog: vi.fn(),
  exportProps: null as null | { open: boolean; invoiceCount?: number },
  invoices: [{ id: 'inv-1' }, { id: 'inv-2' }],
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => fin.navigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useFinanceExport', () => ({
  useFinanceExport: () => ({ showExportDialog: false, setShowExportDialog: fin.setShowExportDialog, invoices: fin.invoices }),
  useStatementGeneration: () => ({ showStatementDialog: false, setShowStatementDialog: fin.setShowStatementDialog })
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/finance/ReportExportDialog', () => ({
  ReportExportDialog: (props: { open: boolean; invoiceCount?: number }) => {
    fin.exportProps = props;
    return <div data-testid="reportexportdialog" />;
  }
}));

vi.mock('@/components/finance/StatementDialog', () => ({
  StatementDialog: ({ children, ...props }: any) => <div data-testid="statementdialog" {...props}>{children}</div>
}));

vi.mock('@/components/finance/ReportCards', () => ({
  ReportCards: (props: { onGenerateStatements: () => void; onViewAnalysis: () => void }) => (
    <div data-testid="reportcards">
      <button onClick={props.onGenerateStatements}>Generate statements</button>
      <button onClick={props.onViewAnalysis}>View analysis</button>
    </div>
  )
}));

import FinanceReports from '@/pages/finance/FinanceReports';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FinanceReports', () => {
  it('shows the Finance Reports heading and hands the loaded invoice count to a closed export dialog', () => {
    const { getByRole } = wrap(<FinanceReports />);
    expect(getByRole('heading', { name: 'Finance Reports' })).toBeTruthy();
    expect(fin.exportProps).toEqual(expect.objectContaining({ open: false, invoiceCount: 2 }));
  });

  it('Export Report opens the export dialog via setShowExportDialog(true)', () => {
    fin.setShowExportDialog.mockClear();
    const { getByText } = wrap(<FinanceReports />);
    fireEvent.click(getByText('Export Report'));
    expect(fin.setShowExportDialog).toHaveBeenCalledWith(true);
  });

  it('report cards open the statement dialog and navigate to /finance/analytics', () => {
    fin.setShowStatementDialog.mockClear();
    fin.navigate.mockClear();
    const { getByText } = wrap(<FinanceReports />);
    fireEvent.click(getByText('Generate statements'));
    expect(fin.setShowStatementDialog).toHaveBeenCalledWith(true);
    expect(fin.navigate).not.toHaveBeenCalled();
    fireEvent.click(getByText('View analysis'));
    expect(fin.navigate).toHaveBeenCalledWith('/finance/analytics');
  });
});
