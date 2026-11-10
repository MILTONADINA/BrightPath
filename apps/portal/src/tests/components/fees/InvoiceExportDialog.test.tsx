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

const backendGet = vi.hoisted(() => vi.fn());
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => backendGet(...args),
  },
}));

vi.mock('@/lib/exportUtils', () => ({
  exportInvoices: vi.fn(),
}));

const fetchInvoiceRows = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/financial/invoice-list-pages', () => ({
  fetchInvoiceRows: (...args: unknown[]) => fetchInvoiceRows(...args),
}));

vi.mock('@/components/fees/InvoiceExportFilters', () => ({
  InvoiceExportFilters: (props: any) => (
    <div data-testid="invoice-export-filters">
      <span>Filters rendered</span>
      <button
        onClick={() => {
          props.setStartDate(new Date(2026, 0, 2, 23, 30));
          props.setEndDate(new Date(2026, 0, 31, 0, 15));
        }}
      >
        Set calendar dates
      </button>
      <button onClick={() => props.setSelectedClass('class-1')}>Select class</button>
      {props.validationError && <span data-testid="validation-error">{props.validationError}</span>}
    </div>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
}));

vi.mock('@mui/material/Box', () => ({
  default: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@mui/icons-material/Download', () => ({
  default: () => <span data-testid="download-icon" />,
}));

import { InvoiceExportDialog } from '@/components/fees/InvoiceExportDialog';
import { exportInvoices } from '@/lib/exportUtils';
vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));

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

describe('InvoiceExportDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    backendGet.mockResolvedValue({ data: [] });
    fetchInvoiceRows.mockResolvedValue([]);
  });

  it('renders without crashing when open', () => {
    const { container } = wrap(<InvoiceExportDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Export Invoices title', () => {
    wrap(<InvoiceExportDialog {...defaultProps} />);
    expect(screen.getByText('Export Invoices')).toBeInTheDocument();
  });

  it('shows description text', () => {
    wrap(<InvoiceExportDialog {...defaultProps} />);
    expect(screen.getByText(/Select filters to customize/)).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    wrap(<InvoiceExportDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('renders InvoiceExportFilters child', () => {
    wrap(<InvoiceExportDialog {...defaultProps} />);
    expect(screen.getByTestId('invoice-export-filters')).toBeInTheDocument();
  });

  it('shows Cancel button', () => {
    wrap(<InvoiceExportDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('shows Export button', () => {
    wrap(<InvoiceExportDialog {...defaultProps} />);
    expect(screen.getByText('Export')).toBeInTheDocument();
  });

  it('calls onOpenChange when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<InvoiceExportDialog {...defaultProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('Export button is not disabled initially', () => {
    wrap(<InvoiceExportDialog {...defaultProps} />);
    expect(screen.getByText('Export')).not.toBeDisabled();
  });

  it('shows "Filters rendered" from mock child', () => {
    wrap(<InvoiceExportDialog {...defaultProps} />);
    expect(screen.getByText('Filters rendered')).toBeInTheDocument();
  });

  it('exports decoded invoice rows from the shared envelope-aware reader', async () => {
    fetchInvoiceRows.mockResolvedValue([
      { id: 'invoice-1', student_id: 'student-1', total_amount: '1000.00' },
    ]);
    wrap(<InvoiceExportDialog {...defaultProps} />);

    fireEvent.click(screen.getByText('Export'));

    await waitFor(() =>
      expect(fetchInvoiceRows).toHaveBeenCalledWith({
        start_date: undefined,
        end_date: undefined,
        status: undefined,
        term_id: undefined,
      })
    );
    expect(exportInvoices).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'invoice-1', invoice_items: [] }),
    ]);
  });

  // GET /student-enrollments is page-windowed (max 100). Reading page 1 only
  // made the class filter silently too small for a class over 100 students.
  it('reads EVERY page of the class enrollments before filtering invoices', async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => ({ student_id: `student-${i}` }));
    const page2 = [{ student_id: 'student-late' }];
    backendGet.mockImplementation(async (url: string, config?: { params?: { page?: number } }) => {
      if (url !== '/student-enrollments') return { data: [] };
      return { data: config?.params?.page === 2 ? page2 : page1 };
    });
    fetchInvoiceRows.mockResolvedValue([
      { id: 'invoice-early', student_id: 'student-0', total_amount: '1.00' },
      { id: 'invoice-late', student_id: 'student-late', total_amount: '2.00' },
      { id: 'invoice-other', student_id: 'student-other', total_amount: '3.00' },
    ]);
    wrap(<InvoiceExportDialog {...defaultProps} />);
    fireEvent.click(screen.getByText('Select class'));
    fireEvent.click(screen.getByText('Export'));

    await waitFor(() => expect(exportInvoices).toHaveBeenCalled());
    expect(backendGet).toHaveBeenCalledWith('/student-enrollments', {
      params: { class_section_id: 'class-1', page: 1, limit: 100 },
    });
    expect(backendGet).toHaveBeenCalledWith('/student-enrollments', {
      params: { class_section_id: 'class-1', page: 2, limit: 100 },
    });
    expect(exportInvoices).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'invoice-early' }),
      expect.objectContaining({ id: 'invoice-late' }),
    ]);
  });

  it('sends local YYYY-MM-DD keys instead of timezone-shifted instants', async () => {
    fetchInvoiceRows.mockResolvedValue([
      { id: 'invoice-1', student_id: 'student-1', total_amount: '1000.00' },
    ]);
    wrap(<InvoiceExportDialog {...defaultProps} />);
    fireEvent.click(screen.getByText('Set calendar dates'));
    fireEvent.click(screen.getByText('Export'));

    await waitFor(() =>
      expect(fetchInvoiceRows).toHaveBeenCalledWith(
        expect.objectContaining({
          start_date: '2026-01-02',
          end_date: '2026-01-31',
        })
      )
    );
  });

  it('does not announce success or close when workbook generation rejects', async () => {
    fetchInvoiceRows.mockResolvedValue([
      { id: 'invoice-1', student_id: 'student-1', total_amount: '1000.00' },
    ]);
    vi.mocked(exportInvoices).mockRejectedValueOnce(new Error('workbook failed'));
    const onOpenChange = vi.fn();
    const { toast } = await import('sonner');
    wrap(<InvoiceExportDialog {...defaultProps} onOpenChange={onOpenChange} />);

    fireEvent.click(screen.getByText('Export'));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Failed to export invoices'));
    expect(toast.success).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
