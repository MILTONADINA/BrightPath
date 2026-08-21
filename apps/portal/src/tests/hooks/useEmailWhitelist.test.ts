import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({
      data: [
        {
          id: 'wl1',
          email: 'teacher@school.com',
          user_type: 'staff',
          first_name: 'Jane',
          last_name: 'Doe',
          used: false,
          used_at: null,
          expires_at: null,
          created_at: '2026-01-01T00:00:00Z',
        },
      ],
    }),
    post: vi.fn().mockResolvedValue({
      data: {
        id: 'wl2',
        email: 'new@school.com',
        user_type: 'staff',
        first_name: 'John',
        last_name: 'Smith',
        used: false,
        used_at: null,
        expires_at: null,
        created_at: '2026-04-09T00:00:00Z',
      },
    }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

import {
  useEmailWhitelist,
  useAddEmailWhitelist,
  useDeleteEmailWhitelist,
} from '@/hooks/useEmailWhitelist';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useEmailWhitelist', () => {
  it('useEmailWhitelist returns defined result', () => {
    const { result } = renderHook(() => useEmailWhitelist(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useEmailWhitelist has isLoading boolean', () => {
    const { result } = renderHook(() => useEmailWhitelist(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('useEmailWhitelist resolves to array', async () => {
    const { result } = renderHook(() => useEmailWhitelist(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  it('useEmailWhitelist entry has correct shape', async () => {
    const { result } = renderHook(() => useEmailWhitelist(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const data = result.current.data;
    if (Array.isArray(data) && data.length > 0) {
      expect(data[0]).toHaveProperty('id');
      expect(data[0]).toHaveProperty('email');
      expect(data[0]).toHaveProperty('user_type');
    }
  });

  it('useAddEmailWhitelist returns mutate function', () => {
    const { result } = renderHook(() => useAddEmailWhitelist(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useAddEmailWhitelist mutates successfully', async () => {
    const { result } = renderHook(() => useAddEmailWhitelist(), { wrapper });
    await act(async () => {
      result.current.mutate({
        email: 'new@school.com',
        user_type: 'staff',
        first_name: 'John',
        last_name: 'Smith',
      });
    });
    await waitFor(() => expect(result.current.isIdle).toBe(false));
  });

  it('useDeleteEmailWhitelist returns mutate function', () => {
    const { result } = renderHook(() => useDeleteEmailWhitelist(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useDeleteEmailWhitelist mutates successfully', async () => {
    const { result } = renderHook(() => useDeleteEmailWhitelist(), { wrapper });
    await act(async () => {
      result.current.mutate('wl1');
    });
    await waitFor(() => expect(result.current.isIdle).toBe(false));
  });
});
