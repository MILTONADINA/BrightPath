import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/sessions', () => ({
  fetchMFAMethods: vi.fn().mockResolvedValue([]),
  setupMFAMethod: vi.fn().mockResolvedValue({ id: 'mfa1', method: 'totp' }),
  getMFAMethodWithSecret: vi.fn().mockResolvedValue({ id: 'mfa1', method: 'totp', secret: 'SECRET' }),
  verifyTOTPCode: vi.fn().mockResolvedValue({ valid: true }),
  verifyMFAMethod: vi.fn().mockResolvedValue(undefined),
  removeMFAMethod: vi.fn().mockResolvedValue(undefined),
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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import { useMFA } from '@/hooks/useMFA';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useMFA', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useMFA(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('methods');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('setupMFA');
    expect(result.current).toHaveProperty('verifyMFA');
    expect(result.current).toHaveProperty('removeMFA');
    expect(result.current).toHaveProperty('isSettingUp');
    expect(result.current).toHaveProperty('isVerifying');
    expect(result.current).toHaveProperty('isRemoving');
  });

  it('methods is an array', () => {
    const { result } = renderHook(() => useMFA(), { wrapper });
    expect(Array.isArray(result.current.methods)).toBe(true);
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useMFA(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('setupMFA, verifyMFA, removeMFA are functions', () => {
    const { result } = renderHook(() => useMFA(), { wrapper });
    expect(typeof result.current.setupMFA).toBe('function');
    expect(typeof result.current.verifyMFA).toBe('function');
    expect(typeof result.current.removeMFA).toBe('function');
  });

  it('pending flags are booleans', () => {
    const { result } = renderHook(() => useMFA(), { wrapper });
    expect(typeof result.current.isSettingUp).toBe('boolean');
    expect(typeof result.current.isVerifying).toBe('boolean');
    expect(typeof result.current.isRemoving).toBe('boolean');
  });
});
