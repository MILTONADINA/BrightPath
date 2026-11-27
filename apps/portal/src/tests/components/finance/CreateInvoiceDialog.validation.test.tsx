/**
 * Invalid-submit validation for the Create Invoice dialog.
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
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mutate = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useFees', () => ({
  useCreateInvoice: () => ({ mutate, isPending: false }),
}));
vi.mock('@/lib/api/financial', () => ({
  fetchStudentsListBasic: vi.fn().mockResolvedValue([]),
  fetchAcademicYears: vi.fn().mockResolvedValue([]),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, profile: { id: 'u1', tenant_id: 't1', school_id: 's1' } }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

import CreateInvoiceDialog from '@/components/finance/CreateInvoiceDialog';

const REQUIRED_MESSAGES = [
  'Student is required',
  'Academic year is required',
  'Amount is required',
  'Due date is required',
];

describe('CreateInvoiceDialog — empty submit', () => {
  it('shows every required-field message and does not create the invoice', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CreateInvoiceDialog />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Create Invoice/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Create Invoice' }));

    for (const message of REQUIRED_MESSAGES) {
      expect(await screen.findByText(message)).toBeTruthy();
    }
    await waitFor(() => expect(mutate).not.toHaveBeenCalled());
  });
});
