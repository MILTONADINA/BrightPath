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

vi.mock('date-fns', () => ({ format: () => 'Apr 13, 2026, 12:00 PM' }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/hooks/useFees', () => ({
  useFees: () => ({ data: [], isLoading: false }),
}));

vi.mock('@mui/icons-material/Download', () => ({ default: () => <svg /> }));

import { PaymentDetailsDialog } from '@/components/finance/PaymentDetailsDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const basePayment = {
  id: 'pay-1',
  amount: 5000,
  currency: 'NGN',
  payment_method: 'mpesa',
  payment_date: '2026-01-15T10:00:00Z',
  created_at: '2026-01-15T10:00:00Z',
  status: 'completed',
  payment_reference: 'MPESA-REF-1',
  idempotency_key: 'idem-key-123',
  invoices: {
    invoice_number: 'INV-001',
    students: {
      admission_number: 'ADM001',
      profiles: { full_name: 'Alice Wanjiku' },
    },
  },
};

describe('PaymentDetailsDialog', () => {
  it('renders nothing when payment is null', () => {
    const { container } = wrap(
      <PaymentDetailsDialog payment={null} open={true} onOpenChange={vi.fn()} onDownloadReceipt={vi.fn()} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders nothing when open is false', () => {
    const { container } = wrap(
      <PaymentDetailsDialog payment={basePayment as any} open={false} onOpenChange={vi.fn()} onDownloadReceipt={vi.fn()} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open is true and payment provided', () => {
    wrap(<PaymentDetailsDialog payment={basePayment as any} open={true} onOpenChange={vi.fn()} onDownloadReceipt={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Payment Details title', () => {
    wrap(<PaymentDetailsDialog payment={basePayment as any} open={true} onOpenChange={vi.fn()} onDownloadReceipt={vi.fn()} />);
    expect(screen.getByText('Payment Details')).toBeTruthy();
  });

  it('displays the amount in the payment row currency', () => {
    wrap(<PaymentDetailsDialog payment={basePayment as any} open={true} onOpenChange={vi.fn()} onDownloadReceipt={vi.fn()} />);
    expect(screen.getByText('₦ 5,000')).toBeTruthy();
    expect(screen.queryByText(/\$|KSh/)).toBeNull();
  });

  it('displays payment method', () => {
    wrap(<PaymentDetailsDialog payment={basePayment as any} open={true} onOpenChange={vi.fn()} onDownloadReceipt={vi.fn()} />);
    expect(screen.getByText('mpesa')).toBeTruthy();
  });

  it('displays invoice number', () => {
    wrap(<PaymentDetailsDialog payment={basePayment as any} open={true} onOpenChange={vi.fn()} onDownloadReceipt={vi.fn()} />);
    expect(screen.getByText('INV-001')).toBeTruthy();
  });

  it('displays student name', () => {
    wrap(<PaymentDetailsDialog payment={basePayment as any} open={true} onOpenChange={vi.fn()} onDownloadReceipt={vi.fn()} />);
    expect(screen.getByText(/Alice Wanjiku/)).toBeTruthy();
  });

  it('displays the payment_reference as the transaction reference, never the internal idempotency key', () => {
    wrap(<PaymentDetailsDialog payment={basePayment as any} open={true} onOpenChange={vi.fn()} onDownloadReceipt={vi.fn()} />);
    expect(screen.getByText('MPESA-REF-1')).toBeTruthy();
    expect(screen.queryByText('idem-key-123')).toBeNull();
  });

  it('calls onDownloadReceipt when download button clicked', () => {
    const onDownload = vi.fn();
    wrap(<PaymentDetailsDialog payment={basePayment as any} open={true} onOpenChange={vi.fn()} onDownloadReceipt={onDownload} />);
    fireEvent.click(screen.getByRole('button', { name: /download receipt/i }));
    expect(onDownload).toHaveBeenCalledWith('pay-1');
  });

  it('shows status badge', () => {
    wrap(<PaymentDetailsDialog payment={basePayment as any} open={true} onOpenChange={vi.fn()} onDownloadReceipt={vi.fn()} />);
    const badge = screen.getByTestId('badge');
    expect(badge.textContent).toContain('completed');
  });
});
