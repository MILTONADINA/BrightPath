import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/exportUtils', () => ({
  exportPayments: vi.fn(),
}));

const mockFetchPaymentsForExport = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/financial', () => ({
  fetchPaymentsForExport: (...args: unknown[]) => mockFetchPaymentsForExport(...args),
}));

vi.mock('@/components/fees/paymentExportSchema', () => ({
  exportSchema: {
    parse: vi.fn((value: unknown) => value),
  },
}));

vi.mock('date-fns', () => ({
  format: (_date: Date, _fmt: string) => 'Jan 1, 2026',
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange && onValueChange(e.target.value)}>
        {children}
      </select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ onSelect }: any) => (
    <div data-testid="calendar">
      <button onClick={() => onSelect && onSelect(new Date('2026-01-01'))}>Pick</button>
    </div>
  ),
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <div>{children}</div>,
  PopoverContent: ({ children }: any) => <div>{children}</div>,
  PopoverTrigger: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, id }: any) => (
    <input
      type="checkbox"
      id={id}
      checked={checked}
      onChange={(e) => onCheckedChange && onCheckedChange(e.target.checked)}
    />
  ),
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/Download', () => ({ default: () => <span data-testid="download-icon" /> }));

// PaymentExportDialog uses CalendarIcon without importing it — inject as a global
vi.stubGlobal('CalendarIcon', () => React.createElement('span', { 'data-testid': 'calendar-icon' }));

import { PaymentExportDialog } from '@/components/fees/PaymentExportDialog';
import { toast } from 'sonner';
import { exportPayments } from '@/lib/exportUtils';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
};

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('PaymentExportDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchPaymentsForExport.mockResolvedValue([]);
    vi.mocked(exportPayments).mockResolvedValue(true);
  });

  it('tells the user no payments matched and writes no file when the export endpoint returns nothing', async () => {
    const onOpenChange = vi.fn();
    wrap(<PaymentExportDialog open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Export'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('No payments found with the selected filters'));
    expect(mockFetchPaymentsForExport).toHaveBeenCalledTimes(1);
    expect(exportPayments).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByText('Export')).not.toBeDisabled();
  });

  it('shows Export Payments title', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.getByText('Export Payments')).toBeInTheDocument();
  });

  it('shows description text', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.getByText(/Select filters to customize your payment export/)).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    wrap(<PaymentExportDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows Date Range section', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.getByText('Date Range')).toBeInTheDocument();
  });

  it('shows Filter payments by date description', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.getByText('Filter payments by date')).toBeInTheDocument();
  });

  it('does not offer an unsupported class filter', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.queryByText('Class/Grade')).not.toBeInTheDocument();
  });

  it('shows Payment Status filter', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.getByText('Payment Status')).toBeInTheDocument();
  });

  it('shows Payment Method filter', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.getByText('Payment Method')).toBeInTheDocument();
  });

  it('shows Export Options section', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.getByText('Export Options')).toBeInTheDocument();
  });

  it('shows Include student details checkbox', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.getByText('Include student name and admission number')).toBeInTheDocument();
  });

  it('shows Cancel button', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('shows Export button', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.getByText('Export')).toBeInTheDocument();
  });

  it('calls onOpenChange when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<PaymentExportDialog {...defaultProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('Export button is not disabled initially', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.getByText('Export')).not.toBeDisabled();
  });

  it('shows payment method options', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.getByText('M-Pesa')).toBeInTheDocument();
    expect(screen.getByText('MTN MoMo')).toBeInTheDocument();
    expect(screen.getByText('Airtel Money')).toBeInTheDocument();
  });

  it('shows "Select date" placeholder buttons for date range', () => {
    wrap(<PaymentExportDialog {...defaultProps} />);
    expect(screen.getAllByText('Select date').length).toBeGreaterThanOrEqual(2);
  });

  it('surfaces the backend error message when the export request fails', async () => {
    mockFetchPaymentsForExport.mockRejectedValue(
      new Error('start_date must be a valid ISO 8601 date string'),
    );

    wrap(<PaymentExportDialog {...defaultProps} />);
    fireEvent.click(screen.getByText('Export'));

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'start_date must be a valid ISO 8601 date string',
      ),
    );
  });

  it('exports the exhaustive endpoint rows with their top-level student relation', async () => {
    const payment = {
      id: 'payment-1',
      students: { id: 'student-1', first_name: 'Ada', last_name: 'Lovelace', admission_number: 'ADM-1' },
      invoices: { invoice_number: 'INV-1' },
    };
    mockFetchPaymentsForExport.mockResolvedValue([payment]);
    wrap(<PaymentExportDialog {...defaultProps} />);
    fireEvent.click(screen.getByText('Export'));

    await waitFor(() => expect(mockFetchPaymentsForExport).toHaveBeenCalledWith({
      fromDate: undefined,
      toDate: undefined,
      status: undefined,
      method: undefined,
    }));
    expect(exportPayments).toHaveBeenCalledWith([payment]);
  });

  it('honors student-detail redaction against the actual top-level relation', async () => {
    mockFetchPaymentsForExport.mockResolvedValue([{ id: 'payment-1', students: { id: 'student-1' } }]);
    wrap(<PaymentExportDialog {...defaultProps} />);
    fireEvent.click(screen.getByLabelText('Include student name and admission number'));
    fireEvent.click(screen.getByText('Export'));
    await waitFor(() => expect(exportPayments).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'payment-1', students: undefined }),
    ]));
  });

  it('awaits exporter failure and keeps the dialog open with a visible error', async () => {
    const onOpenChange = vi.fn();
    mockFetchPaymentsForExport.mockResolvedValue([{ id: 'payment-1' }]);
    vi.mocked(exportPayments).mockRejectedValue(new Error('Workbook write failed'));
    wrap(<PaymentExportDialog open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Export'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Workbook write failed'));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
