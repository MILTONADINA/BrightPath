import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('date-fns', () => ({
  format: (_date: Date, _fmt: string) => 'Jan 1, 2026',
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children, onClick, ...props }: any) => <tr onClick={onClick} {...props}>{children}</tr>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

import { FeeInvoicesTable, FeeRecentPaymentsTable } from '@/components/fees/FeeInvoicesTable';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const sampleInvoices = [
  {
    id: 'inv-1',
    invoice_number: 'INV-001',
    total_amount: '10000.00',
    paid_amount: '5000.00',
    currency: 'NGN',
    status: 'pending',
    due_date: '2026-05-01',
    created_at: '2026-01-01',
    terms: { name: 'Term 1' },
  },
  {
    id: 'inv-2',
    invoice_number: 'INV-002',
    total_amount: '8000.00',
    paid_amount: '8000.00',
    currency: 'NGN',
    status: 'paid',
    due_date: '2026-03-01',
    created_at: '2026-01-15',
    terms: null,
  },
];

const samplePayments = [
  {
    id: 'pay-1',
    amount: '5000.00',
    currency: 'NGN',
    method: 'mpesa',
    status: 'completed',
    payment_reference: 'MPE123',
    paid_at: '2026-02-01',
    created_at: '2026-02-01',
  },
];

describe('FeeInvoicesTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing with empty invoices', () => {
    const { container } = wrap(<FeeInvoicesTable invoices={[]} />);
    expect(container).toBeTruthy();
  });

  it('shows empty state message when no invoices', () => {
    wrap(<FeeInvoicesTable invoices={[]} />);
    expect(screen.getByText('No invoices found for this student')).toBeInTheDocument();
  });

  it('renders the Invoices card title', () => {
    wrap(<FeeInvoicesTable invoices={[]} />);
    expect(screen.getByText('Invoices')).toBeInTheDocument();
  });

  it('renders invoice rows when invoices provided', () => {
    wrap(<FeeInvoicesTable invoices={sampleInvoices} />);
    expect(screen.getByText('INV-001')).toBeInTheDocument();
    expect(screen.getByText('INV-002')).toBeInTheDocument();
  });

  it('shows table headers when invoices present', () => {
    wrap(<FeeInvoicesTable invoices={sampleInvoices} />);
    expect(screen.getByText('Invoice #')).toBeInTheDocument();
    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(screen.getByText('Status')).toBeInTheDocument();
  });

  it('shows term name for invoices with terms', () => {
    wrap(<FeeInvoicesTable invoices={sampleInvoices} />);
    expect(screen.getByText('Term 1')).toBeInTheDocument();
  });

  it('shows N/A for invoices without terms', () => {
    wrap(<FeeInvoicesTable invoices={sampleInvoices} />);
    expect(screen.getByText('N/A')).toBeInTheDocument();
  });

  it('navigates when invoice row is clicked', () => {
    wrap(<FeeInvoicesTable invoices={sampleInvoices} />);
    const rows = screen.getAllByRole('row');
    // first row is header, second is data
    fireEvent.click(rows[1]);
    expect(mockNavigate).toHaveBeenCalledWith('/invoice/inv-1');
  });

  it('shows invoice amounts in their stored currency', () => {
    wrap(<FeeInvoicesTable invoices={sampleInvoices} />);
    expect(screen.getByText('₦ 10,000')).toBeInTheDocument();
    expect(screen.queryByText(/KES 10,000/)).toBeNull();
  });

  it('shows status badges', () => {
    wrap(<FeeInvoicesTable invoices={sampleInvoices} />);
    const badges = screen.getAllByTestId('badge');
    expect(badges.length).toBeGreaterThan(0);
  });
});

describe('FeeRecentPaymentsTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null when payments is empty', () => {
    const { container } = wrap(<FeeRecentPaymentsTable payments={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders Recent Payments title when payments exist', () => {
    wrap(<FeeRecentPaymentsTable payments={samplePayments} />);
    expect(screen.getByText('Recent Payments')).toBeInTheDocument();
  });

  it('shows payment reference', () => {
    wrap(<FeeRecentPaymentsTable payments={samplePayments} />);
    expect(screen.getByText('MPE123')).toBeInTheDocument();
  });

  it('shows payment method', () => {
    wrap(<FeeRecentPaymentsTable payments={samplePayments} />);
    expect(screen.getByText('mpesa')).toBeInTheDocument();
  });

  it('shows payment amount', () => {
    wrap(<FeeRecentPaymentsTable payments={samplePayments} />);
    expect(screen.getByText('₦ 5,000')).toBeInTheDocument();
  });

  it('shows table headers', () => {
    wrap(<FeeRecentPaymentsTable payments={samplePayments} />);
    expect(screen.getByText('Reference')).toBeInTheDocument();
    expect(screen.getByText('Amount')).toBeInTheDocument();
    expect(screen.getByText('Method')).toBeInTheDocument();
  });
});
