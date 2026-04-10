/**
 * Tests for useSecuritySettings hook
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/sessions', () => ({
  fetchSecuritySettings: vi.fn().mockResolvedValue({
    two_factor_required: false,
    session_timeout_minutes: 30,
    ip_whitelist_enabled: false,
    failed_login_lockout: true,
    max_failed_attempts: 5,
  }),
  updateSecuritySettings: vi.fn().mockResolvedValue({
    two_factor_required: false,
    session_timeout_minutes: 60,
    ip_whitelist_enabled: false,
    failed_login_lockout: true,
    max_failed_attempts: 5,
  }),
  getDefaultSecuritySettings: vi.fn().mockReturnValue({
    two_factor_required: false,
    session_timeout_minutes: 30,
    ip_whitelist_enabled: false,
    failed_login_lockout: true,
    max_failed_attempts: 5,
  }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 'ten1' },
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

import { useSecuritySettings, getDefaultSecuritySettings } from '@/hooks/useSecuritySettings';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSecuritySettings', () => {
  it('returns settings, isLoading, updateSettings', () => {
    const { result } = renderHook(() => useSecuritySettings(), { wrapper });
    expect(result.current).toHaveProperty('settings');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('updateSettings');
  });

  it('fetches security settings', async () => {
    const { result } = renderHook(() => useSecuritySettings(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.settings).toMatchObject({
      two_factor_required: false,
      session_timeout_minutes: 30,
    });
  });

  it('updateSettings is an object with mutate function', () => {
    const { result } = renderHook(() => useSecuritySettings(), { wrapper });
    expect(result.current.updateSettings).toHaveProperty('mutate');
  });

  it('updateSettings exposes isPending', () => {
    const { result } = renderHook(() => useSecuritySettings(), { wrapper });
    expect(result.current.updateSettings).toHaveProperty('isPending');
    expect(result.current.updateSettings.isPending).toBe(false);
  });
});

describe('getDefaultSecuritySettings re-export', () => {
  it('is exported from the hook module', () => {
    expect(typeof getDefaultSecuritySettings).toBe('function');
  });

  it('returns default settings object', () => {
    const defaults = getDefaultSecuritySettings();
    expect(defaults).toBeDefined();
    expect(typeof defaults).toBe('object');
  });
});
