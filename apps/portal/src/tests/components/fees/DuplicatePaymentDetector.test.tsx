/**
 * DuplicatePaymentDetector — money-safety behaviour.
 *
 * The component warns iff the duplicate lookup (`checkDuplicatePayment`,
 * backend: GET /finance/payments/check-duplicate → payments.findFirst on
 * tenant_id + payment_reference + payment_method) returns an existing payment
 * row. Two failures matter and both are asserted here:
 *   - a real duplicate is NOT surfaced (parent charged twice for one payment)
 *   - a legitimate second payment IS flagged (false positive blocks a parent
 *     who is deliberately paying again with a fresh reference)
 *
 * Only the API module is mocked. The real MUI Alert/Card/Button, the real
 * router and the real date-fns render, so the warning branch is exercised
 * as it ships.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { MemoryRouter, Routes, Route, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/financial', () => ({
  checkDuplicatePayment: vi.fn(),
}));

import { checkDuplicatePayment } from '@/lib/api/financial';
import { formatCurrency } from '@/lib/utils';
import { DuplicatePaymentDetector } from '@/components/fees/DuplicatePaymentDetector';

const lookup = vi.mocked(checkDuplicatePayment);

/** Shape returned by GET /finance/payments/check-duplicate on a match. */
const existingPayment = {
  id: 'pay-existing',
  invoice_id: 'inv-77',
  amount: 5000,
  currency: 'KES',
  transaction_id: 'MPESA-QWE123',
  status: 'completed',
  created_at: '2026-01-01T10:00:00Z',
  invoices: {
    id: 'inv-77',
    invoice_number: 'INV-001',
    students: { profiles: { full_name: 'Amina Yusuf' } },
  },
};

function InvoiceProbe() {
  const { id } = useParams();
  return <div data-testid="invoice-page">invoice:{id}</div>;
}

function renderDetector(
  props: React.ComponentProps<typeof DuplicatePaymentDetector>,
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/fees/record']}>
        <Routes>
          <Route
            path="/fees/record"
            element={<DuplicatePaymentDetector {...props} />}
          />
          <Route path="/invoice/:id" element={<InvoiceProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return {
    ...view,
    rerender: (next: React.ComponentProps<typeof DuplicatePaymentDetector>) =>
      view.rerender(
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/fees/record']}>
            <Routes>
              <Route
                path="/fees/record"
                element={<DuplicatePaymentDetector {...next} />}
              />
              <Route path="/invoice/:id" element={<InvoiceProbe />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>,
      ),
  };
}

/** Let the resolved lookup flush through react-query into a render. */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('DuplicatePaymentDetector', () => {
  beforeEach(() => {
    lookup.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  describe('when the reference matches an existing payment', () => {
    it('renders the duplicate warning with the existing payment details', async () => {
      lookup.mockResolvedValue(existingPayment as never);

      renderDetector({
        transactionId: 'MPESA-QWE123',
        paymentMethod: 'mpesa',
      });

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toContain('Duplicate Transaction ID Detected');
      expect(alert.textContent).toContain('MPESA-QWE123');
      expect(alert.textContent).toContain('already');

      // The details shown must come from the EXISTING payment row, so the
      // cashier can tell it is the same money and not a new instalment.
      expect(
        screen.getByText(formatCurrency(5000, 'KES')),
      ).toBeTruthy();
      expect(screen.getByText('completed')).toBeTruthy();
      expect(screen.getByText('INV-001')).toBeTruthy();
      expect(screen.getByText('Amina Yusuf')).toBeTruthy();

      // Destructive severity: MUI maps variant="destructive" → severity="error".
      expect(alert.className).toMatch(/Error/);
    });

    it('reports the existing payment id to the parent form exactly once', async () => {
      lookup.mockResolvedValue(existingPayment as never);
      const onDuplicateFound = vi.fn();

      const { rerender } = renderDetector({
        transactionId: 'MPESA-QWE123',
        paymentMethod: 'mpesa',
        onDuplicateFound,
      });

      await waitFor(() =>
        expect(onDuplicateFound).toHaveBeenCalledWith('pay-existing'),
      );

      rerender({
        transactionId: 'MPESA-QWE123',
        paymentMethod: 'mpesa',
        onDuplicateFound,
      });
      await settle();

      expect(onDuplicateFound).toHaveBeenCalledTimes(1);
    });

    it('opens the existing payment’s invoice from the warning', async () => {
      lookup.mockResolvedValue(existingPayment as never);
      const user = userEvent.setup();

      renderDetector({ transactionId: 'MPESA-QWE123', paymentMethod: 'mpesa' });

      await screen.findByRole('alert');
      await user.click(
        screen.getByRole('button', { name: /view existing payment/i }),
      );

      expect(screen.getByTestId('invoice-page').textContent).toBe(
        'invoice:inv-77',
      );
    });
  });

  describe('when the payment is legitimately new', () => {
    it('does not flag a second payment carrying a fresh reference', async () => {
      // A parent deliberately paying again: same student, same method, a new
      // M-Pesa code — the backend finds no row. Flagging this blocks a valid
      // payment, which is the more damaging failure of the two.
      lookup.mockResolvedValue(null);
      const onDuplicateFound = vi.fn();

      const { container } = renderDetector({
        transactionId: 'MPESA-ZXC999',
        paymentMethod: 'mpesa',
        onDuplicateFound,
      });

      await waitFor(() => expect(lookup).toHaveBeenCalledTimes(1));
      await settle();

      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByText(/Duplicate Transaction ID Detected/i)).toBeNull();
      expect(onDuplicateFound).not.toHaveBeenCalled();
      expect(container.textContent).toBe('');
    });

    it('reports and renders a blocking error when the lookup did not complete', async () => {
      lookup.mockRejectedValue(new Error('duplicate endpoint 500'));
      const onVerificationStateChange = vi.fn();

      renderDetector({
        transactionId: 'MPESA-UNKNOWN',
        paymentMethod: 'mpesa',
        onVerificationStateChange,
      });

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(/Duplicate check unavailable/i);
      expect(alert).toHaveTextContent(/cannot be recorded/i);
      await waitFor(() =>
        expect(onVerificationStateChange).toHaveBeenLastCalledWith('error'),
      );
    });

    it('does not warn while the reference field is still empty', async () => {
      lookup.mockResolvedValue(existingPayment as never);
      const onDuplicateFound = vi.fn();

      const { container } = renderDetector({
        transactionId: '',
        paymentMethod: 'mpesa',
        onDuplicateFound,
      });
      await settle();

      expect(lookup).not.toHaveBeenCalled();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(onDuplicateFound).not.toHaveBeenCalled();
      expect(container.textContent).toBe('');
    });

    it('does not warn before a payment method is chosen', async () => {
      lookup.mockResolvedValue(existingPayment as never);

      renderDetector({ transactionId: 'MPESA-QWE123', paymentMethod: '' });
      await settle();

      expect(lookup).not.toHaveBeenCalled();
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  describe('lookup key', () => {
    it('matches on the reference AND the method, re-checking when the method changes', async () => {
      // "CHQ-1001" under cheque and under bank transfer are different payments;
      // the lookup must be re-issued rather than reusing the cached answer.
      lookup.mockResolvedValue(null);

      const { rerender } = renderDetector({
        transactionId: 'CHQ-1001',
        paymentMethod: 'mpesa',
      });

      await waitFor(() => expect(lookup).toHaveBeenCalledTimes(1));
      expect(lookup).toHaveBeenLastCalledWith('CHQ-1001', 'mpesa');

      rerender({ transactionId: 'CHQ-1001', paymentMethod: 'bank_transfer' });

      await waitFor(() => expect(lookup).toHaveBeenCalledTimes(2));
      expect(lookup).toHaveBeenLastCalledWith('CHQ-1001', 'bank_transfer');
    });
  });
});

  describe('currency', () => {
    it('REGRESSION: renders the payment currency, not a hardcoded KES', async () => {
      // The warning printed "<amount> KES" for every payment. A bursar in Lagos
      // deciding whether to pay again was shown their NGN payment as shillings,
      // at exactly the moment the number has to be trustworthy.
      lookup.mockResolvedValue({ ...existingPayment, currency: 'NGN' } as never);

      renderDetector({
        transactionId: 'MPESA-QWE123',
        paymentMethod: 'mpesa',
      });

      expect(await screen.findByText(formatCurrency(5000, 'NGN'))).toBeTruthy();
      expect(screen.queryByText(/KSh|Ksh/)).toBeNull();
    });

    it('falls back to KES when the row carries no currency', async () => {
      lookup.mockResolvedValue({ ...existingPayment, currency: null } as never);

      renderDetector({
        transactionId: 'MPESA-QWE123',
        paymentMethod: 'mpesa',
      });

      expect(await screen.findByText(formatCurrency(5000, 'KES'))).toBeTruthy();
    });
  });
