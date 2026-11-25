/**
 * Tests for useAuthRedirect hook
 *
 * Tests role-based redirect logic for the Auth page.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

// ---------- mocks ----------

const mockNavigate = vi.fn();
const mockToast = vi.fn();
let mockLocationState: Record<string, unknown> = {};

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => ({ state: mockLocationState }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

let mockAuthValue: Record<string, unknown> = {};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mockAuthValue,
}));

// OWNER-GRANT-001 A: a settled projection with no granted operation, so the
// role-only cases below are a principal with neither roles nor grants.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => {
  const settled = { status: 'ready', admitted: new Set<string>(), fetchedAtMs: Date.now() };
  return { useCapabilityProjection: () => settled };
});

import { useAuthRedirect } from '@/hooks/useAuthRedirect';

describe('useAuthRedirect', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mockLocationState = {};
    mockAuthValue = {
      user: null,
      hasRole: null,
      isLoading: false,
      roles: [],
      profile: null,
    };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns loading state when auth is loading', () => {
    mockAuthValue = { user: null, hasRole: null, isLoading: true, roles: [], profile: null };
    const { result } = renderHook(() => useAuthRedirect());
    expect(result.current.isLoading).toBe(true);
    expect(result.current.user).toBeNull();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('does not redirect when no user', () => {
    mockAuthValue = { user: null, hasRole: null, isLoading: false, roles: [], profile: null };
    renderHook(() => useAuthRedirect());
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('redirects platform_admin to /platform-admin/dashboard', async () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (r: string) => r === 'platform_admin',
      isLoading: false,
      roles: ['platform_admin'],
      profile: { id: 'u1', tenant_id: 't1', onboarding_complete: true },
    };
    renderHook(() => useAuthRedirect());
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/platform-admin/dashboard', { replace: true });
    });
  });

  it('redirects org_admin to its registered organization dashboard', async () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (role: string) => role === 'org_admin',
      isLoading: false,
      roles: ['org_admin'],
      profile: { id: 'u1', tenant_id: 't1', onboarding_complete: true },
    };

    renderHook(() => useAuthRedirect());

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/org/dashboard', { replace: true });
    });
  });

  it('redirects school_owner to /admin/dashboard', async () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (r: string) => r === 'school_owner',
      isLoading: false,
      roles: ['school_owner'],
      profile: { id: 'u1', tenant_id: 't1', onboarding_complete: true },
    };
    renderHook(() => useAuthRedirect());
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/admin/dashboard', { replace: true });
    });
  });

  it('redirects school_admin to /admin/dashboard', async () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (r: string) => r === 'school_admin',
      isLoading: false,
      roles: ['school_admin'],
      profile: { id: 'u1', tenant_id: 't1', onboarding_complete: true },
    };
    renderHook(() => useAuthRedirect());
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/admin/dashboard', { replace: true });
    });
  });

  it('redirects teacher to /teacher/home', async () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (r: string) => r === 'teacher',
      isLoading: false,
      roles: ['teacher'],
      profile: { id: 'u1', tenant_id: 't1', onboarding_complete: true },
    };
    renderHook(() => useAuthRedirect());
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/teacher/home', { replace: true });
    });
  });

  it('redirects student to /student/home', async () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (r: string) => r === 'student',
      isLoading: false,
      roles: ['student'],
      profile: { id: 'u1', tenant_id: 't1', onboarding_complete: true },
    };
    renderHook(() => useAuthRedirect());
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/student/home', { replace: true });
    });
  });

  it('redirects parent to /parent/home', async () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (r: string) => r === 'parent',
      isLoading: false,
      roles: ['parent'],
      profile: { id: 'u1', tenant_id: 't1', onboarding_complete: true },
    };
    renderHook(() => useAuthRedirect());
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/parent/home', { replace: true });
    });
  });

  it('redirects finance_officer to /finance/dashboard', async () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (r: string) => r === 'finance_officer',
      isLoading: false,
      roles: ['finance_officer'],
      profile: { id: 'u1', tenant_id: 't1', onboarding_complete: true },
    };
    renderHook(() => useAuthRedirect());
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/finance/dashboard', { replace: true });
    });
  });

  it('redirects to setup-required when admin without tenant_id and not complete', async () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (r: string) => r === 'school_admin',
      isLoading: false,
      roles: ['school_admin'],
      profile: { id: 'u1', onboarding_complete: false },
    };
    renderHook(() => useAuthRedirect());
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/setup-required', { replace: true });
    });
  });

  it('uses from path when available and not /auth', async () => {
    mockLocationState = { from: { pathname: '/admin/students' } };
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (_r: string) => false,
      isLoading: false,
      roles: ['viewer'],
      profile: { id: 'u1', tenant_id: 't1', onboarding_complete: true },
    };
    renderHook(() => useAuthRedirect());
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/admin/students', { replace: true });
    });
  });

  it('ignores from path that contains /auth', async () => {
    mockLocationState = { from: { pathname: '/auth/login' } };
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (_r: string) => false,
      isLoading: false,
      roles: ['norole'],
      profile: { id: 'u1', tenant_id: 't1', onboarding_complete: true },
    };
    renderHook(() => useAuthRedirect());
    await waitFor(() => {
      // Should go to admin dashboard since user has tenant_id but no matched role
      expect(mockNavigate).toHaveBeenCalledWith('/admin/dashboard', { replace: true });
    });
  });

  it('redirects to setup-required when no roles and no tenant_id', async () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (_r: string) => false,
      isLoading: false,
      roles: ['unknown_role'],
      profile: { id: 'u1', onboarding_complete: false },
    };
    renderHook(() => useAuthRedirect());
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/setup-required', { replace: true });
    });
  });

  it('redirects a tenant user to account diagnosis when role loading settles empty', async () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (_r: string) => false,
      isLoading: false,
      roles: [],
      profile: { id: 'u1', tenant_id: 't1', onboarding_complete: true },
    };

    renderHook(() => useAuthRedirect());

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/setup-required', { replace: true });
    });
  });

  it('waits for profile before redirecting', () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (r: string) => r === 'teacher',
      isLoading: false,
      roles: ['teacher'],
      profile: null, // profile not loaded yet
    };
    renderHook(() => useAuthRedirect());
    // Should not redirect immediately - waiting for profile
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('proceeds after profile wait expires (6s timeout)', async () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (_r: string) => false,
      isLoading: false,
      roles: [],
      profile: null,
    };
    renderHook(() => useAuthRedirect());

    // Advance past 6-second timeout
    act(() => {
      vi.advanceTimersByTime(7000);
    });

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/setup-required', { replace: true });
    });
  });

  it('sets showRedirectMessage when redirecting', async () => {
    mockAuthValue = {
      user: { id: 'u1' },
      hasRole: (r: string) => r === 'student',
      isLoading: false,
      roles: ['student'],
      profile: { id: 'u1', tenant_id: 't1' },
    };
    const { result } = renderHook(() => useAuthRedirect());
    await waitFor(() => {
      expect(result.current.showRedirectMessage).toBe(true);
    });
  });
});
