import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const financialApi = vi.hoisted(() => ({
  approveRefund: vi.fn(),
  fetchRefunds: vi.fn(),
  processApprovedRefund: vi.fn(),
  rejectRefund: vi.fn(),
}));

vi.mock('@/lib/api/financial', () => financialApi);
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    hasRole: () => false,
  }),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn() }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn() }));
vi.mock('@/lib/posthog', () => ({ trackEvent: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardHeader: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardTitle: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardDescription: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
}));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: React.PropsWithChildren) => <table>{children}</table>,
  TableBody: ({ children }: React.PropsWithChildren) => <tbody>{children}</tbody>,
  TableCell: ({ children }: React.PropsWithChildren) => <td>{children}</td>,
  TableHead: ({ children }: React.PropsWithChildren) => <th>{children}</th>,
  TableHeader: ({ children }: React.PropsWithChildren) => <thead>{children}</thead>,
  TableRow: ({ children }: React.PropsWithChildren) => <tr>{children}</tr>,
}));
vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: React.PropsWithChildren) => <span>{children}</span>,
}));

import { RefundsManager } from '@/components/payments/RefundsManager';

const refund = (id: string, name: string) => ({
  id,
  amount: '731.25',
  currency: 'KES',
  reason: 'Duplicate payment',
  status: 'pending',
  created_at: '2026-08-25T10:00:00Z',
  student: { full_name: name },
  payment: { reference: `PAY-${id}` },
});

describe('RefundsManager continuation recovery', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    financialApi.fetchRefunds.mockReset();
  });

  afterEach(() => {
    queryClient?.clear();
  });

  it('retains loaded refunds and retries a failed older page from the UI', async () => {
    const recent = refund('recent', 'Recent Student');
    const older = refund('older', 'Older Student');
    financialApi.fetchRefunds
      .mockResolvedValueOnce({
        data: [recent],
        meta: { total: 2, limit: 25, hasMore: true, nextCursor: 'older-cursor', generation: 'g1' },
      })
      .mockRejectedValueOnce(new Error('continuation failed'))
      .mockResolvedValueOnce({
        data: [older],
        meta: { total: 2, limit: 25, hasMore: false, nextCursor: null, generation: 'g1' },
      });
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <RefundsManager />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Recent Student')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load older refunds' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The refunds already loaded are still available',
    );
    expect(screen.getByText('Recent Student')).toBeTruthy();
    expect(screen.queryByText('Failed to load refund requests')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Retry loading older refunds' }));

    expect(await screen.findByText('Older Student')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(financialApi.fetchRefunds).toHaveBeenNthCalledWith(3, {
      limit: 25,
      after: 'older-cursor',
    });
  });

  it('hides conflicted refund rows and restarts from page one', async () => {
    const stale = refund('stale', 'Stale Student');
    const current = refund('current', 'Current Student');
    const conflict = Object.assign(new Error('snapshot changed'), {
      response: { status: 409 },
    });
    financialApi.fetchRefunds
      .mockResolvedValueOnce({
        data: [stale],
        meta: { total: 2, limit: 25, hasMore: true, nextCursor: 'stale-cursor', generation: 'a'.repeat(32) },
      })
      .mockRejectedValueOnce(conflict)
      .mockResolvedValueOnce({
        data: [current],
        meta: { total: 1, limit: 25, hasMore: false, nextCursor: null, generation: 'b'.repeat(32) },
      });
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <RefundsManager />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Stale Student')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load older refunds' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Previously loaded refunds have been hidden',
    );
    expect(screen.queryByText('Stale Student')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Restart refund list' }));

    expect(await screen.findByText('Current Student')).toBeTruthy();
    expect(financialApi.fetchRefunds).toHaveBeenNthCalledWith(3, { limit: 25 });
  });
});
