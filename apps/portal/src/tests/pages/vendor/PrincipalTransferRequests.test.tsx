import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

interface TransferFixture {
  id: string;
  tenant_id: string;
  tenant_name: string;
  from_principal: { full_name: string; email: string };
  to_principal: { email: string };
  reason: string | null;
  created_at: string;
  status: string;
}

const h = vi.hoisted(() => ({
  isPlatformAdmin: true,
  requests: [] as TransferFixture[],
  isLoading: false,
  error: null as Error | null,
  mutate: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ hasRole: (role: string) => role === 'platform_admin' && h.isPlatformAdmin }),
}));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/usePrincipalTransfer', () => ({
  usePendingTransferRequests: () => ({ data: h.requests, isLoading: h.isLoading, error: h.error }),
  useDecideTransferRequest: () => ({ mutate: h.mutate }),
}));

import PrincipalTransferRequests from '@/pages/vendor/PrincipalTransferRequests';

const REQUEST: TransferFixture = {
  id: 'req-1',
  tenant_id: 'tenant-9',
  tenant_name: 'Nairobi Academy',
  from_principal: { full_name: 'Old Head', email: 'old@school.test' },
  to_principal: { email: 'new@school.test' },
  reason: 'Retirement',
  created_at: '2026-01-02T10:00:00Z',
  status: 'PENDING',
};

describe('PrincipalTransferRequests', () => {
  beforeEach(() => {
    h.isPlatformAdmin = true;
    h.requests = [];
    h.isLoading = false;
    h.error = null;
    h.mutate.mockReset();
  });

  it('refuses non-platform-admins with "Transfer review unavailable" and shows no queue', () => {
    h.isPlatformAdmin = false;
    h.requests = [REQUEST];
    render(<PrincipalTransferRequests />);
    expect(screen.getByText('Transfer review unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Nairobi Academy')).not.toBeInTheDocument();
  });

  it('shows a progress indicator while requests load', () => {
    h.isLoading = true;
    render(<PrincipalTransferRequests />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows "Failed to load" when the pending-requests read fails', () => {
    h.error = new Error('denied');
    render(<PrincipalTransferRequests />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No pending transfer requests')).not.toBeInTheDocument();
  });

  it('shows the empty state when there are no pending requests', () => {
    render(<PrincipalTransferRequests />);
    expect(screen.getByText('No pending transfer requests')).toBeInTheDocument();
  });

  it('lists a request and approves it only after confirmation, with the exact decision payload', () => {
    h.requests = [REQUEST];
    render(<PrincipalTransferRequests />);
    const row = screen.getByText('Nairobi Academy').closest('tr');
    expect(row).not.toBeNull();
    expect(row).toHaveTextContent('Old Head');
    expect(row).toHaveTextContent('new@school.test');
    expect(row).toHaveTextContent('Retirement');
    fireEvent.click(within(row as HTMLElement).getByRole('button', { name: /Approve/ }));
    expect(h.mutate).not.toHaveBeenCalled();
    expect(screen.getByText('Approve Transfer Request?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approve Transfer' }));
    expect(h.mutate).toHaveBeenCalledWith({ requestId: 'req-1', tenantId: 'tenant-9', decision: 'APPROVED' });
  });

  it('rejects a request with decision REJECTED after confirmation', () => {
    h.requests = [REQUEST];
    render(<PrincipalTransferRequests />);
    fireEvent.click(screen.getByRole('button', { name: /^Reject$/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Reject Request' }));
    expect(h.mutate).toHaveBeenCalledWith({ requestId: 'req-1', tenantId: 'tenant-9', decision: 'REJECTED' });
  });
});
