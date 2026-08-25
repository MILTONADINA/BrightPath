import { describe, it, expect, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/sessions', () => ({
  fetchAPIKeyInventory: vi.fn().mockResolvedValue({
    keys: [],
    enforcement: {
      authenticates_requests: false,
      scopes_enforced: false,
      rate_limit_enforced: false,
      expiry_enforced: false,
      notes: ['Not enforced'],
    },
  }),
  canIssueAPIKeys: vi.fn(() => false),
  createAPIKey: vi.fn().mockResolvedValue({
    key: { id: 'k1' },
    secret: 'bp_test',
    enforcement: {
      authenticates_requests: false,
      scopes_enforced: false,
      rate_limit_enforced: false,
      expiry_enforced: false,
      notes: ['Not enforced'],
    },
  }),
  revokeAPIKey: vi.fn().mockResolvedValue(undefined),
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

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

import { useAPIKeys } from '@/hooks/useAPIKeys';
import * as sessionsApi from '@/lib/api/sessions';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAPIKeys', () => {
  it('returns result', () => {
    const { result } = renderHook(() => useAPIKeys(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('exposes inventory, enforcement, and unavailable issuance distinctly', async () => {
    const { result } = renderHook(() => useAPIKeys(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current).toHaveProperty('apiKeys');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('refetch');
    expect(result.current).toHaveProperty('createAPIKey');
    expect(result.current).toHaveProperty('revokeAPIKey');
    expect(result.current.enforcement?.authenticates_requests).toBe(false);
    expect(result.current.issuanceAvailable).toBe(false);
  });

  it('createAPIKey is a function', () => {
    const { result } = renderHook(() => useAPIKeys(), { wrapper });
    expect(typeof result.current.createAPIKey).toBe('function');
  });

  it('revokeAPIKey is a function', () => {
    const { result } = renderHook(() => useAPIKeys(), { wrapper });
    expect(typeof result.current.revokeAPIKey).toBe('function');
  });

  it('returns an awaitable revocation that settles only after the API write', async () => {
    let finishRevocation!: () => void;
    vi.mocked(sessionsApi.revokeAPIKey).mockReturnValueOnce(
      new Promise<void>((resolve) => { finishRevocation = resolve; }),
    );
    const { result } = renderHook(() => useAPIKeys(), { wrapper });
    let settled = false;

    const operation = result.current.revokeAPIKey('key-to-rotate').then(() => { settled = true; });
    await Promise.resolve();
    expect(settled).toBe(false);
    finishRevocation();
    await act(async () => { await operation; });
    expect(settled).toBe(true);
  });

  it('refuses issuance before calling the create endpoint when enforcement is absent', async () => {
    const { result } = renderHook(() => useAPIKeys(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await expect(
        result.current.createAPIKey({ name: 'CI', permissions: ['read'] }),
      ).rejects.toThrow('API-key issuance is unavailable');
    });
    expect(sessionsApi.createAPIKey).not.toHaveBeenCalled();
  });
});
