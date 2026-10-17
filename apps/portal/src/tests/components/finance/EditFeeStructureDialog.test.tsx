import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/hooks/useFees', () => ({
  useUpdateFeeStructure: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { EditFeeStructureDialog } from '@/components/finance/EditFeeStructureDialog';

describe('EditFeeStructureDialog', () => {
  it('names the tenant currency on the stored amount control (INV-MONEY-001)', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <EditFeeStructureDialog
          open
          onOpenChange={vi.fn()}
          feeCurrency={{ kind: 'single', currency: 'NGN' }}
          feeStructure={{
            id: 'fee-1',
            name: 'Tuition',
            amount: 15000,
            category: 'tuition',
            billing_frequency: 'per_term',
            is_mandatory: true,
          } as any}
        />
      </QueryClientProvider>,
    );
    expect(screen.getByText('Amount (NGN)')).toBeInTheDocument();
  });
});
