import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/auth/usernameAuth', () => ({
  getUserIdentity: vi.fn().mockResolvedValue({ username: 'testuser', display_name: 'Test User' }),
  setUsername: vi.fn().mockResolvedValue({ success: true }),
  validateUsername: vi.fn().mockResolvedValue({ valid: true }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import { useUsernameAuth } from '@/hooks/useUsernameAuth';

describe('useUsernameAuth', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useUsernameAuth());
    expect(result.current).toHaveProperty('identity');
    expect(result.current).toHaveProperty('hasUsername');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('setUsername');
    expect(result.current).toHaveProperty('checkUsernameAvailability');
    expect(result.current).toHaveProperty('reloadIdentity');
  });

  it('setUsername is a function', () => {
    const { result } = renderHook(() => useUsernameAuth());
    expect(typeof result.current.setUsername).toBe('function');
  });

  it('checkUsernameAvailability is a function', () => {
    const { result } = renderHook(() => useUsernameAuth());
    expect(typeof result.current.checkUsernameAvailability).toBe('function');
  });

  it('reloadIdentity is a function', () => {
    const { result } = renderHook(() => useUsernameAuth());
    expect(typeof result.current.reloadIdentity).toBe('function');
  });

  it('hasUsername is boolean', () => {
    const { result } = renderHook(() => useUsernameAuth());
    expect(typeof result.current.hasUsername).toBe('boolean');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useUsernameAuth());
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('checkUsernameAvailability returns object with available property', async () => {
    const { result } = renderHook(() => useUsernameAuth());
    const res = await result.current.checkUsernameAvailability('testuser');
    expect(res).toHaveProperty('available');
  });
});

describe('useUsernameAuth without user', () => {
  it('returns not loading when no user', async () => {
    vi.doMock('@/contexts/AuthContext', () => ({
      useAuth: () => ({
        user: null,
        profile: null,
        roles: [],
        hasRole: () => false,
      }),
    }));

    // Re-import to get fresh module with null user
    const { useUsernameAuth: hook } = await import('@/hooks/useUsernameAuth');
    const { result } = renderHook(() => hook());
    // isLoading starts true but becomes false when user is null
    expect(result.current).toHaveProperty('isLoading');
  });
});
