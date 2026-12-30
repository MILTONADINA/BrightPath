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

vi.mock('date-fns', () => ({ format: () => 'Apr 13, 2026' }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@mui/icons-material/CalendarToday', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Download', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Visibility', () => ({ default: () => <svg /> }));

import { PaymentCard } from '@/components/finance/PaymentCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const basePayment = {
  id: 'pay-1',
  amount: '5000.00',
  currency: 'KES',
  method: 'mpesa',
  payment_date: '2026-01-15',
};

describe('PaymentCard', () => {
  it('displays payment amount', () => {
    wrap(<PaymentCard payment={basePayment} />);
    expect(screen.getByText(/5,000/)).toBeTruthy();
  });

  it('formats the amount in the payment row currency', () => {
    wrap(<PaymentCard payment={basePayment} />);
    expect(screen.getByText(/KSh\s*5,000/)).toBeTruthy();
    expect(screen.queryByText(/\$5,000/)).toBeNull();
  });

  it('uses the per-payment currency when provided (e.g. NGN)', () => {
    const payment = { ...basePayment, currency: 'NGN' };
    wrap(<PaymentCard payment={payment} />);
    expect(screen.getByText(/₦\s*5,000/)).toBeTruthy();
  });

  it('does not invent a currency when the wire field is absent', () => {
    const { currency: _currency, ...payment } = basePayment;
    wrap(<PaymentCard payment={payment} />);
    expect(screen.getByText('Currency unavailable')).toBeTruthy();
  });

  it('displays payment method as badge', () => {
    wrap(<PaymentCard payment={basePayment} />);
    const badge = screen.getByTestId('badge');
    expect(badge.textContent).toContain('mpesa');
  });

  it('displays payment date', () => {
    wrap(<PaymentCard payment={basePayment} />);
    expect(screen.getByText('Apr 13, 2026')).toBeTruthy();
  });

  it('displays invoice number when provided', () => {
    const payment = { ...basePayment, invoices: { invoice_number: 'INV-001' } };
    wrap(<PaymentCard payment={payment} />);
    expect(screen.getByText(/INV-001/)).toBeTruthy();
  });

  it('displays student name when provided', () => {
    const payment = {
      ...basePayment,
      invoices: {
        invoice_number: 'INV-001',
        students: { admission_number: 'ADM001', profiles: { full_name: 'Alice Wanjiku' } },
      },
    };
    wrap(<PaymentCard payment={payment} />);
    expect(screen.getByText('Alice Wanjiku')).toBeTruthy();
  });

  it('displays admission number when provided', () => {
    const payment = {
      ...basePayment,
      invoices: {
        invoice_number: 'INV-001',
        students: { admission_number: 'ADM001', profiles: { full_name: 'Alice Wanjiku' } },
      },
    };
    wrap(<PaymentCard payment={payment} />);
    expect(screen.getByText('#ADM001')).toBeTruthy();
  });

  it('displays reference key when provided', () => {
    const payment = { ...basePayment, idempotency_key: 'REF-XYZ-123' };
    wrap(<PaymentCard payment={payment} />);
    expect(screen.getByText(/REF-XYZ-123/)).toBeTruthy();
  });

  it('calls onView with payment id when view button clicked', () => {
    const onView = vi.fn();
    wrap(<PaymentCard payment={basePayment} onView={onView} />);
    fireEvent.click(screen.getByRole('button', { name: /view/i }));
    expect(onView).toHaveBeenCalledWith('pay-1');
  });

  it('calls onDownload with payment id when download button clicked', () => {
    const onDownload = vi.fn();
    wrap(<PaymentCard payment={basePayment} onDownload={onDownload} />);
    fireEvent.click(screen.getByRole('button', { name: /download/i }));
    expect(onDownload).toHaveBeenCalledWith('pay-1');
  });

  it('does not render view button when onView not provided', () => {
    wrap(<PaymentCard payment={basePayment} />);
    expect(screen.queryByRole('button', { name: /view/i })).toBeNull();
  });

  it('shows the created_at date, method and amount when payment_date is absent', () => {
    const payment = { id: 'pay-2', amount: '1000.00', method: 'cash', created_at: '2026-02-01' };
    wrap(<PaymentCard payment={payment} />);
    expect(screen.getByText('Apr 13, 2026')).toBeTruthy();
    expect(screen.getByTestId('badge').textContent).toContain('cash');
    expect(screen.getByText('Currency unavailable')).toBeTruthy();
  });
});
