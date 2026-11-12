/**
 * US-19.8 (BP-PAYMENT-RECONCILE-001, operator side): still-indeterminate
 * intents are listed with a reconcile action; reconciling never creates a new
 * charge, a non-conclusive answer keeps the amount reserved, a lost answer
 * stays "reconciliation pending" and a retry reuses the same intent. The
 * disabled V1 profile shows "Not enabled".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

const api = vi.hoisted(() => ({
  listIndeterminateIntents: vi.fn(),
  reconcileIntent: vi.fn(),
}));
vi.mock('./collection-api', () => api);
// The refund and dispute panels are covered by ProviderPanels.fr-007.test.tsx.
vi.mock('./collection-adjustments-api', () => ({
  listRefunds: vi.fn().mockResolvedValue({ data: [], meta: { hasMore: false, nextCursor: null } }),
  listDisputes: vi.fn().mockResolvedValue({ data: [], next_cursor: null, complete: true }),
  openDispute: vi.fn(),
  resolveDispute: vi.fn(),
}));

import ProviderOperationsPage from './ProviderOperationsPage';

const intent = {
  id: 'intent-0000-1111-2222-abcdef12',
  effect_id: 'eff-1',
  state: 'indeterminate' as const,
  reserved: { amount: '500.00', currency: 'UGX' },
  ledger_settlement_id: null,
  created_at: '2026-11-10T08:00:00Z',
  last_checked_at: null,
};

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  api.listIndeterminateIntents.mockReset().mockResolvedValue({ items: [intent], next_cursor: null, complete: true });
  api.reconcileIntent.mockReset();
});

describe('US-19.8 ProviderOperationsPage', () => {
  it('lists indeterminate intents with amount, currency and pending status', async () => {
    wrap(<ProviderOperationsPage />);
    expect(await screen.findByText('UGX 500.00')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Payment status: Reconciliation pending' })).toBeInTheDocument();
  });

  it('offers only a status check, never a charge, pay or retry-charge action', async () => {
    wrap(<ProviderOperationsPage />);
    await screen.findByText('UGX 500.00');
    const labels = screen.getAllByRole('button').map((b) => b.textContent ?? '');
    expect(labels.some((l) => /check status/i.test(l))).toBe(true);
    expect(labels.some((l) => /pay|charge|initiate|refund/i.test(l))).toBe(false);
  });

  it('keeps the amount reserved when the provider answer is not conclusive', async () => {
    api.reconcileIntent.mockResolvedValue({ intent, conclusive: false });
    wrap(<ProviderOperationsPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Check status with the provider/ }));
    expect(await screen.findByText(/The amount stays reserved/)).toBeInTheDocument();
    expect(api.reconcileIntent).toHaveBeenCalledWith(expect.any(String), intent.id);
  });

  it('shows reconciliation pending after a lost response and retries under the same intent', async () => {
    api.reconcileIntent
      .mockRejectedValueOnce(new Error('socket hang up'))
      .mockResolvedValueOnce({ intent: { ...intent, state: 'settled', ledger_settlement_id: 'L9' }, conclusive: true });
    wrap(<ProviderOperationsPage />);
    const button = await screen.findByRole('button', { name: /Check status with the provider/ });
    await userEvent.click(button);
    expect(await screen.findByText(/never charges again/)).toBeInTheDocument();
    expect(screen.queryByText('Settled')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Check status with the provider/ }));
    expect(api.reconcileIntent).toHaveBeenCalledTimes(2);
    expect(api.reconcileIntent.mock.calls[1][0]).toBe(api.reconcileIntent.mock.calls[0][0]);
    expect(await screen.findByText('Settled')).toBeInTheDocument();
  });

  it('shows the disabled state while the profile does not admit the operation', async () => {
    api.listIndeterminateIntents.mockRejectedValue({
      response: { status: 503, data: { error: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } }, headers: { 'x-request-id': 'r-503' } },
    });
    wrap(<ProviderOperationsPage />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Not enabled');
    expect(alert).toHaveTextContent('r-503');
  });

  it('shows the empty state when nothing is waiting', async () => {
    api.listIndeterminateIntents.mockResolvedValue({ items: [], next_cursor: null, complete: true });
    wrap(<ProviderOperationsPage />);
    expect(await screen.findByText('Nothing waiting')).toBeInTheDocument();
  });
});
