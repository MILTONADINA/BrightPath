import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', currency: 'KES' }, roles: [], hasRole: () => true }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

const mockRecordPayment = vi.fn().mockResolvedValue({ id: 'pay-1' });
const mockSendReceiptEmail = vi.fn();
const mockGenerateReceipt = vi.fn();
vi.mock('@/hooks/useFees', () => ({
  useRecordPayment: () => ({ mutateAsync: mockRecordPayment, isPending: false }),
  useSendReceiptEmail: () => ({ mutateAsync: mockSendReceiptEmail, isPending: false }),
  useGenerateReceiptPDF: () => ({ mutate: mockGenerateReceipt, isPending: false }),
  useFees: () => ({}),
}));

vi.mock('@/hooks/useSMS', () => ({
  useSMS: () => ({ sendSMSAsync: vi.fn() }),
}));

let tenantConfigLoading = false;
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { timezone: 'Africa/Nairobi' },
    isLoading: tenantConfigLoading,
  }),
}));

vi.mock('@/lib/api/financial', () => ({
  fetchInvoiceStudentProfile: vi.fn().mockResolvedValue({
    students: { profiles: { email: 'parent@example.com' } },
  }),
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency: string) => `${currency} ${amount}`,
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

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, variant }: any) => (
    <button type={type} onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: () => <hr />,
}));

vi.mock('@/components/fees/RecordPaymentForm', () => ({
  RecordPaymentForm: ({
    invoice,
    balance,
    formData,
    onFormDataChange,
    onDuplicateVerificationChange,
  }: any) => (
    <div data-testid="record-payment-form">
      <span>Invoice: {invoice.invoice_number}</span>
      <span>Balance: {balance}</span>
      <button
        type="button"
        onClick={() => {
          onFormDataChange({
            ...formData,
            method: 'mpesa',
            payment_reference: 'MPESA-NEEDS-CHECK',
          });
          onDuplicateVerificationChange('checking');
        }}
      >
        Use checked reference
      </button>
      <button type="button" onClick={() => onDuplicateVerificationChange('error')}>
        Fail duplicate check
      </button>
      <button type="button" onClick={() => onDuplicateVerificationChange('clear')}>
        Pass duplicate check
      </button>
      {/* The real form keeps the user's TYPED TEXT in formData.amount — it does
          not parseFloat it — so the mock hands back raw strings too. */}
      <button type="button" onClick={() => onFormDataChange({ ...formData, amount: '3200.55' })}>
        Type 3200.55
      </button>
      <button type="button" onClick={() => onFormDataChange({ ...formData, amount: '3200.555' })}>
        Type 3200.555
      </button>
    </div>
  ),
}));

vi.mock('@/components/fees/ReceiptOptions', () => ({
  ReceiptOptions: ({ onGenerateReceiptChange, onSendEmailReceiptChange }: any) => (
    <div data-testid="receipt-options">
      Receipt Options
      <button type="button" onClick={() => onGenerateReceiptChange(false)}>
        Disable generated receipt
      </button>
      <button type="button" onClick={() => onSendEmailReceiptChange(true)}>
        Enable email receipt
      </button>
    </div>
  ),
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

import { RecordPaymentDialog } from '@/components/fees/RecordPaymentDialog';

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

describe('RecordPaymentDialog', () => {
  const originalTimezone = process.env.TZ;

  beforeEach(() => {
    vi.clearAllMocks();
    tenantConfigLoading = false;
  });

  afterEach(() => {
    vi.useRealTimers();
    // Restore the runner's own zone. Assigning `undefined` to process.env
    // stores the string "undefined", which Node resolves as UTC, so delete.
    if (originalTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimezone;
  });

  it('renders without crashing when open', () => {
    const { container } = wrap(
      <RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />
    );
    expect(container).toBeTruthy();
  });

  it('does not render when closed', () => {
    wrap(<RecordPaymentDialog open={false} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows Record Payment title', () => {
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    expect(screen.getAllByText('Record Payment').length).toBeGreaterThanOrEqual(1);
  });

  it('shows invoice number in description', () => {
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    expect(screen.getAllByText(/INV-2024-001/).length).toBeGreaterThanOrEqual(1);
  });

  it('renders RecordPaymentForm', () => {
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    expect(screen.getByTestId('record-payment-form')).toBeInTheDocument();
  });

  it('renders ReceiptOptions', () => {
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    expect(screen.getByTestId('receipt-options')).toBeInTheDocument();
  });

  it('shows Cancel button', () => {
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('shows Record Payment submit button', () => {
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    expect(screen.getAllByText('Record Payment').length).toBeGreaterThanOrEqual(1);
  });

  it('passes invoice to RecordPaymentForm', () => {
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    expect(screen.getByText('Invoice: INV-2024-001')).toBeInTheDocument();
  });

  it('passes balance to RecordPaymentForm', () => {
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    expect(screen.getByText('Balance: 8000.00')).toBeInTheDocument();
  });

  it('blocks a referenced mobile-money payment until duplicate verification succeeds', async () => {
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);

    fireEvent.click(screen.getByRole('button', { name: 'Use checked reference' }));
    const submit = screen.getByRole('button', { name: 'Record Payment' });
    expect(submit).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Fail duplicate check' }));
    expect(submit).toBeDisabled();
    fireEvent.click(submit);
    expect(mockRecordPayment).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Pass duplicate check' }));
    expect(submit).not.toBeDisabled();
    fireEvent.click(submit);
    await vi.waitFor(() => expect(mockRecordPayment).toHaveBeenCalledTimes(1));
  });

  it('submits a CreatePaymentDto-shaped payload (receipt_number/payment_date/payment_method, no method/paid_at)', async () => {
    // payments.payment_date is `@db.Date` and CreatePaymentDto validates it as
    // a date-only @IsDateString, so the payload must carry the LOCAL calendar
    // day. Pin the zone: the instant below is 2026-08-10 in Nairobi but still
    // 2026-08-09 in UTC, and without pinning this expectation silently depends
    // on the runner's own zone (it failed on America/Chicago and on UTC CI).
    process.env.TZ = 'America/Chicago';
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-10T00:30:00+03:00'));
    // Proves the assertion below discriminates the tenant day from both UTC
    // and the submitting browser's local calendar day.
    expect(new Date().toISOString().slice(0, 10)).toBe('2026-08-09');
    expect(new Date().getDate()).toBe(9);
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));
    await vi.waitFor(() => expect(mockRecordPayment).toHaveBeenCalledTimes(1));
    const payload = mockRecordPayment.mock.calls[0][0];
    expect(payload).toMatchObject({
      invoice_id: 'inv-1',
      student_id: 'stu-1',
      payment_method: 'cash',
      status: 'completed',
    });
    expect(payload.receipt_number).toMatch(/^RCP-\d+$/);
    expect(payload.payment_date).toBe('2026-08-10');
    expect(payload).not.toHaveProperty('method');
    expect(payload).not.toHaveProperty('paid_at');
  });

  it('reuses one UUID payment reference and payment day across an ambiguous retry', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-10T10:00:00+03:00'));
    mockRecordPayment
      .mockRejectedValueOnce(new Error('connection closed after dispatch'))
      .mockResolvedValueOnce({ id: 'pay-replayed' });

    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));
    await vi.waitFor(() => expect(mockRecordPayment).toHaveBeenCalledTimes(1));

    vi.setSystemTime(new Date('2026-08-11T10:00:00+03:00'));
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));
    await vi.waitFor(() => expect(mockRecordPayment).toHaveBeenCalledTimes(2));

    const first = mockRecordPayment.mock.calls[0][0];
    const retry = mockRecordPayment.mock.calls[1][0];
    expect(first.payment_reference).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(retry.payment_reference).toBe(first.payment_reference);
    expect(retry.payment_date).toBe(first.payment_date);
  });

  it('does not allow submission before the tenant timezone is resolved', () => {
    tenantConfigLoading = true;
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);

    expect(screen.getByRole('button', { name: 'Record Payment' })).toBeDisabled();
    expect(mockRecordPayment).not.toHaveBeenCalled();
  });

  it('generates and downloads a receipt for the recorded payment when selected', async () => {
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));

    await vi.waitFor(() => expect(mockRecordPayment).toHaveBeenCalledTimes(1));
    expect(mockGenerateReceipt).toHaveBeenCalledWith({ paymentId: 'pay-1' });
    const { toast } = await import('sonner');
    expect(toast.success).toHaveBeenCalledWith('Payment recorded');
    expect(toast.success).not.toHaveBeenCalledWith('Payment recorded and receipt generated');
  });

  it('does not generate a receipt when the checkbox is cleared', async () => {
    const onOpenChange = vi.fn();
    wrap(<RecordPaymentDialog open={true} onOpenChange={onOpenChange} invoice={mockInvoice} balance="8000.00" />);
    fireEvent.click(screen.getByRole('button', { name: 'Disable generated receipt' }));
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));

    await vi.waitFor(() => expect(mockRecordPayment).toHaveBeenCalledTimes(1));
    expect(mockGenerateReceipt).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('warns when the backend accepts the receipt request but does not deliver it', async () => {
    mockSendReceiptEmail.mockResolvedValue({
      sent: false,
      message: 'Email provider not configured',
    });
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);

    fireEvent.click(screen.getByRole('button', { name: 'Enable email receipt' }));
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));

    await vi.waitFor(() => expect(mockSendReceiptEmail).toHaveBeenCalledWith({
      paymentId: 'pay-1',
      email: 'parent@example.com',
    }));
    const { toast } = await import('sonner');
    expect(toast.warning).toHaveBeenCalledWith('Email provider not configured');
  });
  // ---------------------------------------------------------------------
  // INV-MONEY-002 wire contract. CreatePaymentDto.amount is guarded by
  // @IsExactMoney (backend/src/common/exact-money.decorator.ts), which rejects
  // a JSON number outright: the body must carry a string matching
  // ^(0|[1-9]\d*)(\.\d{1,2})?$. A number here is a production 400, so these
  // assert the TYPE on the wire, not just the value.
  // ---------------------------------------------------------------------
  it('sends amount to POST /finance/payments as an exact decimal STRING, never a JSON number', async () => {
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));

    await vi.waitFor(() => expect(mockRecordPayment).toHaveBeenCalledTimes(1));
    const payload = mockRecordPayment.mock.calls[0][0];
    expect(typeof payload.amount).toBe('string');
    expect(payload.amount).toBe('8000.00');
    expect(payload.amount).toMatch(/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/);
  });

  it('forwards the typed two-decimal amount verbatim, without a float round-trip', async () => {
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    fireEvent.click(screen.getByRole('button', { name: 'Type 3200.55' }));
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));

    await vi.waitFor(() => expect(mockRecordPayment).toHaveBeenCalledTimes(1));
    const payload = mockRecordPayment.mock.calls[0][0];
    expect(typeof payload.amount).toBe('string');
    expect(payload.amount).toBe('3200.55');
  });

  it('refuses an amount that cannot be sent exactly instead of silently rounding it', async () => {
    wrap(<RecordPaymentDialog open={true} onOpenChange={vi.fn()} invoice={mockInvoice} balance="8000.00" />);
    fireEvent.click(screen.getByRole('button', { name: 'Type 3200.555' }));
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));

    const { toast } = await import('sonner');
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Enter a payment amount with at most 2 decimal places'),
    );
    expect(mockRecordPayment).not.toHaveBeenCalled();
  });
});
