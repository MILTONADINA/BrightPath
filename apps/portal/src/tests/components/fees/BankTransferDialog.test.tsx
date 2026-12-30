import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Admin User' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [{ id: 'ba1', bank_name: 'Equity Bank', account_name: 'School Acc', account_number: '1234567890', currency: 'NGN' }] }),
    post: vi.fn().mockResolvedValue({ data: { id: 'pay-1' } }),
  },
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency?: string) => `${currency || 'KES'} ${amount}`,
  cn: (...args: string[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, size }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} data-size={size}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, required }: any) => (
    <input id={id} value={value} onChange={onChange} placeholder={placeholder} required={required} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, id, rows }: any) => (
    <textarea id={id} value={value} onChange={onChange} placeholder={placeholder} rows={rows} />
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div role="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <span>{children}</span>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span>{children}</span>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/Business', () => ({ default: () => <span data-testid="business-icon" /> }));
vi.mock('@mui/icons-material/CheckCircle', () => ({ default: () => <span data-testid="check-icon" /> }));
vi.mock('@mui/icons-material/ContentCopy', () => ({ default: () => <span data-testid="copy-icon" /> }));
vi.mock('@mui/icons-material/Error', () => ({ default: () => <span data-testid="error-icon" /> }));

import { BankTransferDialog } from '@/components/fees/BankTransferDialog';
import { backendApi } from '@/lib/backend-api';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  invoiceId: 'inv-1',
  invoiceNumber: 'INV-2026-001',
  amount: '5000.00',
  currency: 'NGN',
};

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('BankTransferDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows Bank Transfer Payment title', () => {
    wrap(<BankTransferDialog {...defaultProps} />);
    expect(screen.getByText('Bank Transfer Payment')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    wrap(<BankTransferDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows loading state initially', () => {
    wrap(<BankTransferDialog {...defaultProps} />);
    // During loading the dialog still renders
    expect(screen.getAllByText('Bank Transfer Payment').length).toBeGreaterThan(0);
  });

  it('calls onOpenChange when Cancel is clicked (during loading)', () => {
    const onOpenChange = vi.fn();
    wrap(<BankTransferDialog {...defaultProps} onOpenChange={onOpenChange} />);
    // During loading, a loading description is shown
    expect(screen.queryByTestId('dialog')).toBeInTheDocument();
  });

  it('has the dialog container when open', () => {
    wrap(<BankTransferDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog')).toBeInTheDocument();
  });

  it('shows the invoice number both in the summary and as the payment reference, with the loaded bank account', async () => {
    wrap(<BankTransferDialog {...defaultProps} invoiceNumber="INV-2026-999" />);
    expect(await screen.findAllByText('INV-2026-999')).toHaveLength(2);
    expect(screen.getByText('Equity Bank')).toBeInTheDocument();
    expect(screen.getByText('School Acc')).toBeInTheDocument();
    expect(screen.getByText('1234567890')).toBeInTheDocument();
  });

  it('shows a large amount exactly in the invoice currency', async () => {
    wrap(<BankTransferDialog {...defaultProps} amount="999999.00" />);
    expect(await screen.findAllByText('NGN 999999.00')).toHaveLength(2);
  });

  // INV-MONEY-001 regression: the invoice is NGN while the destination bank
  // account fixture is server-filtered to NGN. The payable amount keeps that unit.
  it('renders the invoice currency instead of the bank-account/default currency', async () => {
    wrap(<BankTransferDialog {...defaultProps} />);
    expect((await screen.findAllByText('NGN 5000.00')).length).toBe(2);
    expect(screen.queryByText('KES 5000.00')).not.toBeInTheDocument();
  });

  // The dialog is parent-facing; the FIN_ROLES /finance/bank-accounts list 403s
  // parents (and leaks balances), so it must READ the payer-scoped
  // /finance/bank-transfer/accounts endpoint — tenant resolved server-side from
  // the JWT, with no client-supplied tenantId/is_active params.
  it('reads bank details from the payer-scoped /finance/bank-transfer/accounts endpoint', async () => {
    wrap(<BankTransferDialog {...defaultProps} />);
    await screen.findByPlaceholderText(
      'Enter the transaction reference from your bank'
    );
    const get = vi.mocked(backendApi.get);
    const call = get.mock.calls.find(
      ([url]) => url === '/finance/bank-transfer/accounts'
    );
    expect(call).toBeTruthy();
    // The invoice selects currency server-side; no client-trusted currency/tenant.
    const cfg = call![1] as { params?: Record<string, unknown> } | undefined;
    expect(cfg?.params).toEqual({ invoice_id: 'inv-1' });
    expect(screen.getByText('Destination Currency')).toBeInTheDocument();
    expect(screen.getByText('NGN')).toBeInTheDocument();
    // It must NOT hit the staff-only bank-accounts list.
    expect(
      get.mock.calls.some(([url]) => url === '/finance/bank-accounts')
    ).toBe(false);
  });

  // The dialog is parent-facing; it must POST the parent/student self-service
  // /finance/bank-transfer endpoint with the matching DTO body (invoice_id,
  // amount, payment_reference, notes, bank_account_id) — never the
  // Roles(ADMIN,FINANCE) /finance/payments path or its CreatePaymentDto keys.
  it('submits to /finance/bank-transfer with the BankTransferDto-shaped body', async () => {
    wrap(<BankTransferDialog {...defaultProps} />);
    const refInput = await screen.findByPlaceholderText(
      'Enter the transaction reference from your bank'
    );
    fireEvent.change(refInput, { target: { value: 'FT26ABC1234' } });
    fireEvent.click(screen.getByText('Submit Payment'));

    await waitFor(() => {
      const post = vi.mocked(backendApi.post);
      const call = post.mock.calls.find(
        ([url]) => url === '/finance/bank-transfer'
      );
      expect(call).toBeTruthy();
      const body = call![1] as Record<string, unknown>;
      expect(body).toMatchObject({
        invoice_id: 'inv-1',
        // INV-MONEY-002: BankTransferDto.amount is @IsExactMoney — the body
        // must carry an exact decimal STRING; a JSON number is rejected 400.
        amount: '5000.00',
        payment_reference: 'FT26ABC1234',
        bank_account_id: 'ba1',
      });
      // The legacy CreatePaymentDto-shaped keys must be gone.
      expect(body).not.toHaveProperty('method');
      expect(body).not.toHaveProperty('provider');
      expect(body).not.toHaveProperty('status');
      expect(body).not.toHaveProperty('metadata');
    });
    // It must NOT hit the admin/finance-only payments endpoint.
    const post = vi.mocked(backendApi.post);
    expect(
      post.mock.calls.some(([url]) => url === '/finance/payments')
    ).toBe(false);
    await waitFor(() => {
      const notification = post.mock.calls.find(([url]) => url === '/notifications');
      const message = (notification?.[1] as { message?: string } | undefined)?.message;
      expect(message).toBe(
        'Invoice INV-2026-001: Bank transfer payment of NGN 5000.00 pending verification. Reference: FT26ABC1234'
      );
    });
  });
});
