import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/auth', () => ({
  fetchInvitationByToken: vi.fn().mockResolvedValue({ id: 'inv-1', email: 'test@example.com', role: 'admin' }),
  signUpForInvitation: vi.fn().mockResolvedValue({ userId: 'u1' }),
  acceptInvitation: vi.fn().mockResolvedValue(true),
  signInWithPassword: vi.fn().mockResolvedValue(true),
  fetchPlanDefinitions: vi.fn().mockResolvedValue([]),
  upgradePlan: vi.fn().mockResolvedValue(undefined),
  fetchEmailWhitelist: vi.fn().mockResolvedValue([]),
  addEmailToWhitelist: vi.fn().mockResolvedValue(undefined),
  deleteEmailFromWhitelist: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useInvitation,
  useAcceptInvitation,
  usePlanDefinitions,
  useUpgradePlan,
  useEmailWhitelist,
  useAddEmailToWhitelist,
  useDeleteEmailFromWhitelist,
} from '@/hooks/useAuthFlows';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAuthFlows', () => {
  describe('useInvitation', () => {
    it('returns query object', () => {
      const { result } = renderHook(() => useInvitation('token-123'), { wrapper });
      expect(result.current).toBeDefined();
      expect(result.current).toHaveProperty('data');
      expect(result.current).toHaveProperty('isLoading');
    });

    it('is disabled when token is null', () => {
      const { result } = renderHook(() => useInvitation(null), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useAcceptInvitation', () => {
    it('returns mutation object', () => {
      const { result } = renderHook(() => useAcceptInvitation(), { wrapper });
      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    });
  });

  describe('usePlanDefinitions', () => {
    it('returns query object', () => {
      const { result } = renderHook(() => usePlanDefinitions(), { wrapper });
      expect(result.current).toBeDefined();
      expect(result.current).toHaveProperty('isLoading');
    });
  });

  describe('useUpgradePlan', () => {
    it('returns mutation object', () => {
      const { result } = renderHook(() => useUpgradePlan(), { wrapper });
      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    });
  });

  describe('useEmailWhitelist', () => {
    it('returns query object when tenantId provided', () => {
      const { result } = renderHook(() => useEmailWhitelist('t1'), { wrapper });
      expect(result.current).toBeDefined();
      expect(result.current).toHaveProperty('isLoading');
    });

    it('is disabled when tenantId is undefined', () => {
      const { result } = renderHook(() => useEmailWhitelist(undefined), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useAddEmailToWhitelist', () => {
    it('returns mutation object', () => {
      const { result } = renderHook(() => useAddEmailToWhitelist(), { wrapper });
      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    });
  });

  describe('useDeleteEmailFromWhitelist', () => {
    it('returns mutation object', () => {
      const { result } = renderHook(() => useDeleteEmailFromWhitelist(), { wrapper });
      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    });
  });
});
