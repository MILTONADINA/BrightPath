/**
 * Tests for FinanceInvoices page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  // R6-17: FinanceInvoices now reads ?action=create via useSearchParams.
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => ({ data: [{ id: 's1' }] }),
}));

vi.mock('@/components/fees/InvoiceDialog', () => ({
  CreateInvoiceDialog: ({ open }: any) => open ? <div data-testid="create-dialog">Create Invoice</div> : null,
}));

vi.mock('@/components/fees/BulkInvoiceDialog', () => ({
  BulkInvoiceDialog: ({ open }: any) => open ? <div data-testid="bulk-dialog">Bulk Invoice</div> : null,
}));

vi.mock('@/components/finance/InvoicesTable', () => ({
  __esModule: true,
  default: () => <div data-testid="invoices-table">Invoices Table</div>,
}));

import FinanceInvoices from '@/pages/finance/FinanceInvoices';

describe('FinanceInvoices page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crash', () => {
    render(<FinanceInvoices />);
    expect(screen.getByText('Invoices')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<FinanceInvoices />);
    expect(screen.getByText('Create and manage student invoices')).toBeInTheDocument();
  });

  it('shows New Invoice button', () => {
    render(<FinanceInvoices />);
    expect(screen.getByText('New Invoice')).toBeInTheDocument();
  });

  it('shows tab triggers', () => {
    render(<FinanceInvoices />);
    expect(screen.getByText('All Invoices')).toBeInTheDocument();
    expect(screen.getByText('Creation Tools')).toBeInTheDocument();
  });

  it('shows Invoice List card', () => {
    render(<FinanceInvoices />);
    expect(screen.getByText('Invoice List')).toBeInTheDocument();
    expect(screen.getByText('View and manage all student invoices')).toBeInTheDocument();
  });

  it('shows search input', () => {
    render(<FinanceInvoices />);
    expect(screen.getByPlaceholderText('Search invoices...')).toBeInTheDocument();
  });

  it('renders InvoicesTable component', () => {
    render(<FinanceInvoices />);
    expect(screen.getByTestId('invoices-table')).toBeInTheDocument();
  });
});
