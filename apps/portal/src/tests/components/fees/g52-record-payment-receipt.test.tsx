/**
 * PREFLIGHT G5.2 (checklist Gate 5: "'Saved' requires a server receipt;
 * local-only intent states its device-loss/RPO and revocation boundary") for
 * the finance payment record (POST /finance/payments through the invoice's
 * Record Payment dialog), the same three assertions the attendance commit and
 * the grade draft carry (`g52-commit-receipt.test.tsx`):
 *
 * - nothing reads as recorded before the server's 2xx receipt;
 * - a dropped network (no response) and a 5xx are "not confirmed", never a
 *   success, and the retry reuses the same payment reference (the backend's
 *   idempotent identity), so it cannot record twice; a 4xx refusal is
 *   different: nothing was recorded and the dialog says so;
 * - the dialog says what was typed lives only on this page, and a same-tab
 *   reload honestly comes back without it.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const toastApi = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
}));
const recordPayment = vi.hoisted(() => vi.fn());

vi.mock('sonner', () => ({ toast: toastApi }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }),
}));
vi.mock('@/hooks/useFees', () => ({
  useRecordPayment: () => ({ mutateAsync: recordPayment, isPending: false }),
  useSendReceiptEmail: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useGenerateReceiptPDF: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/useSMS', () => ({ useSMS: () => ({ sendSMSAsync: vi.fn() }) }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));
vi.mock('@/lib/api/financial', () => ({ fetchInvoiceStudentProfile: vi.fn() }));
vi.mock('@/components/fees/RecordPaymentForm', () => ({
  RecordPaymentForm: () => <div data-testid="record-payment-form" />,
}));
vi.mock('@/components/fees/ReceiptOptions', () => ({
  ReceiptOptions: () => <div data-testid="receipt-options" />,
}));

import { RecordPaymentDialog } from '@/components/fees/RecordPaymentDialog';

const invoice = {
  id: 'inv-1',
  invoice_number: 'INV-2026-001',
  student_id: 'stu-1',
  term_id: 'term-1',
  total_amount: '10000.00',
  paid_amount: '2000.00',
  currency: 'KES',
  status: 'partial' as const,
  due_date: '2026-12-31',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  created_by: null,
  notes: null,
  last_reminder_sent_at: null,
  reminder_count: 0,
};

const networkDrop = () => Object.assign(new Error('Network Error'), { isAxiosError: true });
const badGateway = () =>
  Object.assign(new Error('Request failed with status code 502'), {
    isAxiosError: true,
    response: { status: 502, data: { error: { code: 'UPSTREAM', message: 'bad gateway' } } },
  });
const refusal = () =>
  Object.assign(new Error('Request failed with status code 422'), {
    isAxiosError: true,
    response: { status: 422, data: { error: { code: 'PAYMENT.INVALID', message: 'refused' } } },
  });

const renderDialog = () =>
  render(<RecordPaymentDialog open onOpenChange={vi.fn()} invoice={invoice} balance="8000.00" />);
const submit = () => fireEvent.click(screen.getByRole('button', { name: /^(Record Payment|Recording)/ }));

describe('G5.2 finance payment record: recorded only with a server receipt', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows nothing recorded while the request awaits its 2xx, then the server receipt', async () => {
    let answer: (value: { id: string }) => void = () => undefined;
    recordPayment.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    renderDialog();
    submit();

    expect(await screen.findByTestId('payment-pending')).toHaveTextContent(
      'Not recorded until the server confirms it.',
    );
    expect(toastApi.success).not.toHaveBeenCalledWith('Payment recorded');

    await act(async () => answer({ id: 'pay-1' }));
    expect(toastApi.success).toHaveBeenCalledWith('Payment recorded');
    expect(screen.queryByTestId('payment-pending')).toBeNull();
  });

  it.each([
    ['a network drop (no response)', networkDrop],
    ['a 5xx answer', badGateway],
  ])('leaves %s not confirmed, never recorded, and retries the same reference', async (_name, failure) => {
    recordPayment.mockRejectedValueOnce(failure()).mockResolvedValueOnce({ id: 'pay-1' });
    renderDialog();
    submit();

    expect(await screen.findByTestId('payment-unconfirmed')).toHaveTextContent(
      'Not confirmed yet: this payment may or may not have been recorded.',
    );
    expect(toastApi.success).not.toHaveBeenCalled();
    expect(screen.getByTestId('payment-unsaved-notice')).toBeInTheDocument();

    submit();
    await vi.waitFor(() => expect(toastApi.success).toHaveBeenCalledWith('Payment recorded'));
    const references = recordPayment.mock.calls.map(([body]) => body.payment_reference);
    expect(references).toHaveLength(2);
    expect(references[0]).toBe(references[1]);
  });

  it('says a 4xx refusal recorded nothing, not that it is unconfirmed', async () => {
    recordPayment.mockRejectedValueOnce(refusal());
    renderDialog();
    submit();

    await vi.waitFor(() =>
      expect(toastApi.error).toHaveBeenCalledWith('Failed to record payment: Request failed with status code 422'),
    );
    expect(screen.queryByTestId('payment-unconfirmed')).toBeNull();
    expect(screen.queryByTestId('payment-pending')).toBeNull();
    expect(toastApi.success).not.toHaveBeenCalled();
  });

  it('says typed payment details are page-local; a same-tab reload comes back without them', async () => {
    recordPayment.mockRejectedValueOnce(networkDrop());
    const first = renderDialog();
    expect(screen.getByTestId('payment-unsaved-notice')).toHaveTextContent(
      'Not recorded yet: what you typed here is only on this page. Closing or reloading this tab, or losing this device, loses it.',
    );
    submit();
    await screen.findByTestId('payment-unconfirmed');

    first.unmount(); // the tab reloads
    renderDialog();
    expect(screen.queryByTestId('payment-unconfirmed')).toBeNull();
    expect(screen.queryByTestId('payment-pending')).toBeNull();
    expect(toastApi.success).not.toHaveBeenCalled();
  });
});
