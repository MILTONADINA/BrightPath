import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MpesaPaymentStatusDisplay } from '@/components/fees/MpesaPaymentStatus';

type Status = { status: string; transaction_ref?: string };

function renderIt(paymentStatus: Status | undefined, opts: { checking?: boolean; id?: string; phone?: string } = {}) {
  return render(
    <MpesaPaymentStatusDisplay
      paymentStatus={paymentStatus}
      isCheckingStatus={opts.checking ?? false}
      lastPaymentId={opts.id ?? 'pay-1234567890abcdef'}
      phoneNumber={opts.phone ?? '254712345678'}
    />,
  );
}

describe('MpesaPaymentStatusDisplay', () => {
  it('before any status, asks the payer to check a masked phone number and shows no status panel', () => {
    renderIt(undefined);
    expect(screen.getByRole('heading', { name: 'Check Your Phone' })).toBeInTheDocument();
    expect(screen.getByText('2547****678')).toBeInTheDocument();
    expect(screen.queryByText('254712345678')).toBeNull();
    expect(screen.getByText('Waiting for M-Pesa confirmation...')).toBeInTheDocument();
    expect(screen.queryByTestId('payment-status')).toBeNull();
    expect(screen.queryByText('Payment Successful!')).toBeNull();
  });

  it('falls back to "Your phone" when no phone number is known', () => {
    renderIt(undefined, { phone: '' });
    expect(screen.getByText('Your phone')).toBeInTheDocument();
  });

  it('says it is checking while a status poll is in flight', () => {
    renderIt({ status: 'pending' }, { checking: true });
    expect(screen.getByText('Checking payment status...')).toBeInTheDocument();
    expect(screen.queryByText('Payment pending. Waiting for M-Pesa confirmation...')).toBeNull();
  });

  it('pending: shows the pending message and a status panel with the truncated payment id', () => {
    renderIt({ status: 'pending' });
    expect(screen.getByText('Payment pending. Waiting for M-Pesa confirmation...')).toBeInTheDocument();
    const panel = screen.getByTestId('payment-status');
    expect(within(panel).getByText('pending')).toBeInTheDocument();
    expect(within(panel).getByText('pay-1234...')).toBeInTheDocument();
    expect(within(panel).queryByText('Transaction:')).toBeNull();
  });

  it('completed: announces success with the transaction reference and drops the waiting prompt', () => {
    renderIt({ status: 'completed', transaction_ref: 'QKX12ABC9' });
    expect(screen.getByRole('heading', { name: 'Payment Successful!' })).toBeInTheDocument();
    expect(screen.getByText('Your invoice has been updated.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Check Your Phone' })).toBeNull();
    expect(screen.queryByText(/Waiting for M-Pesa confirmation/)).toBeNull();
    const panel = screen.getByTestId('payment-status');
    expect(within(panel).getByText('completed')).toBeInTheDocument();
    expect(within(panel).getByText('QKX12ABC9')).toBeInTheDocument();
  });

  it('failed: shows the failure heading, never success, and omits the payment id row when no id is known', () => {
    renderIt({ status: 'failed' }, { id: '' });
    expect(screen.getByRole('heading', { name: 'Payment Failed' })).toBeInTheDocument();
    expect(screen.getByText('Please check your phone and try again.')).toBeInTheDocument();
    expect(screen.queryByText('Payment Successful!')).toBeNull();
    expect(screen.queryByText(/Waiting for M-Pesa confirmation/)).toBeNull();
    const panel = screen.getByTestId('payment-status');
    expect(within(panel).getByText('failed')).toBeInTheDocument();
    expect(within(panel).queryByText('Payment ID:')).toBeNull();
  });
});
