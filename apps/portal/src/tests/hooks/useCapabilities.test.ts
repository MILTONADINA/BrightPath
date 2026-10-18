import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCapabilities } from '@/hooks/useCapabilities';
import * as AuthContext from '@/contexts/AuthContext';

const fetchHodCapabilities = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/hod', () => ({ fetchHodCapabilities }));

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({
    hasFeature: vi.fn(() => true),
    isLoading: false,
    entitlements: [],
  }),
}));

function renderCapabilities() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderHook(() => useCapabilities(), {
    wrapper: ({ children }) =>
      React.createElement(QueryClientProvider, { client }, children),
  });
}

describe('useCapabilities Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchHodCapabilities.mockResolvedValue({
      verifyGrades: false,
      departmentIds: [],
    });
  });

  describe('canAccessRoute', () => {
    it('should allow platform_admin to access platform routes', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'platform_admin' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'platform_admin'),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        getRoleHierarchy: vi.fn(() => 11),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      expect(result.current.canAccessRoute('/platform-admin')).toBe(true);
      expect(result.current.canAccessRoute('/platform-admin/dashboard')).toBe(
        true,
      );
      expect(result.current.canAccessRoute('/platform-admin/tenants')).toBe(
        true,
      );
      expect(
        result.current.canAccessRoute('/platform-admin/tenants/tenant-1'),
      ).toBe(true);
    });

    // R45: a tenant-scoped `admin` must NOT reach the platform-superadmin console
    // (/platform/tenants etc.) via the bare '/platform' prefix over-grant — but
    // must keep '/platform/plans' (its intended subscription-plans page).
    it('blocks a tenant admin from platform-superadmin routes but keeps /platform/plans', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'admin' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'admin'),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        getRoleHierarchy: vi.fn(() => 8),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      } as never);

      const { result } = renderCapabilities();

      expect(result.current.canAccessRoute('/platform/tenants')).toBe(false);
      expect(result.current.canAccessRoute('/platform/system-health')).toBe(
        false,
      );
      expect(result.current.canAccessRoute('/platform/plans')).toBe(true);
    });

    it('should block platform_admin from school routes', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'platform_admin' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'platform_admin'),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        getRoleHierarchy: vi.fn(() => 11),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      expect(result.current.canAccessRoute('/students')).toBe(false);
      expect(result.current.canAccessRoute('/staff')).toBe(false);
      expect(result.current.canAccessRoute('/grades')).toBe(false);
    });

    it.each([
      ['deputy_principal', '/admin/disciplinary'],
      ['senior_master', '/admin/activities'],
    ])(
      'keeps %s out of the communication hub while preserving its own work',
      (role, retainedRoute) => {
        vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
          user: { id: 'user1' },
          profile: { tenant_id: 'tenant1' },
          roles: [{ role }],
          isLoading: false,
          hasRole: vi.fn((candidate) => candidate === role),
          hasAnyRole: vi.fn(),
          hasPermission: vi.fn(),
          getRoleHierarchy: vi.fn(() => 6),
          signUp: vi.fn(),
          signIn: vi.fn(),
          signOut: vi.fn(),
          session: null,
        } as never);

        const { result } = renderCapabilities();

        expect(result.current.canAccessRoute(retainedRoute)).toBe(true);
        expect(result.current.canAccessRoute('/communication')).toBe(false);
        expect(result.current.canAccessRoute('/communication/hub')).toBe(false);
      },
    );

    it('should allow teacher to access teaching routes', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'teacher' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'teacher'),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        getRoleHierarchy: vi.fn(() => 5),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      expect(result.current.canAccessRoute('/dashboard')).toBe(true);
      expect(result.current.canAccessRoute('/teacher/home')).toBe(true);
      expect(result.current.canAccessRoute('/teacher/attendance')).toBe(true);
      expect(result.current.canAccessRoute('/teacher/grade-entry')).toBe(true);
    });

    it('should block teacher from admin routes', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'teacher' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'teacher'),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        getRoleHierarchy: vi.fn(() => 5),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      expect(result.current.canAccessRoute('/admin/users-roles')).toBe(false);
      expect(result.current.canAccessRoute('/settings/school')).toBe(false);
    });

    it('grants only the delegated grade route after server confirmation', async () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'teacher-delegate' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'teacher' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'teacher'),
      } as never);
      fetchHodCapabilities.mockResolvedValue({
        verifyGrades: true,
        departmentIds: ['dept-MATH'],
      });

      const { result } = renderCapabilities();
      expect(result.current.isCapabilityLoading).toBe(true);
      await waitFor(() => {
        expect(result.current.isCapabilityLoading).toBe(false);
      });
      expect(result.current.canAccessRoute('/hod/department-grades')).toBe(
        true,
      );
      expect(result.current.canPerformAction('verify_department_grades')).toBe(
        true,
      );
      expect(result.current.canAccessRoute('/hod/delegations')).toBe(false);
    });

    it('should allow parent to access parent routes only', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'parent' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'parent'),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        getRoleHierarchy: vi.fn(() => 3),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      expect(result.current.canAccessRoute('/dashboard')).toBe(true);
      expect(result.current.canAccessRoute('/parent/home')).toBe(true);
      expect(result.current.canAccessRoute('/parent/child-grades')).toBe(true);
      expect(result.current.canAccessRoute('/parent/child-attendance')).toBe(
        true,
      );

      // Should not access teaching or admin routes
      expect(result.current.canAccessRoute('/teacher/attendance')).toBe(false);
      expect(result.current.canAccessRoute('/students')).toBe(false);
    });
  });

  describe('getHomeRoute', () => {
    it('should return the organization dashboard for org_admin', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'org_admin' }],
        hasRole: vi.fn((role) => role === 'org_admin'),
      } as never);

      const { result } = renderCapabilities();

      expect(result.current.getHomeRoute()).toBe('/org/dashboard');
      expect(result.current.canAccessRoute('/admin/users-roles')).toBe(true);
    });

    it('should return platform-admin dashboard for platform_admin', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'platform_admin' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'platform_admin'),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        getRoleHierarchy: vi.fn(() => 11),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      expect(result.current.getHomeRoute()).toBe('/platform-admin');
    });

    it('should return owner dashboard for owner role', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'owner' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'owner'),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        getRoleHierarchy: vi.fn(() => 10),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      expect(result.current.getHomeRoute()).toBe('/owner/dashboard');
    });

    it('should return standard dashboard for teacher', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'teacher' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'teacher'),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        getRoleHierarchy: vi.fn(() => 5),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      expect(result.current.getHomeRoute()).toBe('/teacher/home');
    });
  });

  describe('canPerformAction', () => {
    it('should allow admin to create students', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'admin' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'admin'),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        getRoleHierarchy: vi.fn(() => 9),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      expect(result.current.canPerformAction('create_student')).toBe(true);
    });

    it('should block teacher from managing staff', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'teacher' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'teacher'),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        getRoleHierarchy: vi.fn(() => 5),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      expect(result.current.canPerformAction('create_staff')).toBe(false);
      expect(result.current.canPerformAction('invite_users')).toBe(false);
    });
  });

  describe('Multi-role scenarios', () => {
    it('should grant highest permissions when user has multiple roles', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'teacher' }, { role: 'hod' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'teacher' || role === 'hod'),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        getRoleHierarchy: vi.fn(() => 7),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      // Should have teacher capabilities
      expect(result.current.canAccessRoute('/teacher/attendance')).toBe(true);

      // Should also have HOD capabilities
      expect(result.current.canAccessRoute('/hod/department-grades')).toBe(
        true,
      );
    });

    it('should allow standalone principal (admin + principal roles) full access', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [{ role: 'admin' }, { role: 'principal' }],
        isLoading: false,
        hasRole: vi.fn((role) => role === 'admin' || role === 'principal'),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        getRoleHierarchy: vi.fn(() => 9),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      // Admin capabilities
      expect(result.current.canAccessRoute('/admin/users-roles')).toBe(true);
      expect(result.current.canAccessRoute('/students')).toBe(true);

      // Principal capabilities
      expect(result.current.canAccessRoute('/principal/approvals')).toBe(true);
      expect(result.current.canAccessRoute('/principal/grade-release')).toBe(
        true,
      );
    });
  });

  describe('Edge cases', () => {
    it('should handle user with no roles', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1' },
        roles: [],
        isLoading: false,
        hasRole: vi.fn(() => false),
        hasAnyRole: vi.fn(() => false),
        hasPermission: vi.fn(() => false),
        getRoleHierarchy: vi.fn(() => 0),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      expect(result.current.canAccessRoute('/dashboard')).toBe(false);
      expect(result.current.getHomeRoute()).toBe('/dashboard');
    });

    it('should handle null/undefined user', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        user: null,
        profile: null,
        roles: [],
        isLoading: false,
        hasRole: vi.fn(() => false),
        hasAnyRole: vi.fn(() => false),
        hasPermission: vi.fn(() => false),
        getRoleHierarchy: vi.fn(() => 0),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      });

      const { result } = renderCapabilities();

      expect(result.current.canAccessRoute('/dashboard')).toBe(false);
    });
  });
});
