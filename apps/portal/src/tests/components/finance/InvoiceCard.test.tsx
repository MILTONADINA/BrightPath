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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('date-fns', () => ({
  format: (_date: Date, _fmt: string) => '2026-01-01',
}));

vi.mock('@/lib/constants/finance', () => ({
  INVOICE_STATUS: { PAID: 'paid', PARTIAL: 'partial', PENDING: 'pending', OVERDUE: 'overdue', DRAFT: 'draft', CANCELLED: 'cancelled' },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@mui/icons-material/CalendarToday', () => ({ default: () => <svg data-testid="icon-calendar" /> }));
vi.mock('@mui/icons-material/CreditCard', () => ({ default: () => <svg data-testid="icon-credit-card" /> }));
vi.mock('@mui/icons-material/Delete', () => ({ default: () => <svg data-testid="icon-delete" /> }));
vi.mock('@mui/icons-material/Download', () => ({ default: () => <svg data-testid="icon-download" /> }));
vi.mock('@mui/icons-material/Smartphone', () => ({ default: () => <svg data-testid="icon-smartphone" /> }));
vi.mock('@mui/icons-material/Visibility', () => ({ default: () => <svg data-testid="icon-visibility" /> }));

import { InvoiceCard } from '@/components/finance/InvoiceCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseInvoice = {
  id: 'inv-1',
  invoice_number: 'INV-001',
  total_amount: '5000.00',
  paid_amount: '2000.00',
  balance: '3000.00',
  currency: 'KES',
  status: 'pending',
};

describe('InvoiceCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<InvoiceCard invoice={baseInvoice} />);
    expect(container).toBeTruthy();
  });

  it('displays invoice number', () => {
    wrap(<InvoiceCard invoice={baseInvoice} />);
    expect(screen.getByText('INV-001')).toBeTruthy();
  });

  it('displays total amount', () => {
    wrap(<InvoiceCard invoice={baseInvoice} />);
    expect(screen.getByText(/5,000/)).toBeTruthy();
  });

  it('displays balance amount', () => {
    wrap(<InvoiceCard invoice={baseInvoice} />);
    expect(screen.getByText(/3,000/)).toBeTruthy();
  });

  it('formats mobile invoice amounts in the invoice currency', () => {
    // A non-dollar currency catches the former literal "$" prefix on all
    // three money values instead of merely asserting their digits.
    wrap(<InvoiceCard invoice={{ ...baseInvoice, currency: 'NGN' }} />);

    expect(screen.getByText('₦ 5,000')).toBeTruthy();
    expect(screen.getByText('₦ 2,000')).toBeTruthy();
    expect(screen.getByText('₦ 3,000')).toBeTruthy();
  });

  it('displays student name when provided', () => {
    const invoice = {
      ...baseInvoice,
      students: { admission_number: 'ADM001', first_name: 'Alice', last_name: 'Wanjiku' },
    };
    wrap(<InvoiceCard invoice={invoice} />);
    expect(screen.getByText('Alice Wanjiku')).toBeTruthy();
  });

  it('displays admission number when provided', () => {
    const invoice = {
      ...baseInvoice,
      students: { admission_number: 'ADM001', first_name: 'Alice', last_name: 'Wanjiku' },
    };
    wrap(<InvoiceCard invoice={invoice} />);
    expect(screen.getByText('#ADM001')).toBeTruthy();
  });

  it('still identifies the student when the API row has admission number but no name', () => {
    const invoice = {
      ...baseInvoice,
      students: { admission_number: 'ADM-ONLY', first_name: null, last_name: null },
    };
    wrap(<InvoiceCard invoice={invoice} />);
    expect(screen.getByText('#ADM-ONLY')).toBeTruthy();
  });

  it('calls onView with invoice id when view button clicked', () => {
    const onView = vi.fn();
    wrap(<InvoiceCard invoice={baseInvoice} onView={onView} />);
    const viewBtn = screen.getAllByRole('button').find(b => b.textContent?.includes('View'));
    fireEvent.click(viewBtn!);
    expect(onView).toHaveBeenCalledWith('inv-1');
  });

  it('calls onDelete with invoice id when delete button clicked', () => {
    const onDelete = vi.fn();
    wrap(<InvoiceCard invoice={baseInvoice} onDelete={onDelete} />);
    const buttons = screen.getAllByRole('button');
    const deleteBtn = buttons[buttons.length - 1];
    fireEvent.click(deleteBtn);
    expect(onDelete).toHaveBeenCalledWith('inv-1');
  });

  it('calls onDownload with invoice id when download button clicked', () => {
    const onDownload = vi.fn();
    wrap(<InvoiceCard invoice={baseInvoice} onDownload={onDownload} />);
    const downloadBtn = screen.getAllByRole('button').find(b => b.textContent?.includes('Download'));
    fireEvent.click(downloadBtn!);
    expect(onDownload).toHaveBeenCalledWith('inv-1');
  });

  it('shows M-Pesa and card payment buttons when balance > 0 and not paid/cancelled', () => {
    const onMpesa = vi.fn();
    const onStripe = vi.fn();
    wrap(<InvoiceCard invoice={baseInvoice} onMpesaPayment={onMpesa} onStripePayment={onStripe} />);
    expect(screen.getAllByText(/M-Pesa/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Pay with Card/).length).toBeGreaterThan(0);
  });

  it('does not show payment buttons when status is paid', () => {
    const paid = { ...baseInvoice, status: 'paid', balance: '0.00' };
    wrap(<InvoiceCard invoice={paid} onMpesaPayment={vi.fn()} onStripePayment={vi.fn()} />);
    expect(screen.queryByText(/M-Pesa/)).toBeNull();
  });

  it('shows due date when provided', () => {
    const invoice = { ...baseInvoice, due_date: '2026-03-01' };
    wrap(<InvoiceCard invoice={invoice} />);
    expect(screen.getByText(/Due:/)).toBeTruthy();
  });

  it('renders status badge', () => {
    wrap(<InvoiceCard invoice={baseInvoice} />);
    expect(screen.getByTestId('badge')).toBeTruthy();
  });
});
