/**
 * FR-022 (BP-PAYMENT-ALLOCATE-001): the settlement screen allocates with the
 * declared FinanceLedgerAllocateDto — one currency and explicit `lines` — and
 * reports only the FinanceLedgerAllocateResponseDto the route returns. A
 * settlement that is not settled offers no allocation at all.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const online = { value: true };
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const api = vi.hoisted(() => ({
  allocateSettlement: vi.fn(),
}));
vi.mock('./collection-api', () => api);

import { AllocationForm } from './AllocationForm';
import type { Settlement, SettlementSummary } from './collection-types';

const UUID = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';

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
});

describe('FR-022 settlement allocation body', () => {
  it('sends one currency with the actor’s explicit line and reports the ledger summary', async () => {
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
    render(<AllocationForm settlement={settlement} summary={summary(true)} onAllocated={onAllocated} />);

    await userEvent.type(screen.getByLabelText(/Fee \(obligation UUID\)/), UUID);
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
    render(<AllocationForm settlement={settlement} summary={summary(true)} onAllocated={() => undefined} />);
    expect(screen.getByLabelText(/Currency/)).toHaveValue('KES');
    expect(screen.getByLabelText(/Currency/)).toHaveAttribute('readonly');
  });

  it('offers no allocation while the ledger does not report the settlement as settled', () => {
    render(<AllocationForm settlement={settlement} summary={summary(false)} onAllocated={() => undefined} />);
    expect(screen.getByText(/cannot be applied to a fee/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apply amount' })).toBeNull();
    expect(api.allocateSettlement).not.toHaveBeenCalled();
  });

  it('refuses a non-UUID obligation id before any request', async () => {
    render(<AllocationForm settlement={settlement} summary={summary(true)} onAllocated={() => undefined} />);
    await userEvent.type(screen.getByLabelText(/Fee \(obligation UUID\)/), 'not-a-uuid');
    await userEvent.type(screen.getByLabelText(/Amount to apply/), '10.00');
    await userEvent.click(screen.getByRole('button', { name: 'Apply amount' }));
    expect(screen.getByText('Enter the fee as a UUID.')).toBeInTheDocument();
    expect(api.allocateSettlement).not.toHaveBeenCalled();
  });
});
