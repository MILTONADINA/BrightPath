import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const parentApi = vi.hoisted(() => ({
  fetchStudentInvoices: vi.fn(),
  fetchStudentPayments: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/lib/api/parent', () => ({
  fetchStudentInvoices: (...args: unknown[]) => parentApi.fetchStudentInvoices(...args),
  fetchStudentPayments: (...args: unknown[]) => parentApi.fetchStudentPayments(...args),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => <div {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => <div {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => <button {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: React.PropsWithChildren) => <span>{children}</span>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: { value?: number }) => <div data-testid="progress" data-value={value} />,
}));

import { FeeStatus } from '@/components/parents/FeeStatus';

const invoice = (overrides: Record<string, unknown> = {}) => ({
  id: 'invoice-1',
  invoice_number: 'INV-001',
  total_amount: '100.00',
  paid_amount: '25.00',
  balance: '75.00',
  currency: 'USD',
  status: 'partial',
  due_date: '2026-08-31T00:00:00.000Z',
  ...overrides,
});

const payment = (overrides: Record<string, unknown> = {}) => ({
  id: 'payment-1',
  amount: '50.00',
  currency: 'NGN',
  payment_method: 'bank_transfer',
  transaction_reference: 'BANK-1',
  payment_date: '2026-08-25T00:00:00.000Z',
  status: 'completed',
  ...overrides,
});

function renderFeeStatus() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <FeeStatus studentId="student-1" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('FeeStatus', () => {
  beforeEach(() => {
    parentApi.fetchStudentInvoices.mockReset().mockResolvedValue([]);
    parentApi.fetchStudentPayments.mockReset().mockResolvedValue([]);
  });

  it('renders an empty ledger without inventing a currency', async () => {
    renderFeeStatus();

    expect(await screen.findByText('No fee records found')).toBeInTheDocument();
    expect(screen.getAllByText('0').length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText(/KSh|KES/)).not.toBeInTheDocument();
  });

  it('uses each invoice and payment row currency instead of defaulting to KES', async () => {
    parentApi.fetchStudentInvoices.mockResolvedValue([invoice()]);
    parentApi.fetchStudentPayments.mockResolvedValue([payment()]);

    renderFeeStatus();

    expect(await screen.findByText('INV-001')).toBeInTheDocument();
    expect(screen.getAllByText('$ 100').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('$ 25').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('₦ 50')).toBeInTheDocument();
    expect(screen.queryByText(/KSh/)).not.toBeInTheDocument();
  });

  it('does not add or percentage-compare mixed currency invoice aggregates', async () => {
    parentApi.fetchStudentInvoices.mockResolvedValue([
      invoice({ id: 'invoice-kes', invoice_number: 'INV-KES', currency: 'KES' }),
      invoice({
        id: 'invoice-usd',
        invoice_number: 'INV-USD',
        currency: 'USD',
        total_amount: '50.00',
        paid_amount: '10.00',
        balance: '40.00',
      }),
    ]);

    renderFeeStatus();

    expect(await screen.findByText('INV-USD')).toBeInTheDocument();
    expect(screen.getAllByText('Mixed currencies').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText('Payment progress unavailable')).toBeInTheDocument();
    expect(screen.getByText('KSh 100')).toBeInTheDocument();
    expect(screen.getByText('$ 50')).toBeInTheDocument();
  });

  it('excludes non-owing invoices from totals while retaining their rows', async () => {
    parentApi.fetchStudentInvoices.mockResolvedValue([
      invoice(),
      invoice({
        id: 'invoice-cancelled',
        invoice_number: 'INV-CANCELLED',
        currency: 'NGN',
        total_amount: '100000.00',
        paid_amount: '0.00',
        balance: '100000.00',
        status: 'cancelled',
      }),
    ]);

    renderFeeStatus();

    expect(await screen.findByText('INV-CANCELLED')).toBeInTheDocument();
    expect(screen.queryByText('Mixed currencies')).not.toBeInTheDocument();
    expect(screen.getAllByText('$ 100').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('₦ 100,000')).toBeInTheDocument();
    expect(screen.getByText('25% paid')).toBeInTheDocument();
  });

  it('renders malformed row values as unavailable instead of assigning a unit or zero', async () => {
    parentApi.fetchStudentInvoices.mockResolvedValue([
      invoice({ currency: undefined, total_amount: 'not-money' }),
    ]);

    renderFeeStatus();

    expect(await screen.findByText('INV-001')).toBeInTheDocument();
    expect(screen.getAllByText('Amount unavailable').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Payment progress unavailable')).toBeInTheDocument();
    expect(screen.queryByText(/KSh|KES/)).not.toBeInTheDocument();
  });

  it('hides the ledger when a strict parent API decoder rejects it', async () => {
    parentApi.fetchStudentInvoices.mockRejectedValue(new Error('malformed invoice'));

    renderFeeStatus();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Fee information is unavailable because the account ledger is incomplete.',
    );
    expect(screen.queryByText('Total Fees')).not.toBeInTheDocument();
  });
});
