import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency: string) => `${currency} ${amount.toLocaleString()}`,
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/lib/config', () => ({
  getConfig: () => ({
    payment: {
      mpesa: { enabled: true },
      stripe: { enabled: false },
      card: { enabled: false },
      airtelMoney: { enabled: true },
      bankTransfer: { enabled: true, manualVerification: false },
      mtnMobileMoney: { enabled: true },
    },
  }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, id, type, placeholder, min, max, step, required }: any) => (
    <input id={id} value={value} onChange={onChange} type={type} placeholder={placeholder} min={min} max={max} step={step} required={required} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, variant }: any) => (
    <button type={type} onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: () => <hr />,
}));

vi.mock('@/components/fees/PaymentMethodSelector', () => ({
  PaymentMethodSelector: ({ value, onValueChange }: any) => (
    <div data-testid="payment-method-selector">
      <select value={value} onChange={(e) => onValueChange(e.target.value)}>
        <option value="cash">Cash</option>
        <option value="mpesa">M-Pesa</option>
      </select>
    </div>
  ),
}));

vi.mock('@/components/fees/DuplicatePaymentDetector', () => ({
  DuplicatePaymentDetector: () => <div data-testid="duplicate-detector">Duplicate Detector</div>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

import { RecordPaymentForm } from '@/components/fees/RecordPaymentForm';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const mockInvoice = {
  id: 'inv-1',
  invoice_number: 'INV-2024-001',
  student_id: 'stu-1',
  term_id: 'term-1',
  total_amount: '10000.00',
  paid_amount: '2000.00',
  currency: 'KES',
  status: 'partial' as const,
  due_date: '2024-03-31',
  created_at: '2024-01-01T00:00:00.000Z',
  updated_at: '2024-01-01T00:00:00.000Z',
  created_by: null,
  notes: null,
  last_reminder_sent_at: null,
  reminder_count: 0,
};

const mockFormData = {
  // formData.amount is the user's typed TEXT — CreatePaymentDto.amount is
  // @IsExactMoney, so the field is never coerced to a float on the way out.
  amount: '8000.00',
  method: 'cash' as const,
  payment_reference: '',
  phone_number: '',
};

describe('RecordPaymentForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    const { container } = wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={mockFormData}
        onFormDataChange={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows Invoice Details card', () => {
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={mockFormData}
        onFormDataChange={vi.fn()}
      />
    );
    expect(screen.getByText('Invoice Details')).toBeInTheDocument();
  });

  it('shows invoice number', () => {
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={mockFormData}
        onFormDataChange={vi.fn()}
      />
    );
    expect(screen.getByText('INV-2024-001')).toBeInTheDocument();
  });

  it('shows Balance Due label', () => {
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={mockFormData}
        onFormDataChange={vi.fn()}
      />
    );
    expect(screen.getByText('Balance Due:')).toBeInTheDocument();
  });

  it('shows Payment Amount label', () => {
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={mockFormData}
        onFormDataChange={vi.fn()}
      />
    );
    expect(screen.getByText(/Payment Amount/)).toBeInTheDocument();
  });

  it('shows payment method selector', () => {
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={mockFormData}
        onFormDataChange={vi.fn()}
      />
    );
    expect(screen.getByTestId('payment-method-selector')).toBeInTheDocument();
  });

  it('shows Transaction Reference label', () => {
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={mockFormData}
        onFormDataChange={vi.fn()}
      />
    );
    expect(screen.getByText('Transaction Reference')).toBeInTheDocument();
  });

  it('shows partial payment badge when amount is less than balance', () => {
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={{ ...mockFormData, amount: '4000.00' }}
        onFormDataChange={vi.fn()}
      />
    );
    expect(screen.getByText(/Partial payment/)).toBeInTheDocument();
  });

  it('does not show partial badge when paying full amount', () => {
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={{ ...mockFormData, amount: '8000.00' }}
        onFormDataChange={vi.fn()}
      />
    );
    expect(screen.queryByText(/Partial payment/)).not.toBeInTheDocument();
  });

  it('shows Invoice Number label', () => {
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={mockFormData}
        onFormDataChange={vi.fn()}
      />
    );
    expect(screen.getByText('Invoice Number:')).toBeInTheDocument();
  });

  it('shows Phone Number field for M-Pesa payments', () => {
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={{ ...mockFormData, method: 'mpesa' }}
        onFormDataChange={vi.fn()}
      />
    );
    expect(screen.getByText('Phone Number')).toBeInTheDocument();
  });

  it('shows Phone Number field for Airtel Money payments', () => {
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={{ ...mockFormData, method: 'airtel_money' }}
        onFormDataChange={vi.fn()}
      />
    );
    expect(screen.getByText('Phone Number')).toBeInTheDocument();
  });

  it('shows Phone Number field for MTN Mobile Money payments', () => {
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={{ ...mockFormData, method: 'mtn_momo' }}
        onFormDataChange={vi.fn()}
      />
    );
    expect(screen.getByText('Phone Number')).toBeInTheDocument();
  });

  it('hides Phone Number field for cash payments', () => {
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={{ ...mockFormData, method: 'cash' }}
        onFormDataChange={vi.fn()}
      />
    );
    expect(screen.queryByText('Phone Number')).not.toBeInTheDocument();
  });
  // INV-MONEY-002: the amount field must NOT be parseFloat'ed on its way out.
  // CreatePaymentDto.amount is @IsExactMoney — an exact decimal string — and a
  // float round-trip cannot carry every 2-decimal value.
  it('propagates the typed amount as raw text, not a parsed number', () => {
    const onFormDataChange = vi.fn();
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={mockFormData}
        onFormDataChange={onFormDataChange}
      />
    );

    fireEvent.change(screen.getByLabelText(/Payment Amount/), {
      target: { value: '3200.55' },
    });

    expect(onFormDataChange).toHaveBeenCalledTimes(1);
    const next = onFormDataChange.mock.calls[0][0];
    expect(typeof next.amount).toBe('string');
    expect(next.amount).toBe('3200.55');
  });

  it('keeps a trailing-zero amount intact instead of normalising it through a float', () => {
    const onFormDataChange = vi.fn();
    wrap(
      <RecordPaymentForm
        invoice={mockInvoice}
        balance="8000.00"
        currency="KES"
        formData={mockFormData}
        onFormDataChange={onFormDataChange}
      />
    );

    fireEvent.change(screen.getByLabelText(/Payment Amount/), {
      target: { value: '1200.50' },
    });

    // parseFloat('1200.50') would have produced 1200.5 — a different wire value.
    expect(onFormDataChange.mock.calls[0][0].amount).toBe('1200.50');
  });
});
