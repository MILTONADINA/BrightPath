import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render } from '@testing-library/react';
import { usePermission, useAnyPermission, useAllPermissions, ProtectedFeature, RoleGate, FEATURE_PERMISSIONS, ROLE_HIERARCHY } from '@/lib/rbac';
import * as AuthContext from '@/contexts/AuthContext';

// Mock dependencies
vi.mock('@/contexts/AuthContext');

describe('RBAC System', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('ROLE_HIERARCHY', () => {
    it('should define correct hierarchy levels', () => {
      expect(ROLE_HIERARCHY.vendor).toBe(11);
      expect(ROLE_HIERARCHY.owner).toBe(10);
      expect(ROLE_HIERARCHY.admin).toBe(9);
      expect(ROLE_HIERARCHY.principal).toBe(8);
      expect(ROLE_HIERARCHY.exam_officer).toBe(7);
      expect(ROLE_HIERARCHY.hod).toBe(7);
      expect(ROLE_HIERARCHY.finance).toBe(6);
      expect(ROLE_HIERARCHY.teacher).toBe(5);
      expect(ROLE_HIERARCHY.parent).toBe(3);
      expect(ROLE_HIERARCHY.student).toBe(2);
    });

    it('should have exam_officer and hod at same level', () => {
      expect(ROLE_HIERARCHY.exam_officer).toBe(ROLE_HIERARCHY.hod);
    });
  });

  describe('FEATURE_PERMISSIONS', () => {
    it('should define vendor-only permissions', () => {
      expect(FEATURE_PERMISSIONS.manage_all_tenants).toEqual(['vendor']);
      expect(FEATURE_PERMISSIONS.approve_principal_transfers).toEqual(['vendor']);
    });

    it('should define owner permissions', () => {
      expect(FEATURE_PERMISSIONS.manage_tenants).toEqual(['owner']);
    });

    it('should define admin permissions', () => {
      expect(FEATURE_PERMISSIONS.manage_schools).toContain('admin');
      expect(FEATURE_PERMISSIONS.manage_academic_years).toContain('admin');
    });

    it('should define teacher permissions correctly', () => {
      expect(FEATURE_PERMISSIONS.mark_attendance).toContain('teacher');
      expect(FEATURE_PERMISSIONS.enter_grades).toContain('teacher');
      expect(FEATURE_PERMISSIONS.create_assessments).toContain('teacher');
    });

    it('should restrict financial permissions to finance role', () => {
      expect(FEATURE_PERMISSIONS.manage_fee_profiles).toContain('finance');
      expect(FEATURE_PERMISSIONS.create_invoices).toContain('finance');
      expect(FEATURE_PERMISSIONS.record_payments).toContain('finance');

      // Finance should not have student management
      expect(FEATURE_PERMISSIONS.manage_students?.includes('finance' as unknown)).toBeFalsy();
    });

    it('should allow multi-stage grade workflow', () => {
      // Teacher enters grades
      expect(FEATURE_PERMISSIONS.enter_grades).toContain('teacher');

      // HOD verifies department grades
      expect(FEATURE_PERMISSIONS.verify_grades_hod).toEqual(['hod']);

      // Exam Officer verifies completeness
      expect(FEATURE_PERMISSIONS.verify_grades_exam).toEqual(['exam_officer']);

      // Principal releases grades
      expect(FEATURE_PERMISSIONS.release_grades).toEqual(['principal']);
    });

    it('should define student/parent view-only permissions', () => {
      expect(FEATURE_PERMISSIONS.view_own_student_data).toContain('student');
      expect(FEATURE_PERMISSIONS.view_own_student_data).toContain('parent');
      expect(FEATURE_PERMISSIONS.view_own_grades).toContain('student');
      expect(FEATURE_PERMISSIONS.view_own_grades).toContain('parent');
    });
  });

  describe('usePermission Hook', () => {
    it('should grant permission when user has required role', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'teacher' }],
      } as unknown);

      const TestComponent = () => {
        const hasPermission = usePermission('mark_attendance');
        return <div>{hasPermission ? 'Has Access' : 'No Access'}</div>;
      };

      const { getByText } = render(<TestComponent />);
      expect(getByText('Has Access')).toBeInTheDocument();
    });

    it('should deny permission when user lacks required role', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'student' }],
      } as unknown);

      const TestComponent = () => {
        const hasPermission = usePermission('mark_attendance');
        return <div>{hasPermission ? 'Has Access' : 'No Access'}</div>;
      };

      const { getByText } = render(<TestComponent />);
      expect(getByText('No Access')).toBeInTheDocument();
    });

    it('should grant permission when user has any of multiple required roles', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'principal' }],
      } as unknown);

      const TestComponent = () => {
        const hasPermission = usePermission('manage_schools');
        return <div>{hasPermission ? 'Has Access' : 'No Access'}</div>;
      };

      const { getByText } = render(<TestComponent />);
      expect(getByText('Has Access')).toBeInTheDocument();
    });
  });

  describe('useAnyPermission Hook', () => {
    it('should grant access if user has any of the permissions', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'finance' }],
      } as unknown);

      const TestComponent = () => {
        const hasPermission = useAnyPermission(['manage_students', 'manage_fee_profiles']);
        return <div>{hasPermission ? 'Has Access' : 'No Access'}</div>;
      };

      const { getByText } = render(<TestComponent />);
      expect(getByText('Has Access')).toBeInTheDocument();
    });

    it('should deny access if user has none of the permissions', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'student' }],
      } as unknown);

      const TestComponent = () => {
        const hasPermission = useAnyPermission(['manage_students', 'mark_attendance']);
        return <div>{hasPermission ? 'Has Access' : 'No Access'}</div>;
      };

      const { getByText } = render(<TestComponent />);
      expect(getByText('No Access')).toBeInTheDocument();
    });
  });

  describe('useAllPermissions Hook', () => {
    it('should grant access only if user has all permissions', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'admin' }],
      } as unknown);

      const TestComponent = () => {
        const hasPermission = useAllPermissions(['manage_students', 'manage_staff']);
        return <div>{hasPermission ? 'Has Access' : 'No Access'}</div>;
      };

      const { getByText } = render(<TestComponent />);
      expect(getByText('Has Access')).toBeInTheDocument();
    });

    it('should deny access if user lacks any permission', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'teacher' }],
      } as unknown);

      const TestComponent = () => {
        const hasPermission = useAllPermissions(['manage_students', 'mark_attendance']);
        return <div>{hasPermission ? 'Has Access' : 'No Access'}</div>;
      };

      const { getByText } = render(<TestComponent />);
      expect(getByText('No Access')).toBeInTheDocument();
    });
  });

  describe('ProtectedFeature Component', () => {
    it('should render children when user has permission', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'admin' }],
      } as unknown);

      const { getByText } = render(
        <ProtectedFeature permission="manage_students">
          <div>Student Management</div>
        </ProtectedFeature>
      );

      expect(getByText('Student Management')).toBeInTheDocument();
    });

    it('should render fallback when user lacks permission', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'student' }],
      } as unknown);

      const { getByText } = render(
        <ProtectedFeature permission="manage_students" fallback={<div>Upgrade Required</div>}>
          <div>Student Management</div>
        </ProtectedFeature>
      );

      expect(getByText('Upgrade Required')).toBeInTheDocument();
    });

    it('should render nothing when no fallback provided', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'student' }],
      } as unknown);

      const { container } = render(
        <ProtectedFeature permission="manage_students">
          <div>Student Management</div>
        </ProtectedFeature>
      );

      expect(container.textContent).toBe('');
    });
  });

  describe('RoleGate Component', () => {
    it('should allow access when user meets minimum role level', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'admin' }],
      } as unknown);

      const { getByText } = render(
        <RoleGate minimumRole="teacher">
          <div>Teacher Content</div>
        </RoleGate>
      );

      expect(getByText('Teacher Content')).toBeInTheDocument();
    });

    it('should block access when user below minimum role level', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'student' }],
      } as unknown);

      const { container } = render(
        <RoleGate minimumRole="teacher">
          <div>Teacher Content</div>
        </RoleGate>
      );

      expect(container.textContent).toBe('');
    });

    it('should allow equal role level', () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
        roles: [{ role: 'teacher' }],
      } as unknown);

      const { getByText } = render(
        <RoleGate minimumRole="teacher">
          <div>Teacher Content</div>
        </RoleGate>
      );

      expect(getByText('Teacher Content')).toBeInTheDocument();
    });
  });
});
