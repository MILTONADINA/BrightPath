/**
 * Behaviour tests for PaymentReversalDialog (BP-PAYMENT-REVERSAL-001 preparer).
 *
 * The API module is mocked. The dialog must refuse blank or over-long reasons,
 * send the trimmed reason with the payment-bound token, reuse that token on
 * retry, and mint a new token when the reason changes.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const mockRequest = vi.fn();

vi.mock('@/lib/api/financial/payment-reversals', () => ({
  requestPaymentReversal: (...args: unknown[]) => mockRequest(...args),
}));

import { PaymentReversalDialog } from '@/components/finance/PaymentReversalDialog';

const PAYMENT_ID = '33333333-3333-4333-8333-333333333333';

function renderDialog() {
  return render(
    <PaymentReversalDialog
      paymentId={PAYMENT_ID}
      amount="1234.56"
      currency="KES"
      open
      onClose={vi.fn()}
    />,
  );
}

function submitButton() {
  return screen.getByRole('button', { name: 'Request reversal' });
}

describe('PaymentReversalDialog', () => {
  beforeEach(() => {
    mockRequest.mockReset();
  });

  it('keeps the request disabled for a blank reason', () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: '   ' } });
    expect(submitButton()).toBeDisabled();
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('refuses a reason over 500 characters', () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText(/Reason/), {
      target: { value: 'x'.repeat(501) },
    });
    expect(submitButton()).toBeDisabled();
  });

  it('sends the trimmed reason and shows the requested status', async () => {
    mockRequest.mockResolvedValue({ id: 'r1', status: 'requested' });
    renderDialog();
    fireEvent.change(screen.getByLabelText(/Reason/), {
      target: { value: '  Cheque returned unpaid  ' },
    });
    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(screen.getByText(/Reversal requested/)).toBeInTheDocument(),
    );
    expect(mockRequest).toHaveBeenCalledTimes(1);
    const [paymentId, reason, token] = mockRequest.mock.calls[0];
    expect(paymentId).toBe(PAYMENT_ID);
    expect(reason).toBe('Cheque returned unpaid');
    expect(typeof token).toBe('string');
    expect(token.length).toBeGreaterThanOrEqual(8);
  });

  it('retries a failed request with the same token', async () => {
    mockRequest.mockRejectedValueOnce(new Error('network'));
    mockRequest.mockResolvedValueOnce({ id: 'r1', status: 'requested' });
    renderDialog();
    fireEvent.change(screen.getByLabelText(/Reason/), {
      target: { value: 'Mis-recorded payment' },
    });

    fireEvent.click(submitButton());
    await waitFor(() =>
      expect(screen.getByText(/could not be requested/)).toBeInTheDocument(),
    );

    fireEvent.click(submitButton());
    await waitFor(() =>
      expect(screen.getByText(/Reversal requested/)).toBeInTheDocument(),
    );
    expect(mockRequest).toHaveBeenCalledTimes(2);
    expect(mockRequest.mock.calls[1][2]).toBe(mockRequest.mock.calls[0][2]);
  });

  it('mints a new token when the reason changes after a failure', async () => {
    mockRequest.mockRejectedValueOnce(new Error('network'));
    mockRequest.mockResolvedValueOnce({ id: 'r2', status: 'requested' });
    renderDialog();
    const field = screen.getByLabelText(/Reason/);
    fireEvent.change(field, { target: { value: 'First reason' } });
    fireEvent.click(submitButton());
    await waitFor(() =>
      expect(screen.getByText(/could not be requested/)).toBeInTheDocument(),
    );

    fireEvent.change(field, { target: { value: 'Second reason' } });
    fireEvent.click(submitButton());
    await waitFor(() =>
      expect(screen.getByText(/Reversal requested/)).toBeInTheDocument(),
    );
    expect(mockRequest.mock.calls[1][1]).toBe('Second reason');
    expect(mockRequest.mock.calls[1][2]).not.toBe(mockRequest.mock.calls[0][2]);
  });
});
