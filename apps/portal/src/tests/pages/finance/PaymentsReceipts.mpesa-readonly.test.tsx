import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }),
}));

// The pending M-Pesa row is the read view that must survive the action removal.
vi.mock('@/hooks/useFinance', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/useFinance')>('@/hooks/useFinance');
  return {
    ...actual,
    usePayments: () => ({
      data: [{
        id: 'p1',
        amount: '100.00',
        currency: 'KES',
        status: 'pending',
        method: 'mpesa',
        created_at: '2026-01-01T00:00:00Z',
        students: { first_name: 'Amina', last_name: 'Okoro', admission_number: 'ADM-42' },
        invoices: { invoice_number: 'INV-9' },
      }],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    }),
  };
});

vi.mock('@/pages/finance/RecentReconciledTable', () => ({
  RecentReconciledTable: () => <div />,
}));

import PaymentsReceipts from '@/pages/finance/PaymentsReceipts';
import * as bursarApi from '@/lib/api/bursar';

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <PaymentsReceipts />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/**
 * FR-028 R6. The M-Pesa reconcile action was removed with the disposition of
 * POST /finance/payments/:id/reconcile: provider reconciliation is list C
 * disabled (BP-PAYMENT-RECONCILE-001) and a manual settlement fact cannot
 * impersonate an M-Pesa receipt (FR-021, BP-BLUEPRINT-0259). The read views
 * stay; the write path and its transport must not.
 */
describe('PaymentsReceipts M-Pesa read-only surface', () => {
  it('keeps the pending M-Pesa row visible with no receipt entry or reconcile control', () => {
    renderPage();

    expect(screen.getByText('Amina Okoro')).toBeInTheDocument();
    expect(screen.getByText('INV-9')).toBeInTheDocument();
    expect(screen.getByText('M-Pesa reconciliation is not part of this release')).toBeInTheDocument();

    expect(screen.queryByPlaceholderText('Enter receipt #')).toBeNull();
    expect(screen.queryByText('Reconcile')).toBeNull();
    expect(screen.queryByText('Reconcile M-Pesa')).toBeNull();
    expect(screen.queryByText('Reconciling...')).toBeNull();
  });

  it('exposes no reconcile transport on the bursar API module', () => {
    // A restored wrapper (and therefore a restored portal path to a disabled
    // backend route) must fail this spec.
    expect('reconcilePayment' in bursarApi).toBe(false);
  });
});
