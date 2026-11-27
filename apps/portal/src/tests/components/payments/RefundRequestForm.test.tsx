/**
 * FR-029 / BP-PAYMENT-REFUND-001 refund request form.
 *
 * The form must carry the destination the request needs (cash custody evidence
 * or a bank reference) and the exact amount, and it must render the disabled
 * refund operation as a clear message — never crash, never offer a Stripe
 * refund action.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const refundState = vi.hoisted(() => ({
  mutate: vi.fn(),
  isPending: false,
  isSuccess: false,
  data: undefined as unknown,
  error: null as unknown,
}));

vi.mock('@/hooks/queries/usePayments', () => ({
  useRefundPayment: () => refundState,
}));

import { RefundRequestForm } from '@/components/payments/RefundRequestForm';

const PAYMENT_ID = '33333333-3333-4333-8333-333333333333';

beforeEach(() => {
  refundState.mutate = vi.fn();
  refundState.isPending = false;
  refundState.isSuccess = false;
  refundState.data = undefined;
  refundState.error = null;
});

describe('RefundRequestForm (FR-029)', () => {
  it('offers the closed cash | bank destination and names the provider refund as unavailable', () => {
    render(<RefundRequestForm />);
    expect(screen.getByRole('radiogroup', { name: 'Refund destination' })).toBeInTheDocument();
    expect(screen.getByLabelText('Cash payout')).toBeInTheDocument();
    expect(screen.getByLabelText('Bank transfer')).toBeInTheDocument();
    expect(screen.getByText(/Stripe\/card refunds are not available/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /stripe/i })).not.toBeInTheDocument();
  });

  it('refuses an incomplete cash request and says what is missing', async () => {
    const user = userEvent.setup();
    render(<RefundRequestForm />);
    await user.click(screen.getByRole('button', { name: 'Request refund' }));

    expect(refundState.mutate).not.toHaveBeenCalled();
    expect(await screen.findByText('Enter the payment ID (UUID) of the payment being refunded.')).toBeInTheDocument();
    expect(screen.getByText('A cash refund needs the custody evidence reference for the payout.')).toBeInTheDocument();
    expect(screen.queryByText('A bank refund needs the destination reference.')).not.toBeInTheDocument();
  });

  it('requires a bank destination reference when the bank destination is chosen', async () => {
    const user = userEvent.setup();
    render(<RefundRequestForm />);
    await user.click(screen.getByLabelText('Bank transfer'));
    expect(screen.queryByLabelText(/^Cash custody evidence reference/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Bank destination reference/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Request refund' }));
    expect(refundState.mutate).not.toHaveBeenCalled();
    expect(await screen.findByText('A bank refund needs the destination reference.')).toBeInTheDocument();
    expect(screen.queryByText('A cash refund needs the custody evidence reference for the payout.')).not.toBeInTheDocument();
  });

  it('submits one exact cash refund with a stable operation id', async () => {
    const user = userEvent.setup();
    render(<RefundRequestForm />);
    await user.type(screen.getByLabelText(/^Payment ID/), PAYMENT_ID);
    await user.type(screen.getByLabelText(/^Refund amount/), '150.50');
    await user.type(screen.getByLabelText(/^Reason for the refund/), 'Cancelled enrolment');
    await user.type(screen.getByLabelText(/^Cash custody evidence reference/), 'CUSTODY-2026-001');
    await user.click(screen.getByRole('button', { name: 'Request refund' }));

    expect(refundState.mutate).toHaveBeenCalledTimes(1);
    expect(refundState.mutate.mock.calls[0][0]).toEqual({
      paymentId: PAYMENT_ID,
      reason: 'Cancelled enrolment',
      destinationKind: 'cash',
      custodyEvidenceRef: 'CUSTODY-2026-001',
      operationId: expect.stringMatching(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      ),
      amount: '150.50',
    });
  });

  it('renders a 404 RELEASE.OPERATION.DISABLED as a clear not-available message, not a crash', () => {
    refundState.error = {
      response: {
        status: 404,
        data: { success: false, data: null, error: { code: 'RELEASE.OPERATION.DISABLED' } },
      },
    };
    render(<RefundRequestForm />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(
      'Refunds are not available yet: the ledger refund operation is disabled in this release.',
    );
    expect(screen.getByRole('button', { name: 'Request refund' })).toBeEnabled();
  });

  it('reports the applied status honestly and never as a payment', () => {
    refundState.isSuccess = true;
    refundState.data = {
      id: '11111111-1111-4111-8111-111111111111',
      kind: 'refund',
      origin: 'manual',
      settlement_id: '22222222-2222-4222-8222-222222222222',
      student_id: '44444444-4444-4444-8444-444444444444',
      amount: '150.50',
      currency: 'KES',
      status: 'applied',
      destination_kind: 'cash',
      destination_ref: null,
      custody_evidence_ref: 'CUSTODY-2026-001',
      requested_by: '55555555-5555-4555-8555-555555555555',
      approved_by: '66666666-6666-4666-8666-666666666666',
      version: 2,
      is_payment: false,
    };
    render(<RefundRequestForm />);
    expect(screen.getByRole('status')).toHaveTextContent('Refund applied for 150.50 KES.');
    expect(screen.getByRole('status')).toHaveTextContent('It is not a payment');
  });
});
