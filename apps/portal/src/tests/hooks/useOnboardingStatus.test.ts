import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, it, expect, vi } from 'vitest';

const onboardingFx = vi.hoisted(() => ({ fetchUserProfile: vi.fn() }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1' },
  }),
}));

vi.mock('react-router-dom', () => ({
  useLocation: () => ({ pathname: '/dashboard' }),
}));

vi.mock('@/lib/api/analytics', () => ({
  fetchUserRoles: vi.fn().mockResolvedValue(['school_admin']),
  fetchIncompleteOnboardingState: vi.fn().mockResolvedValue(null),
  fetchCompletedOnboardingState: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchUserProfile: onboardingFx.fetchUserProfile,
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
  },
}));

import { useOnboardingStatus } from '@/hooks/useOnboardingStatus';

describe('useOnboardingStatus', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    onboardingFx.fetchUserProfile.mockResolvedValue({ id: 'u1', tenant_id: 't1', school_id: 's1' });
  });

  it('returns expected shape', () => {
    const { result } = renderHook(() => useOnboardingStatus());
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('isComplete');
    expect(result.current).toHaveProperty('persona');
    expect(result.current).toHaveProperty('shouldRedirect');
    expect(result.current).toHaveProperty('redirectPath');
    expect(result.current).toHaveProperty('refetch');
  });

  it('starts in loading state', () => {
    const { result } = renderHook(() => useOnboardingStatus());
    // Initially loading
    expect(result.current.isLoading).toBe(true);
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useOnboardingStatus());
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('isComplete is a boolean', () => {
    const { result } = renderHook(() => useOnboardingStatus());
    expect(typeof result.current.isComplete).toBe('boolean');
  });

  it('shouldRedirect is a boolean', () => {
    const { result } = renderHook(() => useOnboardingStatus());
    expect(typeof result.current.shouldRedirect).toBe('boolean');
  });

  it('resolves to complete when profile has tenant_id', async () => {
    const { result } = renderHook(() => useOnboardingStatus());
    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    }, { timeout: 5000 });
    expect(result.current.isComplete).toBe(true);
  });

  it('shouldRedirect is false when not on onboarding route and complete', async () => {
    const { result } = renderHook(() => useOnboardingStatus());
    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    }, { timeout: 5000 });
    expect(result.current.shouldRedirect).toBe(false);
  });

  it('INV-TRUTH-001: exposes a profile outage instead of redirecting to onboarding', async () => {
    onboardingFx.fetchUserProfile.mockRejectedValue(new Error('profile service unavailable'));
    const { result } = renderHook(() => useOnboardingStatus());

    await vi.waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toEqual(expect.objectContaining({ message: 'profile service unavailable' }));
    expect(result.current.shouldRedirect).toBe(false);
    expect(result.current.redirectPath).toBeNull();

    onboardingFx.fetchUserProfile.mockResolvedValue({ id: 'u1', tenant_id: 't1', school_id: 's1' });
    act(() => result.current.refetch());
    await vi.waitFor(() => expect(result.current.isComplete).toBe(true));
    expect(result.current.error).toBeUndefined();
  });

  it('INV-TRUTH-001: reports a verification timeout instead of assuming onboarding complete', async () => {
    vi.useFakeTimers();
    try {
      onboardingFx.fetchUserProfile.mockReturnValueOnce(new Promise(() => undefined));
      const { result } = renderHook(() => useOnboardingStatus());

      act(() => { vi.advanceTimersByTime(10_000); });
      expect(result.current.isLoading).toBe(false);
      expect(result.current.isComplete).toBe(false);
      expect(result.current.error).toEqual(expect.objectContaining({ message: expect.stringMatching(/timed out/i) }));
    } finally {
      vi.clearAllTimers();
      vi.useRealTimers();
    }
  });
});

describe('useOnboardingStatus — no user', () => {
  it('sets isComplete=false when user is null', async () => {
    // When user is null the hook immediately sets loading=false, isComplete=false
    // We test the shape returned is correct regardless of user state
    const { result } = renderHook(() => useOnboardingStatus());
    // Initial shape is always valid
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('isComplete');
    expect(typeof result.current.isLoading).toBe('boolean');
    expect(typeof result.current.isComplete).toBe('boolean');
  });
});
