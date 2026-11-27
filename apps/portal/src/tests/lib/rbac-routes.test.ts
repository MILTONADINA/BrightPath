/**
 * Per-role route access and landing route, driven through the REAL
 * `useCapabilities` hook.
 *
 * WHAT THIS REPLACES. This file used to open with
 *   import { canAccessRoute, getHomeRoute } from '@/hooks/useCapabilities';
 * — two bindings that module has never exported (its whole index is a type
 * re-export plus `useCapabilities`; the real `canAccessRoute` is a closure
 * INSIDE the hook). Below its 26 assertions it then declared its own
 * `canAccessRoute` and `getHomeRoute`, a fifteen-entry route table and an
 * if-ladder, written in the test file. Hoisting made those the bindings the
 * tests actually called, so all 26 passed against a private re-implementation
 * that no shipped code imports: the routes could be renamed, the ladder
 * reordered, or the hook deleted outright and this suite stays green.
 *
 * It now renders the hook the way RBACRoute.tsx consumes it and asserts on
 * `result.current.canAccessRoute(path)` / `result.current.getHomeRoute()`.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCapabilities } from '@/hooks/useCapabilities';
import * as AuthContext from '@/contexts/AuthContext';

const fetchHodCapabilities = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/hod', () => ({ fetchHodCapabilities }));

vi.mock('@/contexts/AuthContext');
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({
    hasFeature: vi.fn(() => true),
    isLoading: false,
    entitlements: [],
  }),
}));

function renderFor(roles: string[]) {
  vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
    user: { id: 'u1' },
    profile: { tenant_id: 't1' },
    roles: roles.map((role) => ({ role })),
    isLoading: false,
    hasRole: (role: string) => roles.includes(role),
    hasAnyRole: (wanted: string[]) => wanted.some((r) => roles.includes(r)),
    hasPermission: vi.fn(),
    getRoleHierarchy: vi.fn(() => 0),
  } as unknown as ReturnType<typeof AuthContext.useAuth>);

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => useCapabilities(), {
    wrapper: ({ children }) =>
      React.createElement(QueryClientProvider, { client }, children),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchHodCapabilities.mockResolvedValue({ verifyGrades: false, departmentIds: [] });
});

describe('RBAC route access (real useCapabilities)', () => {
  // Each role's own dashboard, from the role capability tables the app ships.
  const OWN_ROUTE: Array<[string, string]> = [
    ['admin', '/admin/dashboard'],
    ['principal', '/principal/dashboard'],
    ['teacher', '/teacher/home'],
    ['hod', '/hod/dashboard'],
    ['exam_officer', '/exam/dashboard'],
    ['finance', '/finance/dashboard'],
    ['parent', '/parent/home'],
    ['student', '/student/home'],
    ['owner', '/owner/dashboard'],
    ['platform_admin', '/platform-admin'],
  ];

  it.each(OWN_ROUTE)('%s can reach %s', (role, route) => {
    const { result } = renderFor([role]);
    expect(result.current.canAccessRoute(route)).toBe(true);
  });

  it.each(OWN_ROUTE)('a student cannot reach the %s route %s', (role, route) => {
    if (role === 'student') return;
    const { result } = renderFor(['student']);
    expect(result.current.canAccessRoute(route)).toBe(false);
  });

  it('a parent cannot reach admin or finance routes', () => {
    const { result } = renderFor(['parent']);
    expect(result.current.canAccessRoute('/admin/dashboard')).toBe(false);
    expect(result.current.canAccessRoute('/finance/dashboard')).toBe(false);
  });

  /**
   * The vendor entry is why a hand-written table is dangerous: vendor is rank 1
   * in the hierarchy but is explicitly "platform metrics only, no school data".
   */
  it('vendor reaches its subscription surface and nothing tenant-owned', () => {
    const { result } = renderFor(['vendor']);
    expect(result.current.canAccessRoute('/platform-admin/subscriptions')).toBe(true);
    expect(result.current.canAccessRoute('/admin/dashboard')).toBe(false);
    expect(result.current.canAccessRoute('/finance/dashboard')).toBe(false);
    expect(result.current.canAccessRoute('/student/home')).toBe(false);
  });

  it('platform_admin does not thereby inherit a tenant admin surface', () => {
    const { result } = renderFor(['platform_admin']);
    expect(result.current.canAccessRoute('/platform-admin/tenants')).toBe(true);
    expect(result.current.canAccessRoute('/admin/dashboard')).toBe(false);
  });

  it('a role with no capability entry reaches nothing', () => {
    const { result } = renderFor(['some_unmapped_role']);
    expect(result.current.canAccessRoute('/admin/dashboard')).toBe(false);
    expect(result.current.canAccessRoute('/dashboard')).toBe(false);
  });

  it('matches child paths under an allowed prefix, not by substring', () => {
    const { result } = renderFor(['admin']);
    expect(result.current.canAccessRoute('/admin/dashboard/')).toBe(true);
    expect(result.current.canAccessRoute('/admin/dashboard/students')).toBe(true);
    // A sibling that merely SHARES a prefix must not be admitted.
    expect(result.current.canAccessRoute('/admin/dashboard-secret')).toBe(false);
  });

  it('combines the routes of every held role', () => {
    const { result } = renderFor(['teacher', 'finance']);
    expect(result.current.canAccessRoute('/teacher/home')).toBe(true);
    expect(result.current.canAccessRoute('/finance/dashboard')).toBe(true);
  });
});

describe('getHomeRoute (real useCapabilities)', () => {
  const LANDING: Array<[string, string]> = [
    ['platform_admin', '/platform-admin'],
    ['vendor', '/vendor/dashboard'],
    ['owner', '/owner/dashboard'],
    ['admin', '/admin/dashboard'],
    ['principal', '/principal/dashboard'],
    ['exam_officer', '/exam/dashboard'],
    ['hod', '/hod/dashboard'],
    ['finance', '/finance/dashboard'],
    ['teacher', '/teacher/home'],
    ['parent', '/parent/home'],
    ['student', '/student/home'],
  ];

  it.each(LANDING)('%s lands on %s', (role, route) => {
    const { result } = renderFor([role]);
    expect(result.current.getHomeRoute()).toBe(route);
  });

  it('falls back to /dashboard for an unmapped role', () => {
    const { result } = renderFor(['some_unmapped_role']);
    expect(result.current.getHomeRoute()).toBe('/dashboard');
  });

  it('resolves precedence when several roles are held', () => {
    // The ladder is ordered; platform_admin outranks everything below it.
    expect(renderFor(['teacher', 'platform_admin']).result.current.getHomeRoute()).toBe(
      '/platform-admin',
    );
    expect(renderFor(['teacher', 'admin']).result.current.getHomeRoute()).toBe(
      '/admin/dashboard',
    );
    expect(renderFor(['admin', 'principal']).result.current.getHomeRoute()).toBe(
      '/admin/dashboard',
    );
  });
});

describe('previously unowned registered routes', () => {
  const ADMIN_PAGES = ['/admin/enrollments', '/admin/student-import', '/admin/system-notifications'];
  const ADMIN_OWNERS = ['admin', 'school_admin'];

  // Owners of /admin/enrollment, /students bulk import and the admin system pages
  // are the same two roles in roles-admin.ts.
  it.each(ADMIN_PAGES.flatMap((path) => ADMIN_OWNERS.map((role) => [role, path])))(
    '%s can reach %s',
    (role, path) => {
      expect(renderFor([role]).result.current.canAccessRoute(path)).toBe(true);
    },
  );

  it.each(ADMIN_PAGES.flatMap((path) => ['teacher', 'principal', 'student'].map((role) => [role, path])))(
    '%s cannot reach %s',
    (role, path) => {
      expect(renderFor([role]).result.current.canAccessRoute(path)).toBe(false);
    },
  );

  // Mirrors backend grades-verification.controller.ts: verify-hod (HOD, ADMIN,
  // PRINCIPAL, DEPUTY_PRINCIPAL), verify-exam-officer (EXAM_OFFICER, ADMIN,
  // PRINCIPAL), release/reject (ADMIN, PRINCIPAL, HOD). school_admin aliases admin.
  it.each(['admin', 'school_admin', 'principal', 'deputy_principal', 'hod', 'exam_officer'])(
    '%s can reach /grading/verification',
    (role) => {
      expect(renderFor([role]).result.current.canAccessRoute('/grading/verification')).toBe(true);
    },
  );

  it.each(['teacher', 'student', 'parent', 'finance'])(
    '%s cannot reach /grading/verification',
    (role) => {
      expect(renderFor([role]).result.current.canAccessRoute('/grading/verification')).toBe(false);
    },
  );

  it('does not widen /grading/verification into the rest of /grading', () => {
    expect(renderFor(['hod']).result.current.canAccessRoute('/grading/rubrics')).toBe(false);
  });

  it.each(['admin', 'teacher', 'student', 'parent', 'finance', 'some_unmapped_role'])(
    '/notifications is universal: %s can reach it',
    (role) => {
      expect(renderFor([role]).result.current.canAccessRoute('/notifications')).toBe(true);
    },
  );

  it('universal /notifications does not open sibling prefixes', () => {
    expect(renderFor(['student']).result.current.canAccessRoute('/notifications-admin')).toBe(false);
  });
});
