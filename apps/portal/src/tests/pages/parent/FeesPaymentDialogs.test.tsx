import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency: string) => `${currency} ${amount}`,
}));

vi.mock('@/components/fees/MpesaPaymentDialog', () => ({
  MpesaPaymentDialog: () => <div data-testid="mpesapaymentdialog" />
}));

vi.mock('@/components/fees/AirtelMoneyPaymentDialog', () => ({
  AirtelMoneyPaymentDialog: () => <div data-testid="airtelmoneypaymentdialog" />
}));

vi.mock('@/components/fees/MTNMobileMoneyPaymentDialog', () => ({
  MTNMobileMoneyPaymentDialog: () => <div data-testid="mtnmobilemoneypaymentdialog" />
}));

vi.mock('@/components/fees/StripePaymentDialog', () => ({
  StripePaymentDialog: () => <div data-testid="stripepaymentdialog" />
}));

vi.mock('@/components/fees/ManualPaymentDialog', () => ({
  ManualPaymentDialog: ({ currency }: { currency?: string }) => (
    <div data-testid="manualpaymentdialog" data-currency={currency} />
  )
}));

vi.mock('@/components/fees/BankTransferDialog', () => ({
  BankTransferDialog: ({ currency }: { currency?: string | null }) => (
    <div data-testid="banktransferdialog" data-currency={currency ?? undefined} />
  )
}));

vi.mock('@/components/fees/PaymentMethodSelector', () => ({
  PaymentMethodSelector: ({ children, ...props }: any) => <div data-testid="paymentmethodselector" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

import { FeesPaymentDialogs } from '@/pages/parent/FeesPaymentDialogs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FeesPaymentDialogs', () => {
  it('with no selected invoice shows no amount to pay and mounts none of the provider payment dialogs', () => {
    const noop = vi.fn();
    wrap(<FeesPaymentDialogs
      selectedInvoice={null}
      paymentMethod=""
      paymentMethodDialogOpen
      setPaymentMethodDialogOpen={noop}
      handlePaymentMethodSelect={noop}
      mpesaDialogOpen={false}
      setMpesaDialogOpen={noop}
      airtelDialogOpen={false}
      setAirtelDialogOpen={noop}
      mtnDialogOpen={false}
      setMtnDialogOpen={noop}
      manualPaymentDialogOpen={false}
      setManualPaymentDialogOpen={noop}
      bankTransferDialogOpen={false}
      setBankTransferDialogOpen={noop}
      stripeDialogOpen={false}
      setStripeDialogOpen={noop}
    />);
    expect(screen.queryByText('Amount to pay:')).toBeNull();
    for (const id of ['mpesapaymentdialog', 'airtelmoneypaymentdialog', 'mtnmobilemoneypaymentdialog',
      'stripepaymentdialog', 'manualpaymentdialog', 'banktransferdialog']) {
      expect(screen.queryByTestId(id)).toBeNull();
    }
    expect(noop).not.toHaveBeenCalled();
  });

  // INV-MONEY-001 regression: every child payment surface must receive the
  // selected invoice row's unit, not a tenant/profile default.
  it('carries the selected invoice currency into amount and payment dialogs', () => {
    const noop = vi.fn();
    wrap(<FeesPaymentDialogs
      selectedInvoice={{
        id: 'inv-1', invoice_number: 'INV-1', total_amount: '6000.00',
        paid_amount: '1000.00', balance: '5000.00', currency: 'NGN', status: 'partial',
        due_date: '2026-08-31', student_id: 'student-1',
      }}
      paymentMethod="bank_transfer"
      paymentMethodDialogOpen
      setPaymentMethodDialogOpen={noop}
      handlePaymentMethodSelect={noop}
      mpesaDialogOpen={false}
      setMpesaDialogOpen={noop}
      airtelDialogOpen={false}
      setAirtelDialogOpen={noop}
      mtnDialogOpen={false}
      setMtnDialogOpen={noop}
      manualPaymentDialogOpen={false}
      setManualPaymentDialogOpen={noop}
      bankTransferDialogOpen={false}
      setBankTransferDialogOpen={noop}
      stripeDialogOpen={false}
      setStripeDialogOpen={noop}
    />);
    expect(screen.getByText('NGN 5000.00')).toBeInTheDocument();
    expect(screen.getByTestId('banktransferdialog')).toHaveAttribute('data-currency', 'NGN');
    expect(screen.getByTestId('manualpaymentdialog')).toHaveAttribute('data-currency', 'NGN');
  });
});
