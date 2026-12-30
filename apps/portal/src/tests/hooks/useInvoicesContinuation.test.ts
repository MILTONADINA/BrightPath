import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const financialApi = vi.hoisted(() => ({ fetchInvoicePage: vi.fn() }));

vi.mock('@/lib/api/financial', () => financialApi);
vi.mock('@/lib/api/finance', () => ({ reconcilePayment: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: {
      id: 'user-1',
      tenant_id: 'tenant-1',
      organization_id: 'organization-1',
      status: 'active',
    },
    roles: [{ role: 'finance' }],
    user: { id: 'user-1' },
  }),
}));
vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn(),
  logPaymentProcessing: vi.fn(),
}));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

import { useInvoices } from '@/hooks/useFees/invoices-payments';

describe('useInvoices continuation recovery', () => {
  let queryClient: QueryClient;
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    financialApi.fetchInvoicePage.mockReset();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  it('retains 100 rows, retries their failed cursor, and appends invoice 101', async () => {
    const firstHundred = Array.from({ length: 100 }, (_, index) => ({ id: `invoice-${index + 1}` }));
    const olderOutstanding = { id: 'invoice-101', status: 'overdue' };
    const failure = new Error('older invoices unavailable');
    financialApi.fetchInvoicePage
      .mockResolvedValueOnce({
        data: firstHundred,
        meta: { total: 101, limit: 100, hasMore: true, nextCursor: 'invoice-cursor' },
      })
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce({
        data: [olderOutstanding],
        meta: { total: 101, limit: 100, hasMore: false, nextCursor: null },
      });

    const { result } = renderHook(() => useInvoices(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(100));

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(result.current.loadMoreError).toBe(failure));
    expect(result.current.data).toHaveLength(100);
    expect(result.current.isError).toBe(false);
    expect(result.current.error).toBeNull();

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(result.current.data).toHaveLength(101));
    expect(result.current.data[100]).toEqual(olderOutstanding);
    expect(result.current.loadMoreError).toBeNull();
    expect(financialApi.fetchInvoicePage).toHaveBeenNthCalledWith(3, {
      status: undefined,
      student_id: undefined,
      limit: 100,
      after: 'invoice-cursor',
    });
  });

  it('keeps a first-page failure in the initial error channel', async () => {
    const failure = new Error('invoice list unavailable');
    financialApi.fetchInvoicePage.mockRejectedValueOnce(failure);

    const { result } = renderHook(() => useInvoices(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBe(failure);
    expect(result.current.loadMoreError).toBeNull();
  });

  it('appends a count-free invoice continuation without treating an absent total as truncation', async () => {
    financialApi.fetchInvoicePage
      .mockResolvedValueOnce({
        data: [{ id: 'invoice-1' }],
        meta: { limit: 100, generation: 'a'.repeat(32), hasMore: true, nextCursor: 'page-2' },
      })
      .mockResolvedValueOnce({
        data: [{ id: 'invoice-2' }],
        meta: { limit: 100, generation: 'a'.repeat(32), hasMore: false, nextCursor: null },
      });
    const { result } = renderHook(() => useInvoices(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    await act(async () => { await result.current.fetchNextPage(); });
    await waitFor(() => expect(result.current.data).toEqual([{ id: 'invoice-1' }, { id: 'invoice-2' }]));
    expect(result.current.loadMoreError).toBeNull();
    expect(result.current.hasNextPage).toBe(false);
    expect(result.current.isError).toBe(false);
  });

  it('surfaces a failed authorization refetch despite retained invoice pages', async () => {
    const forbidden = Object.assign(new Error('forbidden'), {
      response: { status: 403 },
    });
    financialApi.fetchInvoicePage
      .mockResolvedValueOnce({
        data: [{ id: 'invoice-1' }],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      })
      .mockRejectedValueOnce(forbidden);

    const { result } = renderHook(() => useInvoices(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(1));

    await act(async () => {
      await result.current.refetch();
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBe(forbidden);
    expect(result.current.loadMoreError).toBeNull();
  });

  it('rejects terminal invoice pages that do not reconcile to total', async () => {
    financialApi.fetchInvoicePage
      .mockResolvedValueOnce({
        data: [{ id: 'invoice-1' }],
        meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'next-invoice' },
      })
      .mockResolvedValueOnce({
        data: [],
        meta: { total: 2, limit: 100, hasMore: false, nextCursor: null },
      });

    const { result } = renderHook(() => useInvoices(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(1));

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() =>
      expect(result.current.loadMoreError).toEqual(
        expect.objectContaining({
          message: 'Finance pagination ended before the authoritative total',
        }),
      ),
    );
    expect(result.current.data).toHaveLength(1);
    expect(result.current.isError).toBe(false);
  });

  it('quarantines a 409 continuation and restarts from the first page', async () => {
    const changed = Object.assign(new Error('invoice snapshot changed'), {
      response: { status: 409 },
    });
    financialApi.fetchInvoicePage
      .mockResolvedValueOnce({
        data: [{ id: 'invoice-1' }],
        meta: { total: 2, limit: 100, generation: 'a'.repeat(32), hasMore: true, nextCursor: 'next-invoice' },
      })
      .mockRejectedValueOnce(changed)
      .mockResolvedValueOnce({
        data: [{ id: 'invoice-restarted' }],
        meta: { total: 1, limit: 100, generation: 'b'.repeat(32), hasMore: false, nextCursor: null },
      });

    const { result } = renderHook(() => useInvoices(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(1));

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(result.current.snapshotConflict).toBe(true));
    expect(result.current.data).toEqual([]);
    expect(result.current.loadMoreError).toBeNull();

    await act(async () => {
      await result.current.restartFromFirstPage();
    });

    await waitFor(() => expect(result.current.data).toEqual([{ id: 'invoice-restarted' }]));
    expect(financialApi.fetchInvoicePage).toHaveBeenNthCalledWith(3, {
      status: undefined,
      student_id: undefined,
      limit: 100,
      after: undefined,
    });
  });
});
