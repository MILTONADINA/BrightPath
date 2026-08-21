import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const setupMFAMethodMock = vi.fn().mockResolvedValue({ id: 'u1', method: 'totp', secret: 'SRV' });
const verifyTOTPCodeMock = vi.fn().mockResolvedValue({ valid: true });
const disableMFAMock = vi.fn().mockResolvedValue(undefined);

vi.mock('@/lib/api/sessions', () => ({
  fetchMFAMethods: vi.fn().mockResolvedValue([]),
  setupMFAMethod: (...args: unknown[]) => setupMFAMethodMock(...args),
  verifyTOTPCode: (...args: unknown[]) => verifyTOTPCodeMock(...args),
  disableMFA: (...args: unknown[]) => disableMFAMock(...args),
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
import { requirePermission } from '@/lib/authorization/checkPermissions';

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

  describe('behaviour', () => {
    beforeEach(() => {
      setupMFAMethodMock.mockClear();
      verifyTOTPCodeMock.mockClear();
      disableMFAMock.mockClear();
    });

    it('setupMFA enrolls server-side and never passes a client-minted secret', async () => {
      const { result } = renderHook(() => useMFA(), { wrapper });
      await result.current.setupMFAAsync({ method: 'totp' });
      await waitFor(() => expect(setupMFAMethodMock).toHaveBeenCalled());
      // Only (userId, method) — no third `secret` argument.
      expect(setupMFAMethodMock).toHaveBeenCalledWith('u1', 'totp');
    });

    it('verifyMFA validates the code server-side (code only, no secret)', async () => {
      const { result } = renderHook(() => useMFA(), { wrapper });
      result.current.verifyMFA({ id: 'u1', code: '123456' });
      await waitFor(() => expect(verifyTOTPCodeMock).toHaveBeenCalled());
      expect(verifyTOTPCodeMock).toHaveBeenCalledWith('123456');
    });

    it('removeMFA disables the per-user enrollment', async () => {
      const { result } = renderHook(() => useMFA(), { wrapper });
      result.current.removeMFA('u1');
      await waitFor(() => expect(disableMFAMock).toHaveBeenCalledWith('u1'));
    });

    it('does not let the generic oracle block canonical MFA enrollment', async () => {
      vi.mocked(requirePermission).mockRejectedValueOnce(
        new Error('generic oracle denied'),
      );
      const { result } = renderHook(() => useMFA(), { wrapper });

      result.current.setupMFA({ method: 'totp' });

      await waitFor(() => {
        expect(setupMFAMethodMock).toHaveBeenCalledWith('u1', 'totp');
      });
    });
  });
});
