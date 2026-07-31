/**
 * Tests for useSetup hooks
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/setup', () => ({
  setupService: {
    initializeTenant: vi.fn().mockResolvedValue(undefined),
    initializeGroupTenant: vi.fn().mockResolvedValue(undefined),
    waitForTenantSetup: vi.fn().mockResolvedValue(undefined),
    getInvitationByToken: vi.fn().mockResolvedValue({
      username: 'teacher1',
      display_name: 'Teacher One',
      email: 'teacher@example.com',
      role: 'teacher',
      status: 'pending',
      expires_at: '2099-01-01T00:00:00.000Z',
    }),
    acceptInvitation: vi.fn().mockResolvedValue(undefined),
  },
}));

import {
  useInitializeTenant,
  useInitializeGroupTenant,
  useInvitation,
  useAcceptInvitation,
} from '@/hooks/useSetup';
import { setupService } from '@/lib/api/setup';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useInitializeTenant', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useInitializeTenant(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('mutateAsync');
    expect(result.current).toHaveProperty('isPending');
  });

  it('calls initializeTenant and waitForTenantSetup', async () => {
    const { result } = renderHook(() => useInitializeTenant(), { wrapper });
    const params = {
      p_user_id: 'u1',
      p_school_name: 'Test School',
      p_country_code: 'KE',
      p_currency: 'KES',
      p_school_type: 'secondary',
      p_full_name: 'John Doe',
      p_email: 'john@test.com',
    };
    await act(async () => {
      await result.current.mutateAsync(params);
    });
    expect(setupService.initializeTenant).toHaveBeenCalledWith(params);
    expect(setupService.waitForTenantSetup).toHaveBeenCalledWith(params.p_user_id);
  });
});

describe('useInitializeGroupTenant', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useInitializeGroupTenant(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('mutateAsync');
    expect(result.current).toHaveProperty('isPending');
  });

  it('calls initializeGroupTenant and waitForTenantSetup', async () => {
    const { result } = renderHook(() => useInitializeGroupTenant(), { wrapper });
    const params = {
      p_user_id: 'u1',
      p_organization_name: 'Edu Group',
      p_country_code: 'NG',
      p_currency: 'NGN',
      p_full_name: 'Jane Doe',
      p_email: 'jane@group.com',
    };
    await act(async () => {
      await result.current.mutateAsync(params);
    });
    expect(setupService.initializeGroupTenant).toHaveBeenCalledWith(params);
    expect(setupService.waitForTenantSetup).toHaveBeenCalledWith(params.p_user_id);
  });
});

describe('useInvitation', () => {
  it('is disabled when token is null', () => {
    const { result } = renderHook(() => useInvitation(null), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches invitation when token is provided', async () => {
    const { result } = renderHook(() => useInvitation('tok123'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual(expect.objectContaining({
      username: 'teacher1',
      role: 'teacher',
    }));
  });

  it('has data and isLoading properties', () => {
    const { result } = renderHook(() => useInvitation('tok123'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useAcceptInvitation', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useAcceptInvitation(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('mutateAsync');
    expect(result.current).toHaveProperty('isPending');
  });

  it('calls acceptInvitation with the URL token only', async () => {
    const { result } = renderHook(() => useAcceptInvitation(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync('tok123');
    });
    expect(setupService.acceptInvitation).toHaveBeenCalledWith('tok123');
  });
});
