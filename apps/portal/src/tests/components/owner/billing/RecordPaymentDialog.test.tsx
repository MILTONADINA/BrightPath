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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'owner' }], hasRole: () => true, isLoading: false }),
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

// Stable spy so a test can inspect the body the dialog hands the mutation.
const recordPaymentMutate = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useSubscriptionBilling', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = () => ({
        recordPayment: { mutate: recordPaymentMutate, isPending: false },
        data: [], isLoading: false, error: null,
      });
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...p }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} type={type} {...p}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, onChange, value, ...p }: any) => (
    <input data-testid={`input-${id || 'field'}`} id={id} onChange={onChange} value={value} {...p} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...p }: any) => <label {...p}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => (
    <div data-testid="select">
      <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, onChange, value, ...p }: any) => (
    <textarea data-testid={`textarea-${id || 'field'}`} id={id} onChange={onChange} value={value} {...p} />
  ),
}));

vi.mock('@/lib/constants/finance', () => ({
  PAYMENT_METHODS: [
    { value: 'bank_transfer', label: 'Bank Transfer' },
    { value: 'mpesa', label: 'M-Pesa' },
    { value: 'cash', label: 'Cash' },
  ],
}));

import { RecordPaymentDialog } from '@/components/owner/billing/RecordPaymentDialog';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const mockInvoice: any = {
  id: 'inv1',
  invoice_number: 'INV-001',
  total_amount: 15000,
  currency: 'GHS',
  paid_amount: 0,
  due_date: '2024-02-15T00:00:00Z',
  status: 'pending',
  billing_period_start: '2024-01-01T00:00:00Z',
  billing_period_end: '2024-01-31T00:00:00Z',
};

describe('RecordPaymentDialog', () => {
  it('renders nothing when open=false', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={false} onOpenChange={vi.fn()} />));
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Record Payment title', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />));
    // Title appears in DialogTitle; "Record Payment" also appears on the submit button
    expect(screen.getAllByText('Record Payment').length).toBeGreaterThanOrEqual(1);
  });

  it('shows invoice number', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText(/INV-001/)).toBeTruthy();
  });

  it('shows Balance Due label', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('Balance Due')).toBeTruthy();
  });

  it('renders the balance in the invoice row currency', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('GH₵ 15,000')).toBeTruthy();
  });

  it('shows amount input with initial value', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />));
    const input = screen.getByTestId('input-amount') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(Number(input.value)).toBe(15000);
  });

  it('shows payment reference input', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByTestId('input-payment-reference')).toBeTruthy();
  });

  it('shows transaction reference input', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByTestId('input-transaction-ref')).toBeTruthy();
  });

  it('shows Notes textarea', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByTestId('textarea-notes')).toBeTruthy();
  });

  it('shows Cancel button', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows Record Payment submit button', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />));
    const matches = screen.getAllByText('Record Payment');
    // At least the title or button appears
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  it('calls onOpenChange(false) on Cancel click', () => {
    const onOpenChange = vi.fn();
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={onOpenChange} />));
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('updates amount on input change', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />));
    const input = screen.getByTestId('input-amount') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '5000' } });
    expect(input.value).toBe('5000');
  });

  it('shows payment method select', () => {
    render(wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  // RecordSubscriptionPaymentDto.amount is @IsExactMoney: the backend rejects a
  // JSON number outright, so the typed text must survive to the request body.
  it('submits the typed amount as an exact decimal STRING, never a JS number', () => {
    recordPaymentMutate.mockClear();
    const { container } = render(
      wrap(<RecordPaymentDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />)
    );
    fireEvent.change(screen.getByTestId('input-amount'), { target: { value: '1234.50' } });
    fireEvent.change(screen.getByTestId('input-payment-reference'), { target: { value: 'REF-1' } });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    expect(recordPaymentMutate).toHaveBeenCalledTimes(1);
    const body = recordPaymentMutate.mock.calls[0][0] as { amount: unknown };
    expect(typeof body.amount).toBe('string');
    expect(body.amount).toBe('1234.50');
  });

  it('seeds the amount from the invoice balance as an exact decimal string', () => {
    recordPaymentMutate.mockClear();
    const partiallyPaid = { ...mockInvoice, total_amount: '15000.00', paid_amount: '2500.25' };
    const { container } = render(
      wrap(<RecordPaymentDialog invoice={partiallyPaid} open={true} onOpenChange={vi.fn()} />)
    );
    const input = screen.getByTestId('input-amount') as HTMLInputElement;
    expect(input.value).toBe('12499.75');

    fireEvent.change(screen.getByTestId('input-payment-reference'), { target: { value: 'REF-2' } });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    const body = recordPaymentMutate.mock.calls[0][0] as { amount: unknown };
    expect(body.amount).toBe('12499.75');
  });

  it('reads the real subscription-invoice amount field when legacy total_amount is absent', () => {
    const subscriptionInvoice = {
      id: 'sub-inv', invoice_number: 'SUB-1', amount: '250000.00',
      currency: 'KES', status: 'pending', due_date: '2026-09-01',
    } as any;
    render(wrap(<RecordPaymentDialog invoice={subscriptionInvoice} open onOpenChange={vi.fn()} />));

    expect(screen.getByText('KSh 250,000')).toBeTruthy();
    expect(screen.getByTestId('input-amount')).toHaveProperty('value', '250000.00');
    expect(screen.queryByText('Amount unavailable')).toBeNull();
  });
});
