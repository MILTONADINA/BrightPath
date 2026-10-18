import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, onChange, value, type, ...props }: any) => (
    <input id={id} type={type} value={value} onChange={onChange} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => (
    <div data-testid="select">
      <select value={value} onChange={e => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: () => null,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <span data-testid="loading-spinner" />,
}));

vi.mock('@mui/icons-material/Download', () => ({ default: () => <svg /> }));

import { ReportExportDialog } from '@/components/finance/ReportExportDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseProps = {
  open: true,
  onOpenChange: vi.fn(),
  exportFormat: 'excel' as const,
  onExportFormatChange: vi.fn(),
  dateRange: { start: '', end: '' },
  onDateRangeChange: vi.fn(),
  isLoadingInvoices: false,
  isLoadingPayments: false,
  invoiceCount: 5,
  invoicesError: null,
  onRetryInvoices: vi.fn(),
  paymentsError: null,
  onRetryPayments: vi.fn(),
  isExporting: false,
  onExport: vi.fn(),
};

describe('ReportExportDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(<ReportExportDialog {...baseProps} open={false} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<ReportExportDialog {...baseProps} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Export Finance Report title', () => {
    wrap(<ReportExportDialog {...baseProps} />);
    expect(screen.getByText('Export Finance Report')).toBeTruthy();
  });

  it('shows invoice count when available', () => {
    wrap(<ReportExportDialog {...baseProps} />);
    expect(screen.getByText(/5/)).toBeTruthy();
    expect(screen.getByText(/invoices found/i)).toBeTruthy();
  });

  it('shows loading spinner when isLoadingInvoices', () => {
    wrap(<ReportExportDialog {...baseProps} isLoadingInvoices={true} invoiceCount={undefined} />);
    expect(screen.getByTestId('loading-spinner')).toBeTruthy();
  });

  it('shows a retryable payment error and blocks the incomplete export', () => {
    const onRetryPayments = vi.fn();
    wrap(
      <ReportExportDialog
        {...baseProps}
        paymentsError={new Error('payments offline')}
        onRetryPayments={onRetryPayments}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Payment data is unavailable');
    const exportButton = screen.getByRole('button', { name: /^export$/i });
    expect(exportButton).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry payment data' }));
    expect(onRetryPayments).toHaveBeenCalledTimes(1);
  });

  it('shows a retryable invoice error instead of a silent disabled button', () => {
    const onRetryInvoices = vi.fn();
    wrap(
      <ReportExportDialog
        {...baseProps}
        invoiceCount={undefined}
        invoicesError={new Error('invoices offline')}
        onRetryInvoices={onRetryInvoices}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Invoice data is unavailable');
    expect(screen.queryByText(/0 invoices found/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^export$/i })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry invoice data' }));
    expect(onRetryInvoices).toHaveBeenCalledTimes(1);
  });

  it('preserves zero invoices as a genuine empty result, not an error', () => {
    wrap(<ReportExportDialog {...baseProps} invoiceCount={0} />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText((_, element) => (
      element?.tagName === 'P' && element.textContent === '0 invoices found'
    ))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^export$/i })).toBeDisabled();
  });

  it('calls onExport when export button clicked', () => {
    const onExport = vi.fn();
    wrap(<ReportExportDialog {...baseProps} onExport={onExport} />);
    fireEvent.click(screen.getByRole('button', { name: /^export$/i }));
    expect(onExport).toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<ReportExportDialog {...baseProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('disables export button when isExporting', () => {
    wrap(<ReportExportDialog {...baseProps} isExporting={true} />);
    const exportBtn = screen.getByRole('button', { name: /exporting/i });
    expect((exportBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it('disables export button when no invoice count', () => {
    wrap(<ReportExportDialog {...baseProps} invoiceCount={0} />);
    const buttons = screen.getAllByRole('button');
    const exportBtn = buttons.find(b => b.textContent?.includes('Export'));
    expect((exportBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows Exporting... text when isExporting', () => {
    wrap(<ReportExportDialog {...baseProps} isExporting={true} />);
    expect(screen.getByText('Exporting...')).toBeTruthy();
  });

  it('renders start date and end date inputs', () => {
    wrap(<ReportExportDialog {...baseProps} />);
    expect(screen.getByLabelText(/start date/i)).toBeTruthy();
    expect(screen.getByLabelText(/end date/i)).toBeTruthy();
  });

  it('shows date range context text when dates set', () => {
    wrap(<ReportExportDialog {...baseProps} dateRange={{ start: '2026-01-01', end: '2026-03-31' }} />);
    expect(screen.getByText(/for selected date range/)).toBeTruthy();
  });
});
