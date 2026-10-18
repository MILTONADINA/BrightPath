import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render } from '@testing-library/react';
import { FEATURE_PERMISSIONS } from '@/lib/rbac';
import { ROLE_HIERARCHY } from '@/lib/rbac-constants';
import * as AuthContext from '@/contexts/AuthContext';

// Mock dependencies
vi.mock('@/contexts/AuthContext');

describe('RBAC System', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('ROLE_HIERARCHY', () => {
    it('should define correct hierarchy levels', () => {
      // Lower number = higher authority in this system
      expect(ROLE_HIERARCHY.vendor).toBe(1);
      expect(ROLE_HIERARCHY.platform_admin).toBe(5);
      expect(ROLE_HIERARCHY.owner).toBe(10);
      expect(ROLE_HIERARCHY.org_admin).toBe(12);
      expect(ROLE_HIERARCHY.admin).toBe(35);
      expect(ROLE_HIERARCHY.school_admin).toBe(35);
      expect(ROLE_HIERARCHY.principal).toBe(15);
      expect(ROLE_HIERARCHY.exam_officer).toBe(35);
      expect(ROLE_HIERARCHY.hod).toBe(30);
      expect(ROLE_HIERARCHY.finance).toBe(35);
      expect(ROLE_HIERARCHY.teacher).toBe(42);
      expect(ROLE_HIERARCHY.parent).toBe(80);
      expect(ROLE_HIERARCHY.student).toBe(100);
    });

    it('should have exam_officer and admin at same level', () => {
      expect(ROLE_HIERARCHY.exam_officer).toBe(ROLE_HIERARCHY.admin);
    });
  });

  describe('FEATURE_PERMISSIONS', () => {
    it('derives vendor permissions from the shared role contract', () => {
      expect(FEATURE_PERMISSIONS.view_subscription_metrics).toEqual(['vendor']);
      expect(FEATURE_PERMISSIONS.export_financial_data).toEqual(['vendor']);
    });

    it('does not invert platform and tenant-owner authority', () => {
      expect(FEATURE_PERMISSIONS.manage_tenants).toEqual(['platform_admin']);
      expect(FEATURE_PERMISSIONS.manage_network).toEqual(['owner']);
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
      expect(FEATURE_PERMISSIONS.manage_students?.includes('finance' as string)).toBeFalsy();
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
});
