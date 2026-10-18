import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Was `formatCurrency: vi.fn()` — it returned UNDEFINED, so no assertion about
// a rendered amount was possible at all.
vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency = 'KES') => `${currency} ${amount}`,
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}));

// The real Select renders its options only in an open portal, so the option
// LABEL — which is where the invoice balance and its unit are printed — would
// never reach the DOM under test. This stub renders them inline; it changes
// nothing about the labels themselves.
vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import { MatchPaymentDialog } from '@/pages/finance/MatchPaymentDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const props = (over: Record<string, unknown> = {}) => ({
  open: true,
  onOpenChange: vi.fn(),
  selectedPayment: null,
  selectedInvoiceId: '',
  setSelectedInvoiceId: vi.fn(),
  studentInvoices: undefined,
  onMatch: vi.fn(),
  isPending: false,
  ...over,
});

describe('MatchPaymentDialog', () => {
  it('renders MatchPaymentDialog without crashing', () => {
    // The previous version passed `openfalse` — a typo'd boolean attribute, so
    // `open` was undefined and the dialog never opened. Nothing inside it had
    // ever been rendered by a test.
    const { container } = wrap(<MatchPaymentDialog {...(props() as any)} />);
    expect(container).toBeTruthy();
  });

  /**
   * This dialog puts a payment and an invoice side by side and asks an operator
   * to declare them the same money. Both amounts were rendered by the
   * one-argument `formatCurrency`, whose default is KES — so a UGX receipt and
   * a KES balance were shown in the same unit, which is exactly the mistake the
   * screen exists to prevent.
   */
  it("REGRESSION: shows each side in its OWN currency", () => {
    const { getByText, queryByText } = wrap(
      <MatchPaymentDialog
        {...(props({
          selectedPayment: {
            id: 'p1',
            receipt_number: 'RCT-1',
            amount: 4100,
            currency: 'UGX',
            students: { first_name: 'Ada', last_name: 'O' },
          },
          studentInvoices: [
            { id: 'i1', invoice_number: 'INV-1', total_amount: 8000, amount_paid: 3900, balance: 4100, currency: 'KES' },
          ],
        }) as any)}
      />,
    );
    expect(getByText('UGX 4100.00')).toBeTruthy();
    expect(getByText(/INV-1 - Balance: KES 4100\.00/)).toBeTruthy();
    expect(queryByText('KES 4100.00')).toBeNull();
  });

  /**
   * INV-TRUTH-002: `/finance/students/:id/invoices/unpaid` returns the raw
   * Prisma row and `invoices.balance` has no DEFAULT or generated expression,
   * so an untouched row carries NULL. `balance || 0` printed "KES 0" — an
   * invoice the endpoint itself calls OUTSTANDING was offered to the operator
   * as fully settled, exactly the misreading this dialog exists to prevent.
   */
  it('REGRESSION: derives the option balance when the stored column is NULL', () => {
    const { getByText, queryByText } = wrap(
      <MatchPaymentDialog
        {...(props({
          selectedPayment: {
            id: 'p1',
            receipt_number: 'RCT-1',
            amount: 4100,
            currency: 'KES',
            students: { first_name: 'Ada', last_name: 'O' },
          },
          studentInvoices: [
            { id: 'i1', invoice_number: 'INV-1', total_amount: 8000, amount_paid: 3900, balance: null, currency: 'KES' },
          ],
        }) as any)}
      />,
    );
    expect(getByText(/INV-1 - Balance: KES 4100\.00/)).toBeTruthy();
    expect(queryByText(/INV-1 - Balance: KES 0\.00/)).toBeNull();
  });
});
