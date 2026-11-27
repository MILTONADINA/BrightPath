/**
 * Invalid-submit validation for the Record Manual Payment dialog.
 *
 * Renders the REAL component, its zod schema, resolver wiring and UI
 * primitives; only data sources are stubbed. Submitting invalid input must
 * show the schema's field message and must not call the write.
 *
 * Regression: the locked `@hookform/resolvers` 4.x zodResolver rethrew Zod 4
 * errors, so handleSubmit rejected and no message rendered.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mutate = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useFees', () => ({
  useRecordPayment: () => ({ mutate, isPending: false }),
}));
vi.mock('@/lib/api/financial', () => ({
  verifyReceiptUniquenessViaBackend: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, profile: { id: 'u1', tenant_id: 't1', school_id: 's1' } }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));

import { ManualPaymentDialog } from '@/components/fees/ManualPaymentDialog';

describe('ManualPaymentDialog — submit without receipt number or payer', () => {
  it('shows the receipt-number and payer-name messages and does not record a payment', async () => {
    render(
      <ManualPaymentDialog
        open
        onOpenChange={vi.fn()}
        invoiceId="inv-1"
        invoiceNumber="INV-0001"
        outstandingAmount="1500.00"
        studentId="student-1"
        currency="KES"
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Record Payment' }));

    expect(await screen.findByText('Receipt number must be at least 3 characters')).toBeTruthy();
    expect(await screen.findByText('Payer name is required')).toBeTruthy();
    await waitFor(() => expect(mutate).not.toHaveBeenCalled());
  });
});
