/**
 * PREFLIGHT G5.2 (checklist Gate 5: "'Saved' requires a server receipt;
 * local-only intent states its device-loss/RPO and revocation boundary") for
 * the settlement allocation form (BP-PAYMENT-ALLOCATE-001), the same three
 * assertions the attendance commit carries in `tests/pages/attendance/g52-commit-receipt.test.tsx`:
 *
 * - nothing reads as applied before the server's 2xx receipt;
 * - a dropped network (no response) and a 5xx are "Not confirmed yet", never
 *   applied, and the retry reuses the same intent id;
 * - typed input is labelled as page-local, and a remount comes back empty.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const online = { value: true };
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const api = vi.hoisted(() => ({
  allocateSettlement: vi.fn(),
  listLearnerOutstandingInvoices: vi.fn(),
}));
vi.mock('./collection-api', () => api);

import { AllocationForm } from './AllocationForm';
import type { Settlement, SettlementSummary } from './collection-types';

const UUID = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';
const OTHER = '7a2b3c4d-5e6f-4a1b-8c9d-0e1f2a3b4c5d';

const invoice = (id: string, invoiceNumber: string, balance: string) => ({
  id,
  invoice_number: invoiceNumber,
  total_amount: '6000.00',
  balance,
  currency: 'KES',
  due_date: '2026-12-01T00:00:00.000Z',
  status: 'issued',
});

const settlement: Settlement = {
  id: 's1',
  kind: 'cash',
  reference_namespace: 'cash_receipt',
  reference: 'RCPT-0001',
  student_id: 'st1',
  payer_ref: 'payer-1',
  captured_on: '2026-11-10',
  money: { amount: '5000.00', amount_minor: '500000', currency: 'KES', exponent: 2 },
  proposed_obligation_id: null,
  unallocated: { amount: '5000.00', amount_minor: '500000', currency: 'KES', exponent: 2 },
  intent_id: 'i0',
  replayed: false,
  created_at: '2026-11-10T08:00:00Z',
} as Settlement;

const summary: SettlementSummary = {
  settlement_id: 's1',
  state: 'settled',
  is_settled: true,
  currency: 'KES',
  amount: '5000.00',
  allocated: '0.00',
  returned: '0.00',
  reserved: '0.00',
  unallocated: '5000.00',
  allocation_policy: null,
} as SettlementSummary;

const applied = {
  allocations: [{ id: 'a1', settlement_id: 's1', obligation_id: UUID, kind: 'allocate', amount: '1500.00', currency: 'KES' }],
  settlement: { ...summary, allocated: '1500.00', unallocated: '3500.00' },
  replayed: false,
};

const networkDrop = () => Object.assign(new Error('Network Error'), { isAxiosError: true });
const serverError = () =>
  Object.assign(new Error('bad gateway'), {
    isAxiosError: true,
    response: { status: 502, data: { error: { code: 'UPSTREAM', message: 'bad gateway' } } },
  });

function wrap(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  online.value = true;
  api.allocateSettlement.mockReset();
  api.listLearnerOutstandingInvoices.mockReset();
  api.listLearnerOutstandingInvoices.mockResolvedValue([
    invoice(UUID, 'INV-2026-0001', '6000.00'),
    invoice(OTHER, 'INV-2026-0002', '1200.00'),
  ]);
});

async function pickAndApply(amount: string) {
  const picker = await screen.findByRole('radiogroup', { name: /Fee to apply to/ });
  await userEvent.click(within(picker).getByLabelText(/INV-2026-0001/));
  await userEvent.type(screen.getByLabelText(/Amount to apply/), amount);
  await userEvent.click(screen.getByRole('button', { name: 'Apply amount' }));
}

describe('G5.2 settlement allocation: applied only with a server receipt', () => {
  it('shows no applied state while the allocation awaits its 2xx, then the server receipt', async () => {
    let answer: (value: typeof applied) => void = () => undefined;
    api.allocateSettlement.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    const onAllocated = vi.fn();
    wrap(<AllocationForm settlement={settlement} summary={summary} onAllocated={onAllocated} />);
    await pickAndApply('1500.00');

    expect(await screen.findByTestId('collection-pending')).toHaveTextContent('Waiting for the server to confirm. Nothing counts as done until it does.');
    expect(screen.getByRole('button', { name: 'Applying…' })).toBeDisabled();
    expect(onAllocated).not.toHaveBeenCalled();

    await act(async () => answer(applied));
    expect(onAllocated).toHaveBeenCalledWith(applied);
    expect(screen.queryByTestId('collection-pending')).toBeNull();
  });

  it.each([
    ['a network drop (no response)', networkDrop],
    ['a 5xx answer', serverError],
  ])('leaves %s not confirmed, never applied, and retries the same intent', async (_name, failure) => {
    api.allocateSettlement.mockRejectedValueOnce(failure()).mockResolvedValueOnce(applied);
    const onAllocated = vi.fn();
    wrap(<AllocationForm settlement={settlement} summary={summary} onAllocated={onAllocated} />);
    await pickAndApply('1500.00');

    expect(await screen.findByText('Not confirmed yet')).toBeInTheDocument();
    expect(onAllocated).not.toHaveBeenCalled();
    expect(screen.getByTestId('collection-unsaved-notice')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Check again' }));
    await waitFor(() => expect(onAllocated).toHaveBeenCalledWith(applied));
    expect(api.allocateSettlement).toHaveBeenCalledTimes(2);
    expect(api.allocateSettlement.mock.calls[1][0]).toBe(api.allocateSettlement.mock.calls[0][0]);
  });

  it('says typed input is only on this page; a remount comes back without it', async () => {
    api.allocateSettlement.mockRejectedValueOnce(networkDrop());
    const first = wrap(<AllocationForm settlement={settlement} summary={summary} onAllocated={vi.fn()} />);
    expect(await screen.findByTestId('collection-unsaved-notice')).toHaveTextContent(
      'Not yet confirmed: what you typed here is only on this page. Closing or reloading this tab, or losing this device, loses it.',
    );
    await pickAndApply('1500.00');
    await screen.findByText('Not confirmed yet');

    first.unmount(); // the tab reloads
    wrap(<AllocationForm settlement={settlement} summary={summary} onAllocated={vi.fn()} />);
    expect(await screen.findByLabelText(/Amount to apply/)).toHaveValue('');
    expect(screen.queryByText('Not confirmed yet')).toBeNull();
  });
});
