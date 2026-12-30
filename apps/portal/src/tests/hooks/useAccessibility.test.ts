import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';

// Node's experimental localStorage is gated behind --localstorage-file and
// jsdom under this runner doesn't expose a working window.localStorage, so the
// hook's lazy useState initializer (localStorage.getItem) throws. Provide a
// minimal in-memory polyfill so the hook under test can read/write prefs.
function installLocalStorage() {
  const store = new Map<string, string>();
  const mock: Storage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() { return store.size; },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: mock, configurable: true, writable: true });
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'localStorage', { value: mock, configurable: true, writable: true });
  }
}
installLocalStorage();
beforeEach(() => { installLocalStorage(); });
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as analyticsApi from '@/lib/api/accessibility-preferences';

vi.mock('@/lib/api/accessibility-preferences', () => ({
  fetchAccessibilityPreferences: vi.fn().mockResolvedValue(null),
  upsertAccessibilityPreferences: vi.fn().mockResolvedValue({}),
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

import { useAccessibility } from '@/hooks/useAccessibility';

// Server-side defaults for a user with no saved accessibility preferences.
const NO_SAVED_PREFERENCES: analyticsApi.AccessibilityPreferences = {
  high_contrast: false,
  reduce_motion: false,
  large_text: false,
  screen_reader_optimized: false,
};

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAccessibility', () => {
  it('returns result', () => {
    const { result } = renderHook(() => useAccessibility(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('exposes preferences, isLoading, updatePreference, isUpdating', () => {
    const { result } = renderHook(() => useAccessibility(), { wrapper });
    expect(result.current).toHaveProperty('preferences');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('updatePreference');
    expect(result.current).toHaveProperty('isUpdating');
  });

  it('preferences has expected accessibility fields', () => {
    const { result } = renderHook(() => useAccessibility(), { wrapper });
    const prefs = result.current.preferences;
    expect(prefs).toHaveProperty('large_text');
    expect(prefs).toHaveProperty('high_contrast');
    expect(prefs).toHaveProperty('reduce_motion');
  });

  it('updatePreference is a function', () => {
    const { result } = renderHook(() => useAccessibility(), { wrapper });
    expect(typeof result.current.updatePreference).toBe('function');
  });

  // The backend UpdateAccessibilityPreferencesDto whitelists ONLY four
  // booleans (high_contrast, reduce_motion, large_text,
  // screen_reader_optimized) under forbidNonWhitelisted. The upsert must
  // therefore NEVER carry user_id/tenant_id/id/focus_indicators/
  // keyboard_navigation, or the global ValidationPipe 400s every save.
  it('upserts ONLY the four DTO-whitelisted booleans (no user/tenant/local-only keys)', async () => {
    vi.mocked(analyticsApi.fetchAccessibilityPreferences).mockResolvedValue(NO_SAVED_PREFERENCES);
    const upsertSpy = vi.mocked(analyticsApi.upsertAccessibilityPreferences);
    upsertSpy.mockClear();

    const { result } = renderHook(() => useAccessibility(), { wrapper });
    await act(async () => {
      result.current.updatePreference({ high_contrast: true });
    });
    await waitFor(() => expect(upsertSpy).toHaveBeenCalled());

    const payload = upsertSpy.mock.calls[0][0];
    expect(Object.keys(payload).sort()).toEqual(
      ['high_contrast', 'large_text', 'reduce_motion', 'screen_reader_optimized'],
    );
    expect(payload).not.toHaveProperty('user_id');
    expect(payload).not.toHaveProperty('tenant_id');
    expect(payload).not.toHaveProperty('id');
    expect(payload).not.toHaveProperty('focus_indicators');
    expect(payload).not.toHaveProperty('keyboard_navigation');
    expect(payload.high_contrast).toBe(true);
  });

  it('fetchAccessibilityPreferences is called with no arguments (user derived from JWT)', async () => {
    const fetchSpy = vi.mocked(analyticsApi.fetchAccessibilityPreferences);
    fetchSpy.mockClear();
    fetchSpy.mockResolvedValue(NO_SAVED_PREFERENCES);
    renderHook(() => useAccessibility(), { wrapper });
    await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    expect(fetchSpy.mock.calls[0]).toHaveLength(0);
  });

  // R41-06: AccessibilitySettings(+Page) destructures `error` and renders
  // <ErrorState/> on it. The hook must surface the query error so a backend
  // failure shows the error UI instead of silently degrading to defaults.
  it('surfaces the query error when fetching preferences rejects', async () => {
    vi.mocked(analyticsApi.fetchAccessibilityPreferences).mockRejectedValueOnce(
      new Error('boom'),
    );
    const { result } = renderHook(() => useAccessibility(), { wrapper });
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error).toBeInstanceOf(Error);
  });
});
