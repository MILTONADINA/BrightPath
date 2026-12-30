import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/components/fees/PaymentHistoryCard', () => ({
  PaymentHistoryCard: ({ invoiceId }: { invoiceId: string }) => <div data-testid="payment-history">history:{invoiceId}</div>,
}));

import { InvoicePaymentSummary } from '@/pages/InvoicePaymentSummary';

function amountAfter(label: string): HTMLElement {
  const next = screen.getByText(label).nextElementSibling;
  if (!(next instanceof HTMLElement)) throw new Error(`no amount after ${label}`);
  return next;
}

describe('InvoicePaymentSummary', () => {
  it('shows total, paid and balance in the invoice currency and loads that invoice’s payment history', () => {
    render(<InvoicePaymentSummary invoiceId="inv-1" totalAmount="10000.00" paidAmount="2500.50" balance="7499.50" currency="KES" />);
    expect(screen.getByText('Payment Summary')).toBeInTheDocument();
    expect(amountAfter('Total Amount')).toHaveTextContent('KSh 10,000');
    expect(amountAfter('Amount Paid')).toHaveTextContent('KSh 2,500.5');
    expect(amountAfter('Balance Due')).toHaveTextContent('KSh 7,499.5');
    expect(screen.getByTestId('payment-history')).toHaveTextContent('history:inv-1');
  });

  it('colours an outstanding balance as an error and a settled balance as success', () => {
    const { unmount } = render(<InvoicePaymentSummary invoiceId="inv-1" totalAmount="5000.00" paidAmount="0.00" balance="0.01" currency="KES" />);
    expect(amountAfter('Balance Due')).toHaveStyle({ color: 'rgb(211, 47, 47)' });
    unmount();
    render(<InvoicePaymentSummary invoiceId="inv-2" totalAmount="5000.00" paidAmount="5000.00" balance="0.00" currency="KES" />);
    expect(amountAfter('Balance Due')).toHaveTextContent('KSh 0');
    expect(amountAfter('Balance Due')).toHaveStyle({ color: 'rgb(46, 125, 50)' });
  });

  it('says the amount is unavailable instead of showing zero when a stored amount is unreadable', () => {
    render(<InvoicePaymentSummary invoiceId="inv-3" totalAmount="not-a-number" paidAmount="0.00" balance="0.00" currency="KES" />);
    expect(amountAfter('Total Amount')).toHaveTextContent('Amount unavailable');
  });

  it('formats a legacy null-currency invoice in the legacy fee currency', () => {
    render(<InvoicePaymentSummary invoiceId="inv-5" totalAmount="100.00" paidAmount="0.00" balance="100.00" currency={null} />);
    expect(amountAfter('Total Amount')).toHaveTextContent('KSh 100');
  });

  it('says the currency is unavailable rather than guessing one when no currency is supplied', () => {
    render(<InvoicePaymentSummary invoiceId="inv-4" totalAmount="100.00" paidAmount="0.00" balance="100.00" />);
    expect(amountAfter('Total Amount')).toHaveTextContent('Currency unavailable');
    expect(amountAfter('Balance Due')).toHaveTextContent('Currency unavailable');
  });
});
