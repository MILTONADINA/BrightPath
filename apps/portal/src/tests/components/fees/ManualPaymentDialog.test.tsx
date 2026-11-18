import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('@/lib/api/financial', () => ({
  verifyReceiptUniquenessViaBackend: vi.fn().mockResolvedValue(true),
}));

// ManualPaymentDialog wires the MUTATION hook useRecordPayment (not the
// usePayments query hook), so the mock must expose mutate/isPending.
const mockRecordPayment = vi.fn();
let mockIsRecording = false;
vi.mock('@/hooks/useFees', () => ({
  useRecordPayment: () => ({
    mutate: mockRecordPayment,
    mutateAsync: mockRecordPayment,
    isPending: mockIsRecording,
  }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, variant }: any) => (
    <button onClick={onClick} disabled={disabled} type={type} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  // forwardRef so react-hook-form's register() ref attaches and value reads work
  // when the payload-mapping test fills and submits the form.
  Input: React.forwardRef(({ id, type, placeholder, step, ...props }: any, ref: any) => (
    <input ref={ref} id={id} type={type} placeholder={placeholder} step={step} {...props} />
  )),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, placeholder, rows, ...props }: any) => (
    <textarea id={id} placeholder={placeholder} rows={rows} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange && onValueChange(e.target.value)}>
        {children}
      </select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant }: any) => <div role="alert" data-variant={variant}>{children}</div>,
  AlertDescription: ({ children }: any) => <span>{children}</span>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/Cancel', () => ({ default: () => <span data-testid="cancel-icon" /> }));
vi.mock('@mui/icons-material/CheckCircle', () => ({ default: () => <span data-testid="check-circle-icon" /> }));
vi.mock('@mui/icons-material/Error', () => ({ default: () => <span data-testid="error-icon" /> }));
vi.mock('@mui/icons-material/Upload', () => ({ default: () => <span data-testid="upload-icon" /> }));

import { ManualPaymentDialog } from '@/components/fees/ManualPaymentDialog';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  invoiceId: 'inv-1',
  invoiceNumber: 'INV-2026-001',
  outstandingAmount: '7500.00',
  studentId: 'stu-9',
  currency: 'KES',
};

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('ManualPaymentDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsRecording = false;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders without crashing when open', () => {
    const { container } = wrap(<ManualPaymentDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Record Manual Payment title', () => {
    wrap(<ManualPaymentDialog {...defaultProps} />);
    expect(screen.getByText('Record Manual Payment')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    wrap(<ManualPaymentDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows invoice number in alert', () => {
    wrap(<ManualPaymentDialog {...defaultProps} />);
    expect(screen.getByText('INV-2026-001')).toBeInTheDocument();
  });

  it('shows outstanding amount in alert', () => {
    wrap(<ManualPaymentDialog {...defaultProps} />);
    expect(screen.getByText('KSh 7,500')).toBeInTheDocument();
  });

  it('shows Payment Method selector', () => {
    wrap(<ManualPaymentDialog {...defaultProps} />);
    expect(screen.getByText('Payment Method *')).toBeInTheDocument();
  });

  it('shows Amount field', () => {
    wrap(<ManualPaymentDialog {...defaultProps} />);
    expect(screen.getByText('Amount (KES) *')).toBeInTheDocument();
  });

  it('uses the invoice row currency and fails closed when the field is absent (INV-MONEY-001)', () => {
    const { rerender } = wrap(<ManualPaymentDialog {...defaultProps} currency="NGN" />);
    expect(screen.getByText('₦ 7,500')).toBeInTheDocument();
    expect(screen.getByText('Amount (NGN) *')).toBeInTheDocument();
    rerender(
      <QueryClientProvider client={makeQc()}>
        <MemoryRouter><ManualPaymentDialog {...defaultProps} currency={undefined} /></MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText('Currency unavailable')).toBeInTheDocument();
    expect(screen.getByText('Amount (currency unavailable) *')).toBeInTheDocument();
  });

  it('shows Receipt/Reference Number field', () => {
    wrap(<ManualPaymentDialog {...defaultProps} />);
    expect(screen.getByText('Receipt/Reference Number *')).toBeInTheDocument();
  });

  it('shows Payer Name field', () => {
    wrap(<ManualPaymentDialog {...defaultProps} />);
    expect(screen.getByText('Payer Name *')).toBeInTheDocument();
  });

  it('shows Transaction Date field', () => {
    wrap(<ManualPaymentDialog {...defaultProps} />);
    expect(screen.getByText('Transaction Date *')).toBeInTheDocument();
  });

  it('shows Notes field', () => {
    wrap(<ManualPaymentDialog {...defaultProps} />);
    expect(screen.getByText('Notes (Optional)')).toBeInTheDocument();
  });

  it('shows upload receipt area', () => {
    wrap(<ManualPaymentDialog {...defaultProps} />);
    expect(screen.getByText('Upload Receipt Image (Optional)')).toBeInTheDocument();
  });

  it('shows Record Payment submit button', () => {
    wrap(<ManualPaymentDialog {...defaultProps} />);
    expect(screen.getByText('Record Payment')).toBeInTheDocument();
  });

  it('shows Cancel button', () => {
    wrap(<ManualPaymentDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('calls onOpenChange when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<ManualPaymentDialog {...defaultProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows bank transfer fields when bank_transfer is selected', () => {
    wrap(<ManualPaymentDialog {...defaultProps} />);
    // Default is bank_transfer
    expect(screen.getByText('Bank Name')).toBeInTheDocument();
    expect(screen.getByText('Account Number')).toBeInTheDocument();
  });

  it('wires the Record Payment button to the record-payment mutation (not a no-op)', () => {
    // Before R74 this destructured an undefined recordPayment off the usePayments
    // QUERY hook and the submit was a silent no-op. The mutation hook is now used,
    // so the button is enabled (isPending=false) and bound to the real mutation.
    wrap(<ManualPaymentDialog {...defaultProps} />);
    const recordBtn = screen.getByRole('button', { name: 'Record Payment' });
    expect(recordBtn).not.toBeDisabled();
  });

  it('disables the Record Payment button while the mutation is pending', () => {
    mockIsRecording = true;
    wrap(<ManualPaymentDialog {...defaultProps} />);
    const recordBtn = screen.getByRole('button', { name: 'Recording...' });
    expect(recordBtn).toBeDisabled();
  });

  it('disables the Record Payment button when the invoice has no linked student', () => {
    wrap(<ManualPaymentDialog {...defaultProps} studentId={undefined} />);
    const recordBtn = screen.getByRole('button', { name: 'Record Payment' });
    expect(recordBtn).toBeDisabled();
  });

  it('does not POST (no empty student_id) and toasts when studentId is missing', async () => {
    const { toast } = await import('sonner');
    const { container } = wrap(<ManualPaymentDialog {...defaultProps} studentId={undefined} />);
    fireEvent.change(container.querySelector('#receipt_number')!, { target: { value: 'RCP-NO-STUDENT' } });
    fireEvent.change(container.querySelector('#payer_name')!, { target: { value: 'Jane Payer' } });
    // Button is disabled, but submit the form directly to prove the guard fires.
    fireEvent.submit(container.querySelector('form')!);
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'This invoice is not linked to a student; cannot record a payment.',
      ),
    );
    expect(mockRecordPayment).not.toHaveBeenCalled();
  });

  it('submits a CreatePaymentDto-shaped payload (receipt_number + payment_date + student_id)', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    const { container } = wrap(<ManualPaymentDialog {...defaultProps} />);
    // Fill the two required fields without defaults (receipt_number, payer_name).
    fireEvent.change(container.querySelector('#receipt_number')!, { target: { value: 'RCP-MANUAL-001' } });
    fireEvent.change(container.querySelector('#payer_name')!, { target: { value: 'Jane Payer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));
    await vi.waitFor(() => expect(mockRecordPayment).toHaveBeenCalledTimes(1));
    const payload = mockRecordPayment.mock.calls[0][0];
    expect(payload).toMatchObject({
      invoice_id: 'inv-1',
      student_id: 'stu-9',
      payment_method: 'bank_transfer',
      receipt_number: 'RCP-MANUAL-001',
      payment_reference: 'RCP-MANUAL-001',
    });
    // INV-TIME-001: payments.payment_date uses the tenant day, already Aug 22.
    expect(payload.payment_date).toBe('2026-08-22');
  });
  // INV-MONEY-002. CreatePaymentDto.amount is guarded by @IsExactMoney, which
  // rejects a JSON number outright, so this form must register `amount` as TEXT
  // (no `valueAsNumber`) and ship the typed string unchanged.
  it('submits amount as an exact decimal STRING, never a JSON number', async () => {
    const { container } = wrap(<ManualPaymentDialog {...defaultProps} />);
    fireEvent.change(container.querySelector('#receipt_number')!, { target: { value: 'RCP-MANUAL-002' } });
    fireEvent.change(container.querySelector('#payer_name')!, { target: { value: 'Jane Payer' } });
    fireEvent.change(container.querySelector('#amount')!, { target: { value: '3200.55' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));

    await waitFor(() => expect(mockRecordPayment).toHaveBeenCalledTimes(1));
    const payload = mockRecordPayment.mock.calls[0][0];
    expect(typeof payload.amount).toBe('string');
    expect(payload.amount).toBe('3200.55');
  });

  it('pre-fills the outstanding balance as an exact decimal string', async () => {
    const { container } = wrap(<ManualPaymentDialog {...defaultProps} />);
    fireEvent.change(container.querySelector('#receipt_number')!, { target: { value: 'RCP-MANUAL-003' } });
    fireEvent.change(container.querySelector('#payer_name')!, { target: { value: 'Jane Payer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));

    await waitFor(() => expect(mockRecordPayment).toHaveBeenCalledTimes(1));
    expect(mockRecordPayment.mock.calls[0][0].amount).toBe('7500.00');
  });

  // manualPaymentSchema refuses a third decimal, so nothing reaches the wire.
  // The backend would have answered 400 (@IsExactMoney) and, worse, a client
  // that "helpfully" rounded would have posted a different amount than the one
  // the clerk read off the bank slip.
  it('blocks a third decimal at the schema instead of rounding it onto the wire', async () => {
    const { container } = wrap(<ManualPaymentDialog {...defaultProps} />);
    fireEvent.change(container.querySelector('#receipt_number')!, { target: { value: 'RCP-MANUAL-004' } });
    fireEvent.change(container.querySelector('#payer_name')!, { target: { value: 'Jane Payer' } });
    fireEvent.change(container.querySelector('#amount')!, { target: { value: '3200.555' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mockRecordPayment).not.toHaveBeenCalled();
  });

  // The same field one decimal shorter DOES submit — proving the test above
  // fails on the third decimal and not on some unrelated required field.
  it('accepts the same amount at two decimals, so the block above is the decimal rule', async () => {
    const { container } = wrap(<ManualPaymentDialog {...defaultProps} />);
    fireEvent.change(container.querySelector('#receipt_number')!, { target: { value: 'RCP-MANUAL-005' } });
    fireEvent.change(container.querySelector('#payer_name')!, { target: { value: 'Jane Payer' } });
    fireEvent.change(container.querySelector('#amount')!, { target: { value: '3200.55' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));

    await waitFor(() => expect(mockRecordPayment).toHaveBeenCalledTimes(1));
    expect(mockRecordPayment.mock.calls[0][0].amount).toBe('3200.55');
  });
});
