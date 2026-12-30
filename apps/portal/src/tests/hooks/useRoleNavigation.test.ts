import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

// Track which routes canAccessRoute allows
let accessibleRoutes: string[] = [];
let mockHomeRoute = '/dashboard';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    roles: [{ role: 'admin' }],
    profile: { id: 'user1', email: 'test@test.com' },
    hasRole: vi.fn(),
  })),
}));

vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: vi.fn(() => ({
    canAccessRoute: vi.fn((route: string) => accessibleRoutes.some(r => route.startsWith(r))),
    getHomeRoute: vi.fn(() => mockHomeRoute),
  })),
}));

vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: vi.fn(() => ({
    subscription: null,
    hasFeature: vi.fn(() => true),
  })),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

import { useAuth } from '@/contexts/AuthContext';
import { useRoleNavigation } from '@/hooks/useRoleNavigation';

describe('useRoleNavigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    accessibleRoutes = [];
    mockHomeRoute = '/dashboard';
  });

  // =========================================================================
  // PRIMARY ROLE DETECTION
  // =========================================================================

  describe('primaryRole', () => {
    it('recognizes org_admin as the organization role', () => {
      vi.mocked(useAuth).mockReturnValue({
        roles: [{ role: 'org_admin' }],
        profile: { id: 'u1', email: 'org@test.com' },
        hasRole: vi.fn(),
      } as never);

      const { result } = renderHook(() => useRoleNavigation());

      expect(result.current.primaryRole).toBe('org_admin');
    });

    it('should determine primary role from hierarchy', () => {
      vi.mocked(useAuth).mockReturnValue({
        roles: [{ role: 'teacher' }, { role: 'admin' }],
        profile: { id: 'u1', email: 'test@test.com' },
        hasRole: vi.fn(),
      } as never);

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.primaryRole).toBe('admin');
    });

    it('should return platform_admin as highest role', () => {
      vi.mocked(useAuth).mockReturnValue({
        roles: [{ role: 'admin' }, { role: 'platform_admin' }],
        profile: { id: 'u1', email: 'test@test.com' },
        hasRole: vi.fn(),
      } as never);

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.primaryRole).toBe('platform_admin');
    });

    it('should return vendor at same level as platform_admin', () => {
      vi.mocked(useAuth).mockReturnValue({
        roles: [{ role: 'vendor' }],
        profile: { id: 'u1', email: 'test@test.com' },
        hasRole: vi.fn(),
      } as never);

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.primaryRole).toBe('vendor');
    });

    it('should return student for student-only role', () => {
      vi.mocked(useAuth).mockReturnValue({
        roles: [{ role: 'student' }],
        profile: { id: 'u1', email: 'test@test.com' },
        hasRole: vi.fn(),
      } as never);

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.primaryRole).toBe('student');
    });

    it('recognizes roles that are present only in the canonical hierarchy', () => {
      vi.mocked(useAuth).mockReturnValue({
        roles: [{ role: 'bursar' }],
        profile: { id: 'u1', email: 'bursar@test.com' },
        hasRole: vi.fn(),
      } as never);

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.primaryRole).toBe('bursar');
    });

    it('uses the canonical lower-number authority ordering', () => {
      vi.mocked(useAuth).mockReturnValue({
        roles: [{ role: 'tvet_principal' }, { role: 'owner' }],
        profile: { id: 'u1', email: 'owner@test.com' },
        hasRole: vi.fn(),
      } as never);

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.primaryRole).toBe('owner');
    });

    it('should return empty string for no roles', () => {
      vi.mocked(useAuth).mockReturnValue({
        roles: [],
        profile: { id: 'u1', email: 'test@test.com' },
        hasRole: vi.fn(),
      } as never);

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.primaryRole).toBe('');
    });

    it('should handle university roles in hierarchy', () => {
      vi.mocked(useAuth).mockReturnValue({
        roles: [{ role: 'lecturer' }, { role: 'dean' }],
        profile: { id: 'u1', email: 'test@test.com' },
        hasRole: vi.fn(),
      } as never);

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.primaryRole).toBe('dean');
    });

    it('should handle TVET roles in hierarchy', () => {
      vi.mocked(useAuth).mockReturnValue({
        roles: [{ role: 'tvet_instructor' }, { role: 'tvet_principal' }],
        profile: { id: 'u1', email: 'test@test.com' },
        hasRole: vi.fn(),
      } as never);

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.primaryRole).toBe('tvet_principal');
    });

    it('should rank the canonical hod_tvet role above an instructor role', () => {
      vi.mocked(useAuth).mockReturnValue({
        roles: [{ role: 'tvet_instructor' }, { role: 'hod_tvet' }],
        profile: { id: 'u1', email: 'hod@test.com' },
        hasRole: vi.fn(),
      } as never);

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.primaryRole).toBe('hod_tvet');
    });
  });

  // =========================================================================
  // NAVIGATION ITEMS — PLATFORM ADMIN
  // =========================================================================

  describe('platform admin navigation', () => {
    it('includes registered platform workflows without a phantom deployment control', () => {
      accessibleRoutes = ['/platform-admin'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Platform');
      expect(labels).toContain('Tenants');
      expect(labels).toContain('Subscriptions');
      expect(labels).toContain('Transfers');
      expect(labels).toContain('Presets');
      expect(labels).toContain('Feature Flags');
      // INV-TRUTH-003 / INV-CONTRACT-027: deployments are external release
      // operations, not a registered portal capability.
      expect(labels).not.toContain('Deployments');
      expect(result.current.navigationItems.map(i => i.href)).not.toContain('/platform-admin/deployments');
      expect(labels).toContain('Audit Logs');
      expect(labels).not.toContain('Payment Settings');
    });
  });

  describe('vendor navigation', () => {
    it('keeps the vendor on its registered, capability-owned workflow', () => {
      accessibleRoutes = ['/vendor'];
      mockHomeRoute = '/vendor/dashboard';

      const { result } = renderHook(() => useRoleNavigation());

      expect(result.current.homeRoute).toBe('/vendor/dashboard');
      expect(result.current.navigationItems).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ label: 'Vendor', href: '/vendor/dashboard' }),
          expect.objectContaining({ label: 'Transfer Requests', href: '/vendor/transfer-requests' }),
        ]),
      );
    });
  });

  // =========================================================================
  // NAVIGATION ITEMS — OWNER
  // =========================================================================

  describe('owner navigation', () => {
    it('should include owner items', () => {
      accessibleRoutes = ['/owner'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Owner');
      expect(labels).toContain('Schools');
      expect(labels).toContain('Assign Principals');
      expect(labels).toContain('Billing');
      expect(labels).toContain('Settings');
    });
  });

  describe('organization admin navigation', () => {
    it('includes the organization dashboard', () => {
      accessibleRoutes = ['/org'];

      const { result } = renderHook(() => useRoleNavigation());

      expect(result.current.navigationItems).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            label: 'Organization',
            href: '/org/dashboard',
          }),
        ])
      );
    });
  });

  // =========================================================================
  // NAVIGATION ITEMS — ADMIN
  // =========================================================================

  describe('admin navigation', () => {
    it('should include admin items', () => {
      accessibleRoutes = ['/admin'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Admin');
      expect(labels).toContain('Users & Roles');
      expect(labels).toContain('School Settings');
      expect(labels).toContain('Academic Structure');
      expect(labels).toContain('Grading Policy');
      expect(labels).toContain('Subjects');
      expect(labels).toContain('Classes');
      expect(labels).toContain('Enrollment');
      expect(labels).toContain('Transport');
      expect(labels).toContain('Disciplinary');
      expect(labels).toContain('Activities');
      expect(labels).toContain('Boarding');
      expect(labels).toContain('Exams');
      expect(labels).toContain('Assets');
      expect(labels).toContain('Integrations');
      expect(labels).toContain('Communications');
      expect(labels).toContain('Data Tools');
    });
  });

  // =========================================================================
  // NAVIGATION ITEMS — TEACHER
  // =========================================================================

  describe('teacher navigation', () => {
    it('should include teacher items', () => {
      accessibleRoutes = ['/teacher'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Teaching');
      expect(labels).toContain('My Classes');
      expect(labels).toContain('Attendance');
      expect(labels).toContain('Assessments');
      expect(labels).toContain('Grade Entry');
      expect(labels).toContain('Materials');
      expect(labels).toContain('Timetable');
      expect(labels).toContain('Messages');
      expect(labels).toContain('Analytics');
    });
  });

  // =========================================================================
  // NAVIGATION ITEMS — STUDENT
  // =========================================================================

  describe('student navigation', () => {
    it('should include student items', () => {
      accessibleRoutes = ['/student'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Student');
      expect(labels).toContain('Grades');
      expect(labels).toContain('Attendance');
      expect(labels).toContain('Timetable');
      expect(labels).toContain('Materials');
      expect(labels).toContain('Fees');
      expect(labels).toContain('Announcements');
    });
  });

  // =========================================================================
  // NAVIGATION ITEMS — PARENT
  // =========================================================================

  describe('parent navigation', () => {
    it('should include parent items', () => {
      accessibleRoutes = ['/parent'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Parent');
      // Feature-01 FR-014: no guardian sees grade publication in the first
      // profile, so the parent menu carries no Grades entry.
      expect(labels).not.toContain('Grades');
      expect(labels).toContain('Attendance');
      expect(labels).toContain('Fees');
      expect(labels).toContain('Messages');
      expect(labels).toContain('Profile');
    });
  });

  // =========================================================================
  // NAVIGATION ITEMS — PRINCIPAL
  // =========================================================================

  describe('principal navigation', () => {
    it('should include principal items', () => {
      accessibleRoutes = ['/principal'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Principal');
      expect(labels).toContain('Approvals');
      expect(labels).toContain('Grade Release');
      expect(labels).toContain('Broadcast');
      expect(labels).toContain('Reports');
    });
  });

  // =========================================================================
  // NAVIGATION ITEMS — FINANCE
  // =========================================================================

  describe('finance navigation', () => {
    it('should include finance items', () => {
      accessibleRoutes = ['/finance'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Finance');
      expect(labels).toContain('Fee Profiles');
      expect(labels).toContain('Invoices');
      expect(labels).toContain('Payments');
      expect(labels).toContain('Reconciliation');
      expect(labels).toContain('Reports');
    });
  });

  // =========================================================================
  // NAVIGATION ITEMS — EXAM OFFICER
  // =========================================================================

  describe('exam officer navigation', () => {
    it('should include exam officer items', () => {
      accessibleRoutes = ['/exam'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Exams');
      expect(labels).toContain('Assessments');
      expect(labels).toContain('Completeness');
      expect(labels).toContain('Timetable');
      expect(labels).toContain('Reports');
    });
  });

  // =========================================================================
  // NAVIGATION ITEMS — HOD
  // =========================================================================

  describe('HOD navigation', () => {
    it('should include HOD items', () => {
      accessibleRoutes = ['/hod'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('HOD');
      expect(labels).toContain('Courses & Staff');
      expect(labels).toContain('Grades');
      expect(labels).toContain('Communications');
    });
  });

  // =========================================================================
  // NAVIGATION ITEMS — NURSE, COUNSELOR
  // =========================================================================

  describe('nurse navigation', () => {
    it('should include nurse items', () => {
      accessibleRoutes = ['/nurse'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Nurse Station');
      expect(labels).toContain('Medical Records');
      expect(labels).toContain('Clinic Visits');
    });
  });

  describe('counselor navigation', () => {
    it('should include counselor items', () => {
      accessibleRoutes = ['/counselor'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Counseling');
      expect(labels).toContain('Sessions');
      expect(labels).toContain('Student Welfare');
    });
  });

  // =========================================================================
  // UNIVERSITY ROLES
  // =========================================================================

  describe('university role navigation', () => {
    it('should include VC items', () => {
      accessibleRoutes = ['/university/vc'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('University');
    });

    it('should include dean items', () => {
      accessibleRoutes = ['/university/dean'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Dean');
    });

    it('should include lecturer items', () => {
      accessibleRoutes = ['/university/lecturer'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Lecturer');
    });

    it('should include registrar items', () => {
      accessibleRoutes = ['/university/registrar'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Registrar');
    });

    it('should include department chair items', () => {
      accessibleRoutes = ['/university/department-chair'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Department');
    });

    it('should include DVC items', () => {
      accessibleRoutes = ['/university/dvc'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('DVC Academic');
    });
  });

  // =========================================================================
  // TVET ROLES
  // =========================================================================

  describe('TVET role navigation', () => {
    it('should include TVET principal items', () => {
      accessibleRoutes = ['/tvet/principal'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('TVET Admin');
    });

    it('should include TVET instructor items', () => {
      accessibleRoutes = ['/tvet/instructor'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Instructor');
    });

    it('should include TVET liaison items', () => {
      accessibleRoutes = ['/tvet/liaison'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Industry Liaison');
    });

    it('should include TVET HOD items', () => {
      accessibleRoutes = ['/tvet/hod'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Trade HOD');
    });

    it('should include TVET workshop items', () => {
      accessibleRoutes = ['/tvet/workshop'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Workshop');
    });
  });

  // =========================================================================
  // SUPPORT ROLES
  // =========================================================================

  describe('support role navigation', () => {
    it('should include security officer items', () => {
      accessibleRoutes = ['/security'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      expect(labels).toContain('Security');
    });

    it('should include matron items', () => {
      accessibleRoutes = ['/matron'];

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.navigationItems.some(i => i.label === 'Matron')).toBe(true);
    });

    it('should include warden items', () => {
      accessibleRoutes = ['/warden'];

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.navigationItems.some(i => i.label === 'Warden')).toBe(true);
    });

    it('should include librarian items', () => {
      accessibleRoutes = ['/librarian'];

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.navigationItems.some(i => i.label === 'Library')).toBe(true);
    });

    it('should include bursar items', () => {
      accessibleRoutes = ['/bursar'];

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.navigationItems.some(i => i.label === 'Bursar')).toBe(true);
    });

    it('should include alumni items', () => {
      accessibleRoutes = ['/alumni'];

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.navigationItems.some(i => i.label === 'Alumni')).toBe(true);
    });

    it('should include sports items', () => {
      accessibleRoutes = ['/sports'];

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.navigationItems.some(i => i.label === 'Sports')).toBe(true);
    });
  });

  // =========================================================================
  // DEDUPLICATION
  // =========================================================================

  describe('route deduplication', () => {
    it('should not duplicate routes across role sections', () => {
      accessibleRoutes = ['/admin', '/teacher', '/student'];

      const { result } = renderHook(() => useRoleNavigation());
      const hrefs = result.current.navigationItems.map(i => i.href);
      const uniqueHrefs = [...new Set(hrefs)];
      expect(hrefs.length).toBe(uniqueHrefs.length);
    });
  });

  // =========================================================================
  // FALLBACK DASHBOARD
  // =========================================================================

  describe('fallback navigation', () => {
    it('should fall back to generic dashboard when no role items', () => {
      accessibleRoutes = ['/dashboard'];

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.navigationItems).toHaveLength(1);
      expect(result.current.navigationItems[0].label).toBe('Dashboard');
      expect(result.current.navigationItems[0].href).toBe('/dashboard');
    });

    it('should return empty items when no routes accessible', () => {
      accessibleRoutes = [];

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.navigationItems).toHaveLength(0);
    });
  });

  // =========================================================================
  // HOME ROUTE
  // =========================================================================

  describe('homeRoute', () => {
    it('should return home route from capabilities', () => {
      mockHomeRoute = '/admin/dashboard';

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.homeRoute).toBe('/admin/dashboard');
    });
  });

  // =========================================================================
  // NAV ITEM STRUCTURE
  // =========================================================================

  describe('NavItem structure', () => {
    it('should include label, href, and icon for each item', () => {
      accessibleRoutes = ['/student'];

      const { result } = renderHook(() => useRoleNavigation());
      expect(result.current.navigationItems.length).toBeGreaterThan(0);
      for (const item of result.current.navigationItems) {
        expect(item.label).toBeTruthy();
        expect(item.href).toBeTruthy();
        expect(item.icon).toBeTruthy();
      }
    });
  });

  // =========================================================================
  // MULTI-ROLE COMBINATIONS
  // =========================================================================

  describe('multi-role navigation', () => {
    it('should combine navigation items from multiple roles', () => {
      accessibleRoutes = ['/admin', '/finance'];

      const { result } = renderHook(() => useRoleNavigation());
      const labels = result.current.navigationItems.map(i => i.label);
      // Admin items
      expect(labels).toContain('Admin');
      // Finance items
      expect(labels).toContain('Finance');
      expect(labels).toContain('Fee Profiles');
    });
  });
});
