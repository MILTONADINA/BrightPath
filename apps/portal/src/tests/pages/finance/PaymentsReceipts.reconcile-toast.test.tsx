import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  toastError: vi.fn(),
  reconcile: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: mocks.toastError, info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }),
}));

vi.mock('@/lib/api/bursar', () => ({ reconcilePayment: mocks.reconcile }));

vi.mock('@/hooks/useFinance', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/useFinance')>('@/hooks/useFinance');
  return {
    ...actual,
    usePayments: () => ({
      data: [{ id: 'p1', amount: 100, status: 'pending', method: 'mpesa', created_at: '2026-01-01T00:00:00Z' }],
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

describe('PaymentsReceipts manual reconcile failure', () => {
  beforeEach(() => {
    mocks.toastError.mockClear();
    mocks.reconcile.mockReset();
  });

  it('shows exactly one failure toast (hook onError only)', async () => {
    mocks.reconcile.mockRejectedValue(new Error('boom'));
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <PaymentsReceipts />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByText('Reconcile M-Pesa'));
    fireEvent.change(screen.getByPlaceholderText('Enter receipt #'), { target: { value: 'ABC123' } });
    fireEvent.keyDown(screen.getByPlaceholderText('Enter receipt #'), { key: 'Enter' });

    await waitFor(() => expect(mocks.reconcile).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 50));
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
    expect(mocks.toastError).toHaveBeenCalledWith('Reconciliation failed: boom');
  });
});
