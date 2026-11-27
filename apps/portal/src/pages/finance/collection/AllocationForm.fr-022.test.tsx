/**
 * FR-022 (BP-PAYMENT-ALLOCATE-001): the settlement screen lists the settlement
 * learner's outstanding invoices, the operator picks one, and the form
 * allocates with the declared FinanceLedgerAllocateDto — one currency and
 * explicit `lines` whose obligation_id is the picked invoice — and reports
 * only the FinanceLedgerAllocateResponseDto the route returns. A settlement
 * that is not settled offers no allocation at all.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import userEvent from '@testing-library/user-event';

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
const UGX_INVOICE = '9b8a7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d';

const invoice = (id: string, invoiceNumber: string, balance: string | null, currency: string | null) => ({
  id,
  invoice_number: invoiceNumber,
  total_amount: '6000.00',
  balance,
  currency,
  due_date: '2026-12-01T00:00:00.000Z',
  status: 'issued',
});

function wrap(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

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
};

const summary = (isSettled: boolean): SettlementSummary => ({
  settlement_id: 's1',
  state: isSettled ? 'settled' : 'indeterminate',
  is_settled: isSettled,
  currency: 'KES',
  amount: '5000.00',
  allocated: '0.00',
  returned: '0.00',
  reserved: '0.00',
  unallocated: '5000.00',
  allocation_policy: null,
});

beforeEach(() => {
  online.value = true;
  api.allocateSettlement.mockReset();
  api.listLearnerOutstandingInvoices.mockReset();
  api.listLearnerOutstandingInvoices.mockResolvedValue([
    invoice(UUID, 'INV-2026-0001', '6000.00', 'KES'),
    invoice(OTHER, 'INV-2026-0002', '1200.00', 'KES'),
  ]);
});

describe('FR-022 settlement allocation body', () => {
  it('BP-PAYMENT-ALLOCATE-001: lists the learner’s outstanding invoices and posts the picked invoice as the obligation_id', async () => {
    const result = {
      allocations: [
        {
          id: 'a1',
          settlement_id: 's1',
          obligation_id: UUID,
          kind: 'allocate' as const,
          amount: '1500.00',
          currency: 'KES',
          intent_id: 'i1',
          cause_adjustment_id: null,
          created_at: '2026-11-10T09:00:00Z',
        },
      ],
      settlement: { ...summary(true), allocated: '1500.00', unallocated: '3500.00' },
      replayed: false,
    };
    api.allocateSettlement.mockResolvedValue(result);
    const onAllocated = vi.fn();
    wrap(<AllocationForm settlement={settlement} summary={summary(true)} onAllocated={onAllocated} />);

    const picker = await screen.findByRole('radiogroup', { name: /Fee to apply to/ });
    expect(api.listLearnerOutstandingInvoices).toHaveBeenCalledWith('st1');
    const choices = within(picker).getAllByRole('radio');
    expect(choices).toHaveLength(2);
    expect(within(picker).getByLabelText(/INV-2026-0001 · Outstanding KES 6,000\.00 · Due 2026-12-01/)).toBeInTheDocument();
    expect(within(picker).getByLabelText(/INV-2026-0002 · Outstanding KES 1,200\.00/)).toBeInTheDocument();

    await userEvent.click(within(picker).getByLabelText(/INV-2026-0001/));
    await userEvent.type(screen.getByLabelText(/Amount to apply/), '1500.00');
    await userEvent.click(screen.getByRole('button', { name: 'Apply amount' }));

    expect(api.allocateSettlement).toHaveBeenCalledTimes(1);
    const [intent, settlementId, body] = api.allocateSettlement.mock.calls[0];
    expect(intent).toMatch(/^[0-9a-f-]{36}$/);
    expect(settlementId).toBe('s1');
    expect(body).toEqual({ currency: 'KES', lines: [{ obligation_id: UUID, amount: '1500.00' }] });
    expect(onAllocated).toHaveBeenCalledWith(result);
  });

  it('keeps the payment currency read-only and never derives it from input', () => {
    wrap(<AllocationForm settlement={settlement} summary={summary(true)} onAllocated={() => undefined} />);
    expect(screen.getByLabelText(/Currency/)).toHaveValue('KES');
    expect(screen.getByLabelText(/Currency/)).toHaveAttribute('readonly');
  });

  it('offers no allocation while the ledger does not report the settlement as settled', () => {
    wrap(<AllocationForm settlement={settlement} summary={summary(false)} onAllocated={() => undefined} />);
    expect(screen.getByText(/cannot be applied to a fee/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apply amount' })).toBeNull();
    expect(api.allocateSettlement).not.toHaveBeenCalled();
  });

  it('BP-PAYMENT-ALLOCATE-001: refuses an allocation with no picked fee before any request', async () => {
    wrap(<AllocationForm settlement={settlement} summary={summary(true)} onAllocated={() => undefined} />);
    await screen.findByRole('radiogroup', { name: /Fee to apply to/ });
    await userEvent.type(screen.getByLabelText(/Amount to apply/), '10.00');
    await userEvent.click(screen.getByRole('button', { name: 'Apply amount' }));
    expect(screen.getByText('Choose the fee this payment applies to.')).toBeInTheDocument();
    expect(api.allocateSettlement).not.toHaveBeenCalled();
  });

  it('BP-PAYMENT-ALLOCATE-001: an invoice in another currency is shown but cannot be picked', async () => {
    api.listLearnerOutstandingInvoices.mockResolvedValue([
      invoice(UUID, 'INV-2026-0001', '6000.00', 'KES'),
      invoice(UGX_INVOICE, 'INV-2026-0009', '900.00', 'UGX'),
    ]);
    wrap(<AllocationForm settlement={settlement} summary={summary(true)} onAllocated={() => undefined} />);
    const foreign = await screen.findByLabelText(/INV-2026-0009 · Outstanding UGX 900\.00 .*Different currency from the KES payment/);
    expect(foreign).toBeDisabled();
    expect(screen.getByLabelText(/INV-2026-0001/)).toBeEnabled();
  });

  it('BP-PAYMENT-ALLOCATE-001: a learner with no outstanding invoice is told so and offered nothing to pick', async () => {
    api.listLearnerOutstandingInvoices.mockResolvedValue([]);
    wrap(<AllocationForm settlement={settlement} summary={summary(true)} onAllocated={() => undefined} />);
    expect(await screen.findByText('No outstanding fees')).toBeInTheDocument();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });
});
