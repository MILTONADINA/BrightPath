/**
 * Call-site proof: the platform review queue names the tenant that owns the
 * selected request. POST /platform/transfer-requests/:id/review is predicated
 * on { id, tenant_id }, so a reviewer that dropped the row's tenant would get a
 * 404 instead of a review — this asserts the row's tenant reaches the API.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({
  fetchTransferRequests: vi.fn(),
  reviewTransferRequest: vi.fn(),
}));

vi.mock('@/lib/api/platform', () => ({
  fetchTransferRequests: api.fetchTransferRequests,
  reviewTransferRequest: api.reviewTransferRequest,
}));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

// vi.mock factories are hoisted above the module body, so each one defines its
// own passthrough element rather than closing over a module-scope helper.
vi.mock('@/components/ui/card', () => {
  const Box = ({ children, ...props }: React.ComponentProps<'div'>) => (
    <div {...props}>{children}</div>
  );
  return {
    Card: Box,
    CardContent: Box,
    CardDescription: Box,
    CardHeader: Box,
    CardTitle: Box,
  };
});

vi.mock('@/components/ui/button', () => {
  const Btn = ({ children, ...props }: React.ComponentProps<'button'>) => (
    <button {...props}>{children}</button>
  );
  return { Button: Btn };
});

vi.mock('@/components/ui/badge', () => {
  const Badge = ({ children, ...props }: React.ComponentProps<'div'>) => (
    <div {...props}>{children}</div>
  );
  return { Badge };
});

vi.mock('@/components/ui/dialog', () => {
  const Box = ({ children, ...props }: React.ComponentProps<'div'>) => (
    <div {...props}>{children}</div>
  );
  return {
    Dialog: Box,
    DialogContent: Box,
    DialogDescription: Box,
    DialogFooter: Box,
    DialogHeader: Box,
    DialogTitle: Box,
  };
});

vi.mock('@/components/ui/textarea', () => {
  const Box = ({ children, ...props }: React.ComponentProps<'div'>) => (
    <div {...props}>{children}</div>
  );
  return { Textarea: Box };
});

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div>loading</div>,
}));

import { PrincipalTransferRequests } from '@/components/platform/PrincipalTransferRequests';

const pendingRow = {
  id: 'transfer-42',
  tenant_id: 'tenant-owner-42',
  tenant_name: 'Tenant Owner Academy',
  from_principal_id: 'from-1',
  to_principal_id: 'to-1',
  from_principal: { full_name: 'Outgoing Principal', email: 'old@tenant.test' },
  to_principal: { full_name: 'Incoming Principal', email: 'new@tenant.test' },
  reason: 'handover',
  effective_date: '2026-09-01',
  status: 'pending',
  created_at: '2026-08-17T10:00:00.000Z',
};

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
};

describe('PrincipalTransferRequests review call site', () => {
  beforeEach(() => {
    api.fetchTransferRequests.mockReset();
    api.reviewTransferRequest.mockReset();
    api.fetchTransferRequests.mockResolvedValue([pendingRow]);
    api.reviewTransferRequest.mockResolvedValue({
      success: true,
      status: 'approved',
      message: 'ok',
    });
  });

  it('sends the selected row tenant_id with the review', async () => {
    wrap(<PrincipalTransferRequests />);

    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Approve Transfer' }));

    await waitFor(() =>
      expect(api.reviewTransferRequest).toHaveBeenCalledWith('transfer-42', {
        tenant_id: 'tenant-owner-42',
        action: 'approve',
        reason: undefined,
      })
    );
  });
});
