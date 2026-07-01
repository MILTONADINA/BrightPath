/**
 * Tests for useSecuritySettings hook
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const PREFS = {
  two_factor_enabled: false,
  two_factor_method: 'sms' as const,
  session_timeout_minutes: 30,
  auto_logout_enabled: true,
  remember_device_enabled: true,
  profile_visibility: 'school' as const,
  data_sharing_enabled: false,
  analytics_tracking_enabled: true,
  login_alerts_enabled: true,
  password_change_alerts_enabled: true,
  security_alerts_enabled: true,
};

const fetchUserSecurityPreferences = vi.fn().mockResolvedValue(PREFS);
const updateUserSecurityPreferences = vi
  .fn()
  .mockResolvedValue({ ...PREFS, two_factor_enabled: true });

vi.mock('@/lib/api/sessions', () => ({
  fetchUserSecurityPreferences: (...a: unknown[]) =>
    fetchUserSecurityPreferences(...a),
  updateUserSecurityPreferences: (...a: unknown[]) =>
    updateUserSecurityPreferences(...a),
  getDefaultSecuritySettings: vi.fn().mockReturnValue({
    require_mfa: false,
    session_timeout_minutes: 60,
    password_min_length: 8,
    password_require_special: true,
    max_login_attempts: 5,
    lockout_duration_minutes: 15,
    ip_whitelist_enabled: false,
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

  it('fetches per-user security preferences', async () => {
    const { result } = renderHook(() => useSecuritySettings(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fetchUserSecurityPreferences).toHaveBeenCalled();
    expect(result.current.settings).toMatchObject({
      two_factor_enabled: false,
      two_factor_method: 'sms',
      session_timeout_minutes: 30,
      profile_visibility: 'school',
    });
  });

  it('updateSettings is an object with mutate function', () => {
    const { result } = renderHook(() => useSecuritySettings(), { wrapper });
    expect(result.current.updateSettings).toHaveProperty('mutate');
  });

  it('mutate sends the full per-user payload (no arg-shift drop)', async () => {
    const { result } = renderHook(() => useSecuritySettings(), { wrapper });
    const payload = {
      two_factor_enabled: true,
      two_factor_method: 'authenticator' as const,
      profile_visibility: 'private' as const,
      login_alerts_enabled: false,
    };
    result.current.updateSettings.mutate(payload);
    await waitFor(() =>
      expect(updateUserSecurityPreferences).toHaveBeenCalledWith(payload),
    );
    // Regression guard: the API is called with ONE arg (the prefs), never the
    // old updateSecuritySettings(userId, tenantId, settings) 3-arg form that
    // silently dropped the settings object.
    expect(updateUserSecurityPreferences.mock.calls[0]).toHaveLength(1);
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
