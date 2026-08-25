/**
 * Extended coverage tests for useCapabilities hook
 *
 * Tests additional roles not covered in the existing useCapabilities.test.ts:
 * canUseFeature, canPerformAction, getHomeRoute for all roles,
 * and edge cases in canAccessRoute.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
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
    hasFeature: vi.fn(() => Promise.resolve(true)),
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

function mockAuth(roleName: string) {
  vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
    user: { id: 'user1' },
    profile: { tenant_id: 'tenant1' },
    roles: [{ role: roleName }],
    isLoading: false,
    hasRole: vi.fn((role) => role === roleName),
    hasAnyRole: vi.fn(),
    hasPermission: vi.fn(),
    getRoleHierarchy: vi.fn(() => 5),
    signUp: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
    session: null,
  } as any);
}

function mockMultiRoleAuth(roleNames: string[]) {
  vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
    user: { id: 'user1' },
    profile: { tenant_id: 'tenant1' },
    roles: roleNames.map((role) => ({ role })),
    isLoading: false,
    hasRole: vi.fn((role) => roleNames.includes(role)),
    hasAnyRole: vi.fn(),
    hasPermission: vi.fn(),
    getRoleHierarchy: vi.fn(() => 5),
    signUp: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
    session: null,
  } as any);
}

describe('useCapabilities Extended Coverage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchHodCapabilities.mockResolvedValue({
      verifyGrades: false,
      departmentIds: [],
    });
  });

  // ============================================================================
  // canAccessRoute — Edge Cases
  // ============================================================================

  describe('canAccessRoute edge cases', () => {
    it('should strip trailing slashes for matching', () => {
      mockAuth('admin');
      const { result } = renderCapabilities();
      expect(result.current.canAccessRoute('/dashboard/')).toBe(true);
      expect(result.current.canAccessRoute('/dashboard')).toBe(true);
    });

    it('should not match partial route names (e.g., /admin does not match /admin-xyz)', () => {
      mockAuth('admin');
      const { result } = renderCapabilities();
      // /admin is in routes, but /admin-xyz should NOT match
      expect(result.current.canAccessRoute('/admin-xyz')).toBe(false);
    });

    it('should support prefix matching (/admin matches /admin/dashboard)', () => {
      mockAuth('admin');
      const { result } = renderCapabilities();
      expect(result.current.canAccessRoute('/admin/dashboard')).toBe(true);
    });

    it('should deny access to unrecognized routes', () => {
      mockAuth('student');
      const { result } = renderCapabilities();
      expect(result.current.canAccessRoute('/secret-area')).toBe(false);
    });

    it('routes org_admin to the organization-scoped user-role workflow', () => {
      mockAuth('org_admin');
      const { result } = renderCapabilities();
      expect(result.current.canAccessRoute('/admin/users-roles')).toBe(true);
      expect(result.current.canPerformAction('assign_roles')).toBe(true);
    });

    it('preserves user-role management access for an admitted admin', () => {
      mockAuth('admin');
      const { result } = renderCapabilities();
      expect(result.current.canAccessRoute('/admin/users-roles')).toBe(true);
    });

    it('admits the bursar to the Trend Analysis route advertised on their dashboard', () => {
      mockAuth('bursar');
      const { result } = renderCapabilities();
      expect(result.current.canAccessRoute('/finance/analytics')).toBe(true);
    });

    it('should grant the canonical hod_tvet role its department routes', () => {
      mockAuth('hod_tvet');
      const { result } = renderCapabilities();
      expect(result.current.canAccessRoute('/tvet/hod/dashboard')).toBe(true);
      expect(result.current.canPerformAction('assign_instructor')).toBe(true);
    });
  });

  // ============================================================================
  // canPerformAction
  // ============================================================================

  describe('canPerformAction', () => {
    it('should allow admin actions', () => {
      mockAuth('admin');
      const { result } = renderCapabilities();
      expect(result.current.canPerformAction('create_student')).toBe(true);
      expect(result.current.canPerformAction('assign_roles')).toBe(true);
    });

    it('should deny teacher from admin actions', () => {
      mockAuth('teacher');
      const { result } = renderCapabilities();
      expect(result.current.canPerformAction('create_student')).toBe(false);
      expect(result.current.canPerformAction('assign_roles')).toBe(false);
    });

    it('should allow teacher-specific actions', () => {
      mockAuth('teacher');
      const { result } = renderCapabilities();
      expect(result.current.canPerformAction('take_attendance')).toBe(true);
      expect(result.current.canPerformAction('submit_grades')).toBe(true);
    });

    it('should allow parent actions', () => {
      mockAuth('parent');
      const { result } = renderCapabilities();
      expect(result.current.canPerformAction('view_child_grades')).toBe(true);
      expect(result.current.canPerformAction('pay_fees')).toBe(true);
    });

    it('should deny unknown action', () => {
      mockAuth('admin');
      const { result } = renderCapabilities();
      expect(result.current.canPerformAction('fly_to_moon')).toBe(false);
    });
  });

  // ============================================================================
  // canUseFeature
  // ============================================================================

  describe('canUseFeature', () => {
    it('should check role feature AND plan entitlement', async () => {
      mockAuth('admin');
      const { result } = renderCapabilities();
      const canUse = await result.current.canUseFeature('manage_students');
      expect(canUse).toBe(true);
    });

    it('should deny feature not in role capabilities', async () => {
      mockAuth('student');
      const { result } = renderCapabilities();
      const canUse = await result.current.canUseFeature('manage_students');
      expect(canUse).toBe(false);
    });
  });

  // ============================================================================
  // getHomeRoute — All roles
  // ============================================================================

  describe('getHomeRoute', () => {
    const roleToRoute: [string, string][] = [
      ['platform_admin', '/platform-admin'],
      ['vendor', '/vendor/dashboard'],
      ['owner', '/owner/dashboard'],
      ['school_owner', '/owner/dashboard'],
      ['admin', '/admin/dashboard'],
      ['school_admin', '/admin/dashboard'],
      ['principal', '/principal/dashboard'],
      ['vice_chancellor', '/university/vc/dashboard'],
      ['dean', '/university/dean/dashboard'],
      ['department_chair', '/university/department-chair/dashboard'],
      ['registrar', '/university/registrar/dashboard'],
      ['lecturer', '/university/lecturer/dashboard'],
      ['tvet_principal', '/tvet/principal/dashboard'],
      ['hod_tvet', '/tvet/hod/dashboard'],
      ['industrial_liaison', '/tvet/liaison/dashboard'],
      ['instructor', '/tvet/instructor/dashboard'],
      ['workshop_supervisor', '/tvet/workshop/dashboard'],
      ['security', '/security/dashboard'],
      ['matron', '/matron/dashboard'],
      ['warden', '/warden/dashboard'],
      ['deputy_vice_chancellor', '/university/dvc/dashboard'],
      ['librarian', '/librarian/dashboard'],
      ['bursar', '/bursar/dashboard'],
      ['games_master', '/sports/dashboard'],
      ['patron', '/sports/dashboard'],
      ['lab_technician', '/lab/dashboard'],
      ['transport_officer', '/transport/dashboard'],
      ['maintenance_officer', '/maintenance/dashboard'],
      ['cook', '/catering/dashboard'],
      ['store_keeper', '/stores/dashboard'],
      ['exam_officer', '/exam/dashboard'],
      ['hod', '/hod/dashboard'],
      ['nurse', '/nurse/dashboard'],
      ['counselor', '/counselor/dashboard'],
      ['finance', '/finance/dashboard'],
      ['teacher', '/teacher/home'],
      ['parent', '/parent/home'],
      ['student', '/student/home'],
    ];

    roleToRoute.forEach(([role, expected]) => {
      it(`should return "${expected}" for role "${role}"`, () => {
        mockAuth(role);
        const { result } = renderCapabilities();
        expect(result.current.getHomeRoute()).toBe(expected);
      });
    });

    it('should fallback to /dashboard for unknown role', () => {
      mockAuth('unknown_role');
      const { result } = renderCapabilities();
      expect(result.current.getHomeRoute()).toBe('/dashboard');
    });

    it('should return /admin/dashboard for admin+principal combo', () => {
      mockMultiRoleAuth(['admin', 'principal']);
      const { result } = renderCapabilities();
      expect(result.current.getHomeRoute()).toBe('/admin/dashboard');
    });
  });

  // ============================================================================
  // Multi-role merging
  // ============================================================================

  describe('multi-role capabilities merging', () => {
    it('should merge capabilities from multiple roles', () => {
      mockMultiRoleAuth(['teacher', 'parent']);
      const { result } = renderCapabilities();
      // Teacher routes
      expect(result.current.canAccessRoute('/teacher/home')).toBe(true);
      // Parent routes
      expect(result.current.canAccessRoute('/parent/home')).toBe(true);
      // Combined actions
      expect(result.current.canPerformAction('take_attendance')).toBe(true);
      expect(result.current.canPerformAction('pay_fees')).toBe(true);
    });

    it('should deduplicate merged routes', () => {
      mockMultiRoleAuth(['admin', 'school_admin']);
      const { result } = renderCapabilities();
      const dashboardCount = result.current.capabilities.routes.filter(
        (r) => r === '/dashboard',
      ).length;
      expect(dashboardCount).toBe(1);
    });
  });

  // ============================================================================
  // University & TVET role route coverage
  // ============================================================================

  describe('university roles', () => {
    it('vice_chancellor should access all university routes', () => {
      mockAuth('vice_chancellor');
      const { result } = renderCapabilities();
      expect(result.current.canAccessRoute('/university/vc/dashboard')).toBe(
        true,
      );
      expect(result.current.canAccessRoute('/university/dean/dashboard')).toBe(
        true,
      );
    });

    it('lecturer should have limited access', () => {
      mockAuth('lecturer');
      const { result } = renderCapabilities();
      expect(
        result.current.canAccessRoute('/university/lecturer/dashboard'),
      ).toBe(true);
      expect(result.current.canAccessRoute('/university/vc/dashboard')).toBe(
        false,
      );
    });
  });

  describe('TVET roles', () => {
    it('tvet_principal should access all TVET routes', () => {
      mockAuth('tvet_principal');
      const { result } = renderCapabilities();
      expect(result.current.canAccessRoute('/tvet/principal/dashboard')).toBe(
        true,
      );
      expect(result.current.canAccessRoute('/tvet/instructor/dashboard')).toBe(
        true,
      );
    });

    it.each(['instructor', 'chief_instructor'])(
      '%s can reach the unit and assessment prerequisites its workflow advertises',
      (role) => {
        mockAuth(role);
        const { result } = renderCapabilities();
        expect(result.current.canAccessRoute('/tvet/units')).toBe(true);
        expect(result.current.canAccessRoute('/tvet/assessments')).toBe(true);
        expect(result.current.canPerformAction('create_assessment')).toBe(true);
      },
    );

    it('workshop_supervisor should access workshop routes', () => {
      mockAuth('workshop_supervisor');
      const { result } = renderCapabilities();
      expect(result.current.canAccessRoute('/tvet/workshop/dashboard')).toBe(
        true,
      );
      expect(result.current.canPerformAction('log_maintenance')).toBe(true);
    });
  });

  // ============================================================================
  // Support staff roles
  // ============================================================================

  describe('support staff roles', () => {
    it('canonical security role should access security dashboard', () => {
      mockAuth('security');
      const { result } = renderCapabilities();
      expect(result.current.canAccessRoute('/security/dashboard')).toBe(true);
      expect(result.current.canPerformAction('check_in_visitor')).toBe(true);
    });

    it.each(['security_officer', 'dvc', 'tvet_instructor', 'it_support'])(
      'does not revive the phantom role %s',
      (role) => {
        mockAuth(role);
        const { result } = renderCapabilities();
        expect(result.current.capabilities.routes).toEqual([]);
        expect(result.current.getHomeRoute()).toBe('/dashboard');
      },
    );

    it('cleaner has minimal access', () => {
      mockAuth('cleaner');
      const { result } = renderCapabilities();
      expect(result.current.canAccessRoute('/dashboard')).toBe(true);
      expect(result.current.capabilities.features).toEqual([]);
      expect(result.current.canPerformAction('report_issue')).toBe(true);
    });

    it('driver has transport view access', () => {
      mockAuth('driver');
      const { result } = renderCapabilities();
      expect(result.current.canAccessRoute('/transport/dashboard')).toBe(true);
      expect(result.current.canPerformAction('view_route')).toBe(true);
    });
  });
});
