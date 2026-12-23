import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { UpgradeRequest } from '@/lib/api/owner';

const st = vi.hoisted(() => ({
  fetchUpgradeRequests: vi.fn(),
  reviewUpgradeRequest: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock('@/lib/api/owner', () => ({
  fetchUpgradeRequests: st.fetchUpgradeRequests,
  reviewUpgradeRequest: st.reviewUpgradeRequest,
}));

vi.mock('sonner', () => ({ toast: { success: st.success, error: st.error } }));

import { RequestsTab } from '@/components/owner/RequestsTab';

const pending: UpgradeRequest = {
  id: 'req-1',
  status: 'pending',
  reason: 'Need more seats',
  created_at: '2026-11-02T10:00:00Z',
  tenant: { name: 'Nairobi Academy' },
  requested_template: { name: 'Premium' },
};
const approved: UpgradeRequest = {
  id: 'req-2',
  status: 'approved',
  reason: null,
  created_at: '2026-10-01T10:00:00Z',
  tenant: null,
  requested_template: null,
};

function renderIt() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  render(
    <QueryClientProvider client={client}>
      <RequestsTab />
    </QueryClientProvider>,
  );
  return { invalidate };
}

beforeEach(() => {
  st.fetchUpgradeRequests.mockReset().mockResolvedValue([pending, approved]);
  st.reviewUpgradeRequest.mockReset().mockResolvedValue(undefined);
  st.success.mockReset();
  st.error.mockReset();
});

describe('RequestsTab', () => {
  it('shows a loading message until upgrade requests arrive', async () => {
    st.fetchUpgradeRequests.mockReturnValue(new Promise<UpgradeRequest[]>(() => undefined));
    renderIt();
    expect(screen.getByText('Loading requests...')).toBeInTheDocument();
    expect(screen.queryByText('Upgrade Requests')).toBeNull();
    expect(st.fetchUpgradeRequests).toHaveBeenCalledWith();
  });

  it('lists each request with school, plan, reason, status and fallbacks for missing fields', async () => {
    renderIt();
    const rows = await screen.findAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(within(rows[1]).getByText('Nairobi Academy')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Premium')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Need more seats')).toBeInTheDocument();
    expect(within(rows[1]).getByText('pending')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Unknown')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Custom')).toBeInTheDocument();
    expect(within(rows[2]).getByText('--')).toBeInTheDocument();
    expect(within(rows[2]).getByText('approved')).toBeInTheDocument();
  });

  it('offers approve/reject only for pending requests', async () => {
    renderIt();
    expect(await screen.findByRole('button', { name: 'Approve request from Nairobi Academy' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject request from Nairobi Academy' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve request from Unknown' })).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('approving sends the exact request id and action, toasts and refreshes the list', async () => {
    const { invalidate } = renderIt();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve request from Nairobi Academy' }));
    await waitFor(() => expect(st.reviewUpgradeRequest).toHaveBeenCalledWith('req-1', 'approve'));
    await waitFor(() => expect(st.success).toHaveBeenCalledWith('Request approved successfully'));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['upgrade-requests'] });
  });

  it('rejecting sends action reject', async () => {
    renderIt();
    fireEvent.click(await screen.findByRole('button', { name: 'Reject request from Nairobi Academy' }));
    await waitFor(() => expect(st.reviewUpgradeRequest).toHaveBeenCalledWith('req-1', 'reject'));
    await waitFor(() => expect(st.success).toHaveBeenCalledWith('Request rejected successfully'));
  });

  it('a refused review shows the server error and does not report success', async () => {
    st.reviewUpgradeRequest.mockRejectedValue(new Error('403 Forbidden'));
    renderIt();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve request from Nairobi Academy' }));
    await waitFor(() => expect(st.error).toHaveBeenCalledWith('Failed to process request: 403 Forbidden'));
    expect(st.success).not.toHaveBeenCalled();
  });

  it('shows the empty state when there are no requests', async () => {
    st.fetchUpgradeRequests.mockResolvedValue([]);
    renderIt();
    expect(await screen.findByText('No pending requests')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

});
