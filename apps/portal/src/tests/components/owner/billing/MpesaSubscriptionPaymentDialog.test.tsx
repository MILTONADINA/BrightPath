import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/financial/subscription-payment-initiation', () => ({
  initiateSubscriptionMpesaPayment: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));

import { MpesaSubscriptionPaymentDialog } from '@/components/owner/billing/MpesaSubscriptionPaymentDialog';
import { initiateSubscriptionMpesaPayment } from '@/lib/api/financial/subscription-payment-initiation';
import { BillingInvoice } from '@/types/common';

const mockedInvoke = initiateSubscriptionMpesaPayment as unknown as ReturnType<typeof vi.fn>;

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockInvoice: BillingInvoice & { currency: string } = {
  id: 'inv1',
  tenant_id: 't1',
  organization_id: 'o1',
  plan_instance_id: 'pi1',
  invoice_number: 'INV-2024-001',
  billing_period_start: '2024-01-01',
  billing_period_end: '2024-01-31',
  total_amount: '15000.00',
  currency: 'KES',
  paid_amount: '0.00',
  status: 'pending',
  due_date: '2024-02-15',
  paid_at: null,
  created_at: '2024-01-05T10:00:00Z',
  updated_at: '2024-01-05T10:00:00Z',
};

describe('MpesaSubscriptionPaymentDialog', () => {
  beforeEach(() => {
    mockedInvoke.mockClear();
    mockedInvoke.mockResolvedValue({ success: true });
  });

  it('does not render when open is false', () => {
    const { queryByTestId } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={false} onOpenChange={vi.fn()} />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    const { getByTestId } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows Pay with M-Pesa title', () => {
    const { getByText } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Pay with M-Pesa')).toBeTruthy();
  });

  it('shows STK Push description', () => {
    const { getByText } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('You will receive an STK Push prompt on your phone')).toBeTruthy();
  });

  it('shows invoice number', () => {
    const { getByText } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText(/INV-2024-001/)).toBeTruthy();
  });

  it('shows M-Pesa phone number label', () => {
    const { getByText } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('M-Pesa Phone Number *')).toBeTruthy();
  });

  it('shows Send STK Push button', () => {
    const { getByText } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Send STK Push')).toBeTruthy();
  });

  it('shows cancel button', () => {
    const { getByText } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Cancel')).toBeTruthy();
  });

  it('shows alert with M-Pesa instructions', () => {
    const { getByTestId } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByTestId('alert')).toBeTruthy();
  });

  it('shows how it works steps', () => {
    const { getByText } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('How it works:')).toBeTruthy();
  });

  it('calls onOpenChange when cancel clicked', () => {
    const onOpenChange = vi.fn();
    const { getByText } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={true} onOpenChange={onOpenChange} />
    );
    getByText('Cancel').click();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('allows entering phone number', () => {
    const { getByPlaceholderText } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    const input = getByPlaceholderText('254712345678');
    fireEvent.change(input, { target: { value: '254712345678' } });
    expect((input as HTMLInputElement).value).toBe('254712345678');
  });

  it('submits only invoice identity and phone to the canonical backend (no amount)', async () => {
    const { getByPlaceholderText, getByText } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    fireEvent.change(getByPlaceholderText('254712345678'), { target: { value: '0712345678' } });
    fireEvent.click(getByText('Send STK Push'));

    await waitFor(() => expect(mockedInvoke).toHaveBeenCalledTimes(1));
    expect(mockedInvoke).toHaveBeenCalledWith('inv1', '254712345678');
  });

  it('preserves an international Kenyan number without duplicating its country code', async () => {
    const { getByPlaceholderText, getByText } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    fireEvent.change(getByPlaceholderText('254712345678'), { target: { value: '+254712345678' } });
    fireEvent.click(getByText('Send STK Push'));

    await waitFor(() => expect(mockedInvoke).toHaveBeenCalledTimes(1));
    expect(mockedInvoke).toHaveBeenCalledWith('inv1', '254712345678');
  });

  it('shows the real subscription-invoice amount before authorizing STK Push', () => {
    const invoice = {
      id: 'sub-1', invoice_number: 'SUB-1', amount: '250000.00', currency: 'KES',
      status: 'pending', due_date: '2026-09-01',
    } as any;
    const { getByText, queryByText } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={invoice} open onOpenChange={vi.fn()} />
    );

    expect(getByText('KSh 250,000')).toBeTruthy();
    expect(queryByText('Amount unavailable')).toBeNull();
    expect(getByText('Send STK Push')).toHaveProperty('disabled', false);
  });

  it('blocks STK Push when no authoritative amount is available', () => {
    const invoice = {
      id: 'sub-unknown', invoice_number: 'SUB-X', currency: 'KES',
      status: 'pending', due_date: '2026-09-01',
    } as any;
    const { getByText, getByPlaceholderText } = wrap(
      <MpesaSubscriptionPaymentDialog invoice={invoice} open onOpenChange={vi.fn()} />
    );

    expect(getByText('Amount unavailable')).toBeTruthy();
    const button = getByText('Send STK Push');
    expect(button).toHaveProperty('disabled', true);
    fireEvent.change(getByPlaceholderText('254712345678'), { target: { value: '0712345678' } });
    fireEvent.click(button);
    expect(mockedInvoke).not.toHaveBeenCalled();
  });
});
