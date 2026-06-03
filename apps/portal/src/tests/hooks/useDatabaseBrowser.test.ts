import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/system', () => ({
  fetchTableData: vi.fn().mockResolvedValue({
    rows: [{ id: '1', name: 'Row 1' }],
    total: 1,
    page: 1,
  }),
}));

import { useDatabaseBrowser } from '@/hooks/useDatabaseBrowser';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDatabaseBrowser', () => {
  it('returns defined result', () => {
    const { result } = renderHook(() => useDatabaseBrowser('users', 1, 25), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('has isLoading boolean', () => {
    const { result } = renderHook(() => useDatabaseBrowser('users', 1, 25), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('resolves data for a given table', async () => {
    const { result } = renderHook(() => useDatabaseBrowser('users', 1, 25), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBeDefined();
  });

  it('calls fetchTableData with correct args', async () => {
    const { fetchTableData } = await import('@/lib/api/system');
    renderHook(() => useDatabaseBrowser('students', 2, 50), { wrapper });
    await waitFor(() => expect(fetchTableData).toHaveBeenCalledWith('students', 2, 50));
  });

  it('returns no error on success', async () => {
    const { result } = renderHook(() => useDatabaseBrowser('schools', 1, 10), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBeNull();
  });
});
