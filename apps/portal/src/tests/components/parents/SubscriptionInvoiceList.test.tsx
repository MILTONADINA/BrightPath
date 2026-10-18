import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'parent' }], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && /^[A-Z]/.test(key)
      ? (props: any) => <svg data-testid={`icon-${key}`} {...props} />
      : val;
  }
  return mocked;
});

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>;
  return { ...actual };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="card-content" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="card-header" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="card-title" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="card-description" {...p}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...p }: any) => <span data-testid="badge" data-variant={variant} {...p}>{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, size, variant, ...p }: any) => (
    <button data-testid="button" onClick={onClick} data-size={size} data-variant={variant} {...p}>{children}</button>
  ),
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table data-testid="table">{children}</table>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableRow: ({ children }: any) => <tr data-testid="table-row">{children}</tr>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableCell: ({ children, colSpan, ...p }: any) => <td colSpan={colSpan} {...p}>{children}</td>,
}));

vi.mock('@/components/owner/billing/InvoiceDetailDialog', () => ({
  InvoiceDetailDialog: ({ open }: any) => open ? <div data-testid="invoice-detail-dialog" /> : null,
}));

vi.mock('@/components/owner/billing/MpesaSubscriptionPaymentDialog', () => ({
  MpesaSubscriptionPaymentDialog: ({ open }: any) => open ? <div data-testid="mpesa-payment-dialog" /> : null,
}));

import { SubscriptionInvoiceList } from '@/components/parents/SubscriptionInvoiceList';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const pendingInvoice: any = {
  id: 'inv1',
  invoice_number: 'INV-001',
  billing_period_start: '2024-01-01T00:00:00Z',
  billing_period_end: '2024-01-31T00:00:00Z',
  total_amount: 15000,
  paid_amount: 0,
  currency: 'NGN',
  status: 'pending',
  due_date: '2024-02-15T00:00:00Z',
};

const paidInvoice: any = {
  id: 'inv2',
  invoice_number: 'INV-002',
  billing_period_start: '2024-02-01T00:00:00Z',
  billing_period_end: '2024-02-29T00:00:00Z',
  total_amount: 15000,
  paid_amount: 15000,
  currency: 'GHS',
  status: 'paid',
  due_date: '2024-03-15T00:00:00Z',
};

describe('SubscriptionInvoiceList', () => {
  it('renders without crashing (empty)', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[]} />));
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Subscription Invoices title', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[]} />));
    expect(screen.getByText('Subscription Invoices')).toBeTruthy();
  });

  it('shows View and pay description', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[]} />));
    expect(screen.getByText(/View and pay/i)).toBeTruthy();
  });

  it('renders table headers', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[]} />));
    expect(screen.getByText('Invoice #')).toBeTruthy();
    expect(screen.getByText('Status')).toBeTruthy();
    expect(screen.getByText('Amount')).toBeTruthy();
  });

  it('shows No invoices found for empty list', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[]} />));
    expect(screen.getByText('No invoices found')).toBeTruthy();
  });

  it('renders invoice rows', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[pendingInvoice, paidInvoice]} />));
    expect(screen.getByText('INV-001')).toBeTruthy();
    expect(screen.getByText('INV-002')).toBeTruthy();
  });

  it('shows status badges', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[pendingInvoice, paidInvoice]} />));
    expect(screen.getByText('pending')).toBeTruthy();
    expect(screen.getByText('paid')).toBeTruthy();
  });

  it('shows View button for each invoice', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[pendingInvoice]} />));
    expect(screen.getByText('View')).toBeTruthy();
  });

  it('shows Pay button for non-paid invoices', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[pendingInvoice]} />));
    expect(screen.getByText('Pay')).toBeTruthy();
  });

  it('does not show Pay button for paid invoices', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[paidInvoice]} />));
    expect(screen.queryByText('Pay')).toBeNull();
  });

  it('shows amount for each invoice', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[pendingInvoice]} />));
    expect(screen.getByText('₦ 15,000')).toBeTruthy();
    expect(screen.queryByText(/KSh|KES/)).toBeNull();
  });

  it('opens detail dialog on View click', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[pendingInvoice]} />));
    const viewBtn = screen.getByText('View').closest('button')!;
    fireEvent.click(viewBtn);
    expect(screen.getByTestId('invoice-detail-dialog')).toBeTruthy();
  });

  it('opens payment dialog on Pay click', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[pendingInvoice]} />));
    const payBtn = screen.getByText('Pay').closest('button')!;
    fireEvent.click(payBtn);
    expect(screen.getByTestId('mpesa-payment-dialog')).toBeTruthy();
  });

  it('shows paid amount when partially paid', () => {
    const partial: any = { ...pendingInvoice, paid_amount: 5000 };
    render(wrap(<SubscriptionInvoiceList invoices={[partial]} />));
    expect(screen.getByText('Paid: ₦ 5,000')).toBeTruthy();
  });

  it('shows due date for invoice', () => {
    render(wrap(<SubscriptionInvoiceList invoices={[pendingInvoice]} />));
    // Due date is formatted by date-fns; year appears at least once
    const matches = screen.getAllByText(/2024/);
    expect(matches.length).toBeGreaterThan(0);
  });
});
