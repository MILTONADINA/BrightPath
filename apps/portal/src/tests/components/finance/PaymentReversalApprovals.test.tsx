/**
 * Behaviour tests for PaymentReversalApprovals (BP-PAYMENT-REVERSAL-001 approver).
 *
 * The API module is mocked. The screen must show each amount in its own
 * currency beside the invoice currency, never total across currencies, block
 * approval when the currencies differ, and require a reason to reject.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const mockList = vi.fn();
const mockApprove = vi.fn();
const mockReject = vi.fn();

vi.mock('@/lib/api/financial/payment-reversals', () => ({
  listPendingPaymentReversals: (...args: unknown[]) => mockList(...args),
  approvePaymentReversal: (...args: unknown[]) => mockApprove(...args),
  rejectPaymentReversal: (...args: unknown[]) => mockReject(...args),
}));

import { PaymentReversalApprovals } from '@/components/finance/PaymentReversalApprovals';

const KES_ROW = {
  id: 'r-kes',
  payment_id: 'p-kes',
  amount: '1234.56',
  currency: 'KES',
  payment_method: 'cheque',
  reason: 'Cheque returned unpaid',
  status: 'requested',
  requested_by: 'preparer',
  decided_by: null,
  decision_note: null,
  invoice_id: 'inv-kes',
  invoice_currency: 'KES',
  created_at: '2026-11-09T10:00:00Z',
};

const MISMATCH_ROW = {
  ...KES_ROW,
  id: 'r-mismatch',
  amount: '75.00',
  currency: 'USD',
  invoice_currency: 'KES',
  reason: 'Wrong currency',
};

function page(items: unknown[], total = items.length) {
  return { items, total, limit: 25, offset: 0 };
}

describe('PaymentReversalApprovals', () => {
  beforeEach(() => {
    mockList.mockReset();
    mockApprove.mockReset();
    mockReject.mockReset();
    mockList.mockResolvedValue(page([KES_ROW, MISMATCH_ROW]));
    mockApprove.mockResolvedValue({ id: 'r-kes', status: 'applied' });
    mockReject.mockResolvedValue({ id: 'r-kes', status: 'rejected' });
  });

  it('lists requests with each amount in its currency and the invoice currency', async () => {
    render(<PaymentReversalApprovals />);
    expect(await screen.findByText('1234.56 KES')).toBeTruthy();
    expect(screen.getByText('75.00 USD')).toBeTruthy();
    expect(screen.getByText('1–2 of 2 requests')).toBeTruthy();
  });

  it('never shows a money total across currencies', async () => {
    render(<PaymentReversalApprovals />);
    await screen.findByText('1234.56 KES');
    expect(screen.queryByText(/^Total\b/i)).toBeNull();
    expect(screen.queryByText(/1309\.56/)).toBeNull();
  });

  it('blocks approval when the invoice currency differs from the reversal currency', async () => {
    render(<PaymentReversalApprovals />);
    await screen.findByText('75.00 USD');
    const mismatchRow = screen.getByText('75.00 USD').closest('tr');
    expect(mismatchRow).not.toBeNull();
    const approve = within(mismatchRow as HTMLElement).getByRole('button', {
      name: 'Approve',
    });
    expect((approve as HTMLButtonElement).disabled).toBe(true);
    expect(within(mismatchRow as HTMLElement).getByText('Currency mismatch')).toBeTruthy();
  });

  it('approves a same-currency request and reloads the queue', async () => {
    render(<PaymentReversalApprovals />);
    await screen.findByText('1234.56 KES');
    const row = screen.getByText('1234.56 KES').closest('tr') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(mockApprove).toHaveBeenCalledWith('r-kes'));
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(2));
  });

  it('requires a reason before a request can be rejected, then sends the trimmed reason', async () => {
    render(<PaymentReversalApprovals />);
    await screen.findByText('1234.56 KES');
    const row = screen.getByText('1234.56 KES').closest('tr') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Reject' }));

    const dialog = await screen.findByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: 'Reject request' });
    expect((submit as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(within(dialog).getByLabelText(/Reason/), {
      target: { value: '   ' },
    });
    expect((submit as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(within(dialog).getByLabelText(/Reason/), {
      target: { value: '  Cheque was re-presented  ' },
    });
    fireEvent.click(submit);
    await waitFor(() =>
      expect(mockReject).toHaveBeenCalledWith('r-kes', 'Cheque was re-presented'),
    );
  });

  it('shows an error and keeps the queue when the list cannot load', async () => {
    mockList.mockRejectedValueOnce(new Error('network'));
    render(<PaymentReversalApprovals />);
    expect(
      await screen.findByText(
        'Pending reversal requests could not be loaded. Try again.',
      ),
    ).toBeTruthy();
  });
});
