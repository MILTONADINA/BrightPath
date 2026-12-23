import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import type { TransferRequest } from '@/lib/api/platform';

const h = vi.hoisted(() => ({
  pending: { data: undefined as TransferRequest[] | undefined, isLoading: false },
  mutateAsync: vi.fn(),
  isPending: false,
}));

vi.mock('@/hooks/usePrincipalTransfer', () => ({
  usePendingTransferRequests: () => h.pending,
  useDecideTransferRequest: () => ({ mutateAsync: h.mutateAsync, isPending: h.isPending }),
}));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { error: vi.fn() } }));

import { VendorTransferRequests } from '@/components/vendors/VendorTransferRequests';

const request: TransferRequest = {
  id: 'req-1',
  tenant_id: 'tenant-9',
  tenant_name: 'Lakeside Academy',
  from_principal_id: 'p-old',
  to_principal_id: 'p-new',
  from_principal: { full_name: 'Mary Njeri', email: 'mary@lakeside.ac.ke' },
  to_principal: { full_name: 'John Kamau', email: 'john@lakeside.ac.ke' },
  reason: 'Retirement',
  effective_date: '2026-09-01',
  status: 'pending',
  created_at: '2026-08-20T10:00:00Z',
};

describe('VendorTransferRequests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.pending = { data: [], isLoading: false };
    h.isPending = false;
    h.mutateAsync.mockResolvedValue(undefined);
  });

  it('shows a progress indicator while requests load', () => {
    h.pending = { data: undefined, isLoading: true };
    render(<VendorTransferRequests />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Principal Transfer Requests')).toBeNull();
  });

  it('shows "No pending transfer requests" when the queue is empty', () => {
    render(<VendorTransferRequests />);
    expect(screen.getByText('Principal Transfer Requests')).toBeInTheDocument();
    expect(screen.getByText('No pending transfer requests')).toBeInTheDocument();
  });

  it('lists each pending request with tenant, new principal, requester and reason', () => {
    h.pending = { data: [request], isLoading: false };
    render(<VendorTransferRequests />);
    const row = screen.getByText('Lakeside Academy').closest('tr') as HTMLElement;
    expect(within(row).getByText('john@lakeside.ac.ke')).toBeInTheDocument();
    expect(within(row).getByText('Mary Njeri')).toBeInTheDocument();
    expect(within(row).getByText('Retirement')).toBeInTheDocument();
    expect(within(row).getByText('Aug 20, 2026')).toBeInTheDocument();
  });

  it('approves only after confirmation, sending the request id, tenant and APPROVED decision', async () => {
    h.pending = { data: [request], isLoading: false };
    render(<VendorTransferRequests />);
    fireEvent.click(screen.getByRole('button', { name: /Approve/ }));
    expect(await screen.findByText('Approve Principal Transfer?')).toBeInTheDocument();
    expect(h.mutateAsync).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Confirm Approval/ }));
    await waitFor(() => {
      expect(h.mutateAsync).toHaveBeenCalledWith({ requestId: 'req-1', tenantId: 'tenant-9', decision: 'APPROVED' });
    });
  });

  it('rejects after confirmation with the REJECTED decision', async () => {
    h.pending = { data: [request], isLoading: false };
    render(<VendorTransferRequests />);
    fireEvent.click(screen.getByRole('button', { name: /Reject/ }));
    expect(await screen.findByText('This will reject the principal transfer request.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Confirm Rejection/ }));
    await waitFor(() => {
      expect(h.mutateAsync).toHaveBeenCalledWith({ requestId: 'req-1', tenantId: 'tenant-9', decision: 'REJECTED' });
    });
  });

  it('cancelling the confirmation sends no decision', async () => {
    h.pending = { data: [request], isLoading: false };
    render(<VendorTransferRequests />);
    fireEvent.click(screen.getByRole('button', { name: /Approve/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByText('Approve Principal Transfer?')).toBeNull());
    expect(h.mutateAsync).not.toHaveBeenCalled();
  });

  it('disables the row actions while a decision is being processed', () => {
    h.pending = { data: [request], isLoading: false };
    h.isPending = true;
    render(<VendorTransferRequests />);
    expect(screen.getByRole('button', { name: /Approve/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Reject/ })).toBeDisabled();
  });
});
