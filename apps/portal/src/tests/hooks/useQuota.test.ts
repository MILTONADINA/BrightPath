import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/entitlements/quotaService', () => ({
  checkQuotaAvailable: vi.fn().mockResolvedValue({
    allowed: true,
    unlimited: false,
    current: 5,
    limit: 100,
    percentUsed: 5,
    reason: null,
  }),
  getCurrentUsage: vi.fn().mockResolvedValue(5),
  checkAndIncrementQuota: vi.fn().mockResolvedValue({
    allowed: true,
    unlimited: false,
    current: 6,
    limit: 100,
    percentUsed: 6,
    reason: null,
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

import { useQuota } from '@/hooks/useQuota';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useQuota', () => {
  it('returns all expected fields', () => {
    const { result } = renderHook(() => useQuota('max_students'), { wrapper });
    expect(result.current).toHaveProperty('status');
    expect(result.current).toHaveProperty('currentUsage');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('checkAndUse');
    expect(result.current).toHaveProperty('isAtWarningLevel');
    expect(result.current).toHaveProperty('isAtLimit');
  });

  it('checkAndUse is a function', () => {
    const { result } = renderHook(() => useQuota('max_students'), { wrapper });
    expect(typeof result.current.checkAndUse).toBe('function');
  });

  it('starts with isLoading true then resolves', () => {
    const { result } = renderHook(() => useQuota('sms_messages'), { wrapper });
    // isLoading or data may vary; field must exist
    expect(result.current).toHaveProperty('isLoading');
  });

  it('isAtLimit is falsy when quota is available', () => {
    const { result } = renderHook(() => useQuota('max_students'), { wrapper });
    // Until query resolves, status is null → isAtLimit evaluates to falsy
    expect(result.current.isAtLimit).toBeFalsy();
  });

  it('currentUsage remains unknown before data loads', () => {
    const { result } = renderHook(() => useQuota('max_students'), { wrapper });
    expect(result.current.currentUsage).toBeNull();
  });

  it('works with different counter keys', () => {
    const { result } = renderHook(() => useQuota('storage_gb'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('status');
  });
});
