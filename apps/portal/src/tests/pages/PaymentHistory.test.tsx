import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PaymentHistoryRow } from '@/lib/api/financial';

const api = vi.hoisted(() => ({
  fetchPaymentHistory: vi.fn<(filters?: { method?: string; status?: string }) => Promise<PaymentHistoryRow[]>>(),
}));

vi.mock('@/lib/api/financial', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/financial')>();
  return { ...actual, fetchPaymentHistory: api.fetchPaymentHistory };
});

import PaymentHistoryPage from '@/pages/PaymentHistory';

const mpesaRow: PaymentHistoryRow = {
  id: 'p-1',
  amount: '1500.00',
  currency: 'KES',
  payment_type: 'payment',
  payment_method: 'mpesa',
  status: 'completed',
  transaction_id: 'RCP-0001',
  transaction_ref: 'QKX12ABC9',
  description: 'Term 1 fees',
  created_at: '2026-03-01T10:00:00Z',
};
const bankRow: PaymentHistoryRow = {
  ...mpesaRow,
  id: 'p-2',
  amount: '200.00',
  payment_method: 'bank_transfer',
  status: 'failed',
  transaction_id: 'RCP-0002',
  transaction_ref: null,
  description: 'Bus fee',
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><PaymentHistoryPage /></QueryClientProvider>);
}

beforeEach(() => {
  api.fetchPaymentHistory.mockReset();
});

describe('PaymentHistoryPage', () => {
  it('shows a progress indicator and disables export while the ledger loads', () => {
    api.fetchPaymentHistory.mockReturnValue(new Promise<PaymentHistoryRow[]>(() => undefined));
    renderPage();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Export CSV/ })).toBeDisabled();
    expect(screen.queryByText('No payment history found')).toBeNull();
  });

  it('requests the unfiltered ledger and lists each payment with method, status and reference', async () => {
    api.fetchPaymentHistory.mockResolvedValue([mpesaRow, bankRow]);
    renderPage();
    expect(await screen.findByText('RCP-0001')).toBeInTheDocument();
    expect(api.fetchPaymentHistory).toHaveBeenCalledWith({ method: 'all', status: 'all' });
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(within(rows[1]).getByText('mpesa')).toBeInTheDocument();
    expect(within(rows[1]).getByText('completed')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Term 1 fees')).toBeInTheDocument();
    expect(within(rows[2]).getByText('bank transfer')).toBeInTheDocument();
    expect(within(rows[2]).getByText('failed')).toBeInTheDocument();
    expect(screen.getByText('Showing 2 of 2 transactions')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Export CSV/ })).toBeEnabled();
  });

  it('filters the listed payments by the search term', async () => {
    api.fetchPaymentHistory.mockResolvedValue([mpesaRow, bankRow]);
    renderPage();
    await screen.findByText('RCP-0001');
    fireEvent.change(screen.getByPlaceholderText('Search by transaction ID or description...'), { target: { value: 'bus' } });
    expect(screen.queryByText('RCP-0001')).toBeNull();
    expect(screen.getByText('RCP-0002')).toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 2 transactions')).toBeInTheDocument();
  });

  it('shows the empty state when the ledger has no payments', async () => {
    api.fetchPaymentHistory.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('No payment history found')).toBeInTheDocument();
    expect(screen.queryByText(/^Showing /)).toBeNull();
  });

  it('shows the ledger error with a retry that re-reads, never an empty ledger, and blocks export', async () => {
    api.fetchPaymentHistory.mockRejectedValueOnce(new Error('ledger read failed'));
    renderPage();
    expect(await screen.findByText('Payment history unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No payment history found')).toBeNull();
    expect(screen.getByRole('button', { name: /Export CSV/ })).toBeDisabled();
    api.fetchPaymentHistory.mockResolvedValueOnce([mpesaRow]);
    fireEvent.click(screen.getByRole('button', { name: 'Retry payment history' }));
    expect(await screen.findByText('RCP-0001')).toBeInTheDocument();
    expect(api.fetchPaymentHistory).toHaveBeenCalledTimes(2);
  });
});
