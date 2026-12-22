import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { TransferRequest, ReviewTransferRequestPayload, ReviewTransferRequestResponse } from '@/lib/api/platform';

const api = vi.hoisted(() => ({
  fetchTransferRequests: vi.fn<() => Promise<TransferRequest[]>>(),
  reviewTransferRequest: vi.fn<(id: string, payload: ReviewTransferRequestPayload) => Promise<ReviewTransferRequestResponse>>(),
  toast: vi.fn(),
}));

vi.mock('@/lib/api/platform', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/platform')>();
  return { ...actual, fetchTransferRequests: api.fetchTransferRequests, reviewTransferRequest: api.reviewTransferRequest };
});
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: api.toast }) }));

import { PrincipalTransferRequests } from '@/components/platform/PrincipalTransferRequests';

const pending: TransferRequest = {
  id: 'tr-1',
  tenant_id: 'tenant-A',
  tenant_name: 'Nairobi Academy',
  from_principal_id: 'p-old',
  to_principal_id: 'p-new',
  from_principal: { full_name: 'Grace Old', email: 'grace@school.test' },
  to_principal: { full_name: 'John New', email: 'john@school.test' },
  reason: 'Retirement',
  effective_date: '2026-12-01',
  status: 'pending',
  created_at: '2026-11-20T10:00:00Z',
};
const approved: TransferRequest = { ...pending, id: 'tr-2', tenant_id: 'tenant-B', tenant_name: 'Kisumu High', status: 'approved', to_principal: { full_name: 'Amina Done', email: 'amina@school.test' } };
const rejected: TransferRequest = { ...pending, id: 'tr-3', tenant_id: 'tenant-C', tenant_name: 'Mombasa Prep', status: 'rejected', to_principal: { full_name: 'Omar Declined', email: 'omar@school.test' } };

function renderIt() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><PrincipalTransferRequests /></QueryClientProvider>);
}

beforeEach(() => {
  api.fetchTransferRequests.mockReset();
  api.reviewTransferRequest.mockReset();
  api.toast.mockReset();
  api.fetchTransferRequests.mockResolvedValue([pending, approved, rejected]);
});

describe('PrincipalTransferRequests', () => {
  it('shows a loading status while requests load', () => {
    api.fetchTransferRequests.mockReturnValue(new Promise<TransferRequest[]>(() => undefined));
    renderIt();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('Pending Transfer Requests')).toBeNull();
  });

  it('shows both empty states when there are no requests', async () => {
    api.fetchTransferRequests.mockResolvedValue([]);
    renderIt();
    expect(await screen.findByText('No pending transfer requests')).toBeInTheDocument();
    expect(screen.getByText('No request history')).toBeInTheDocument();
  });

  it('lists a pending request with current/requested principal and reason, and reviewed ones in history', async () => {
    renderIt();
    expect(await screen.findByText('Nairobi Academy')).toBeInTheDocument();
    expect(api.fetchTransferRequests).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Grace Old')).toBeInTheDocument();
    expect(screen.getByText('John New')).toBeInTheDocument();
    expect(screen.getByText('john@school.test')).toBeInTheDocument();
    expect(screen.getByText('Retirement')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Approve/ })).toHaveLength(1);
    expect(screen.getByText('Kisumu High')).toBeInTheDocument();
    expect(screen.getByText('approved')).toBeInTheDocument();
    expect(screen.getByText('Mombasa Prep')).toBeInTheDocument();
    expect(screen.getByText('rejected')).toBeInTheDocument();
  });

  it('approves only after confirmation, sending the request id and its owning tenant', async () => {
    api.reviewTransferRequest.mockResolvedValue({ success: true, status: 'approved', message: 'Principal transferred' });
    renderIt();
    fireEvent.click(await screen.findByRole('button', { name: /Approve/ }));
    expect(api.reviewTransferRequest).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Approve Transfer Request')).toBeInTheDocument();
    expect(within(dialog).getByText(/John New \(\s*john@school.test\)/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve Transfer' }));
    await waitFor(() => expect(api.reviewTransferRequest).toHaveBeenCalledTimes(1));
    expect(api.reviewTransferRequest).toHaveBeenCalledWith('tr-1', { tenant_id: 'tenant-A', action: 'approve', reason: undefined });
    await waitFor(() => expect(api.toast).toHaveBeenCalledWith({ title: 'Transfer Approved', description: 'Principal transferred' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.fetchTransferRequests).toHaveBeenCalledTimes(2);
  });

  it('rejecting requires a reason and sends it with the tenant', async () => {
    api.reviewTransferRequest.mockResolvedValue({ success: true, status: 'rejected', message: 'Rejected' });
    renderIt();
    fireEvent.click(await screen.findByRole('button', { name: /Reject/ }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Reject Request' });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByPlaceholderText('Explain why this request is being rejected...'), { target: { value: '   ' } });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByPlaceholderText('Explain why this request is being rejected...'), { target: { value: 'Not verified' } });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    await waitFor(() => expect(api.reviewTransferRequest).toHaveBeenCalledWith('tr-1', { tenant_id: 'tenant-A', action: 'reject', reason: 'Not verified' }));
  });

  it('cancel closes the dialog without reviewing', async () => {
    renderIt();
    fireEvent.click(await screen.findByRole('button', { name: /Approve/ }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.reviewTransferRequest).not.toHaveBeenCalled();
  });

  it('a refused review shows a destructive toast and keeps the dialog open', async () => {
    api.reviewTransferRequest.mockRejectedValue(new Error('Forbidden: not a platform admin'));
    renderIt();
    fireEvent.click(await screen.findByRole('button', { name: /Approve/ }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve Transfer' }));
    await waitFor(() => expect(api.toast).toHaveBeenCalledWith({ title: 'Error', description: 'Forbidden: not a platform admin', variant: 'destructive' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(api.fetchTransferRequests).toHaveBeenCalledTimes(1);
  });
});
