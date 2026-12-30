/**
 * PREFLIGHT G5.2 (checklist Gate 5: "'Saved' requires a server receipt;
 * local-only intent states its device-loss/RPO and revocation boundary") for
 * the invoice's manual settlement entry (BP-FIN-MANUAL-SETTLEMENT-001, the
 * ManualPaymentDialog path), the same three assertions the attendance commit
 * carries in `tests/pages/attendance/g52-commit-receipt.test.tsx`:
 *
 * - nothing reads as recorded before the server's 2xx receipt;
 * - a dropped network (no response) and a 5xx are "not confirmed", never a
 *   success, and the retry sends the same payment reference (the receipt
 *   number), so it cannot record twice;
 * - the dialog says what was typed lives only on this page.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const toastApi = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const mutate = vi.hoisted(() => vi.fn());

vi.mock('sonner', () => ({ toast: toastApi }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }),
}));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));
vi.mock('@/lib/api/financial', () => ({
  verifyReceiptUniquenessViaBackend: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/hooks/useFees', () => ({
  useRecordPayment: () => ({ mutate, mutateAsync: mutate, isPending: false }),
}));

import { ManualPaymentDialog } from '@/components/fees/ManualPaymentDialog';

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  invoiceId: 'inv-1',
  invoiceNumber: 'INV-2026-001',
  outstandingAmount: '7500.00',
  studentId: 'stu-9',
  currency: 'KES',
};

const SAVED_WORDING = /payment recorded successfully/i;
const UNSAVED_WORDING =
  'Not recorded yet: what you typed here is only on this page. Closing or reloading this tab, or losing this device, loses it.';

const networkDrop = () => Object.assign(new Error('Network Error'), { isAxiosError: true });
const serverError = () =>
  Object.assign(new Error('bad gateway'), {
    isAxiosError: true,
    response: { status: 502, data: { error: { code: 'UPSTREAM', message: 'bad gateway' } } },
  });

function renderDialog(props = defaultProps) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ManualPaymentDialog {...props} />
    </QueryClientProvider>,
  );
}

function fillAndSubmit(receipt: string) {
  fireEvent.change(document.querySelector('#receipt_number')!, { target: { value: receipt } });
  fireEvent.change(document.querySelector('#payer_name')!, { target: { value: 'Jane Payer' } });
  fireEvent.click(document.querySelector('button[type="submit"]')!);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('G5.2 manual settlement: recorded only with a server receipt', () => {
  it('shows no recorded state while the payment awaits its 2xx, then the server receipt', async () => {
    const onOpenChange = vi.fn();
    mutate.mockImplementation(() => undefined);
    renderDialog({ ...defaultProps, onOpenChange });
    fillAndSubmit('RCP-G52-001');

    expect(await screen.findByTestId('payment-pending')).toHaveTextContent('Not recorded until the server confirms it.');
    expect(toastApi.success).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();

    const [, options] = mutate.mock.calls[0];
    options.onSuccess({ id: 'pay-1' });
    await waitFor(() => expect(toastApi.success).toHaveBeenCalledWith('Payment recorded successfully'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByTestId('payment-pending')).toBeNull();
  });

  it.each([
    ['a network drop (no response)', networkDrop],
    ['a 5xx answer', serverError],
  ])('leaves %s not confirmed, never recorded, and retries with the same reference', async (_name, failure) => {
    const onOpenChange = vi.fn();
    mutate.mockImplementation((_input, options) => options.onError(failure()));
    renderDialog({ ...defaultProps, onOpenChange });
    fillAndSubmit('RCP-G52-002');

    expect(await screen.findByTestId('payment-unconfirmed')).toHaveTextContent('Not confirmed yet');
    expect(toastApi.error).toHaveBeenCalledWith(expect.stringContaining('Payment not confirmed'));
    expect(toastApi.success).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.queryByText(SAVED_WORDING)).toBeNull();

    mutate.mockImplementation((_input, options) => options.onSuccess({ id: 'pay-2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Record Payment' }));
    await waitFor(() => expect(toastApi.success).toHaveBeenCalledWith('Payment recorded successfully'));
    expect(mutate).toHaveBeenCalledTimes(2);
    expect(mutate.mock.calls[1][0].payment_reference).toBe(mutate.mock.calls[0][0].payment_reference);
    expect(mutate.mock.calls[1][0].receipt_number).toBe('RCP-G52-002');
  });

  it('says typed input is only on this page; a remount comes back without it', async () => {
    mutate.mockImplementation((_input, options) => options.onError(networkDrop()));
    const first = renderDialog();
    expect(screen.getByTestId('payment-unsaved-notice')).toHaveTextContent(UNSAVED_WORDING);
    fillAndSubmit('RCP-G52-003');
    await screen.findByTestId('payment-unconfirmed');

    first.unmount(); // the tab reloads
    renderDialog();
    expect(document.querySelector('#receipt_number')).toHaveValue('');
    expect(screen.queryByTestId('payment-unconfirmed')).toBeNull();
    expect(screen.queryByText(SAVED_WORDING)).toBeNull();
  });
});
