import { describe, it, expect } from 'vitest';
import {
  mockRoles,
  mockSchool,
  mockDepartment,
  mockClassSection,
  mockTeacher,
  mockStudent,
  mockAssessment,
  mockGrade,
  mockUserRoleAssignments,
  gradeWorkflowTransitions,
  messagingScopes,
  createTestUserContext,
  rlsTestCases,
} from '@/lib/test-helpers/rbac-fixtures';

describe('RBAC Fixtures', () => {
  describe('mockRoles', () => {
    it('defines all expected roles', () => {
      expect(mockRoles.platformAdmin.role).toBe('platform_admin');
      expect(mockRoles.owner.role).toBe('owner');
      expect(mockRoles.admin.role).toBe('admin');
      expect(mockRoles.principal.role).toBe('principal');
      expect(mockRoles.hod.role).toBe('hod');
      expect(mockRoles.teacher.role).toBe('teacher');
      expect(mockRoles.parent.role).toBe('parent');
      expect(mockRoles.student.role).toBe('student');
    });

    it('role levels are in descending order from platformAdmin to student', () => {
      const levels = [
        mockRoles.platformAdmin.role_level,
        mockRoles.owner.role_level,
        mockRoles.admin.role_level,
        mockRoles.principal.role_level,
        mockRoles.teacher.role_level,
        mockRoles.parent.role_level,
        mockRoles.student.role_level,
      ];
      for (let i = 0; i < levels.length - 1; i++) {
        expect(levels[i]).toBeGreaterThan(levels[i + 1]);
      }
    });

    it('all roles have display_name', () => {
      Object.values(mockRoles).forEach((r) => {
        expect(typeof r.display_name).toBe('string');
        expect(r.display_name.length).toBeGreaterThan(0);
      });
    });

    it('platformAdmin has highest role_level of 100', () => {
      expect(mockRoles.platformAdmin.role_level).toBe(100);
    });

    it('student has lowest role_level of 20', () => {
      expect(mockRoles.student.role_level).toBe(20);
    });
  });

  describe('mockSchool', () => {
    it('has expected shape', () => {
      expect(mockSchool).toMatchObject({
        id: expect.any(String),
        name: expect.any(String),
        type: 'secondary',
        tenant_id: expect.any(String),
      });
    });
  });

  describe('mockDepartment', () => {
    it('has id, name, code, and school_id', () => {
      expect(mockDepartment.id).toBeDefined();
      expect(mockDepartment.name).toBe('Mathematics');
      expect(mockDepartment.code).toBe('MATH');
      expect(mockDepartment.school_id).toBe(mockSchool.id);
    });
  });

  describe('mockClassSection', () => {
    it('has required fields', () => {
      expect(mockClassSection.id).toBeDefined();
      expect(mockClassSection.name).toBeDefined();
    });
  });

  describe('mockTeacher', () => {
    it('links to mock department', () => {
      expect(mockTeacher.department_id).toBe(mockDepartment.id);
    });
  });

  describe('mockStudent', () => {
    it('has active status', () => {
      expect(mockStudent.status).toBe('active');
    });
  });

  describe('mockAssessment', () => {
    it('has draft workflow status', () => {
      expect(mockAssessment.workflow_status).toBe('draft');
      expect(mockAssessment.grade_status).toBe('draft');
    });

    it('has valid total and passing marks', () => {
      expect(mockAssessment.total_marks).toBeGreaterThan(0);
      expect(mockAssessment.passing_marks).toBeLessThanOrEqual(mockAssessment.total_marks);
    });
  });

  describe('mockGrade', () => {
    it('links to mockAssessment and mockStudent', () => {
      expect(mockGrade.assessment_id).toBe(mockAssessment.id);
      expect(mockGrade.student_id).toBe(mockStudent.id);
    });

    it('has a score within 0-100', () => {
      expect(mockGrade.score).toBeGreaterThanOrEqual(0);
      expect(mockGrade.score).toBeLessThanOrEqual(100);
    });
  });

  describe('mockUserRoleAssignments', () => {
    it('adminRole has admin role', () => {
      expect(mockUserRoleAssignments.adminRole.role).toBe('admin');
      expect(mockUserRoleAssignments.adminRole.is_hod).toBe(false);
    });

    it('hodRole has hod role and is_hod true', () => {
      expect(mockUserRoleAssignments.hodRole.role).toBe('hod');
      expect(mockUserRoleAssignments.hodRole.is_hod).toBe(true);
      expect(mockUserRoleAssignments.hodRole.department_id).toBeDefined();
    });

    it('teacherRole has teacher role', () => {
      expect(mockUserRoleAssignments.teacherRole.role).toBe('teacher');
      expect(mockUserRoleAssignments.teacherRole.is_hod).toBe(false);
    });

    it('all assignments share the same tenant_id', () => {
      const tenantIds = Object.values(mockUserRoleAssignments).map((r) => r.tenant_id);
      expect(new Set(tenantIds).size).toBe(1);
    });
  });

  describe('gradeWorkflowTransitions', () => {
    it('has 4 transitions', () => {
      expect(gradeWorkflowTransitions).toHaveLength(4);
    });

    it('starts from draft and ends at released', () => {
      expect(gradeWorkflowTransitions[0].from).toBe('draft');
      expect(gradeWorkflowTransitions[gradeWorkflowTransitions.length - 1].to).toBe('released');
    });

    it('each transition requires a minimum role level', () => {
      gradeWorkflowTransitions.forEach((t) => {
        expect(t.requiredLevel).toBeGreaterThan(0);
        expect(t.requiredRole).toBeTruthy();
      });
    });

    it('transitions form a chain (to of N === from of N+1)', () => {
      for (let i = 0; i < gradeWorkflowTransitions.length - 1; i++) {
        expect(gradeWorkflowTransitions[i].to).toBe(gradeWorkflowTransitions[i + 1].from);
      }
    });
  });

  describe('messagingScopes', () => {
    it('teacher can send bulk but must restrict to own students', () => {
      expect(messagingScopes.teacher.canSendBulk).toBe(true);
      expect(messagingScopes.teacher.mustBeOwnStudents).toBe(true);
    });

    it('parent cannot send bulk', () => {
      expect(messagingScopes.parent.canSendBulk).toBe(false);
    });

    it('principal has highest maxRecipients', () => {
      const max = Math.max(
        messagingScopes.teacher.maxRecipients,
        messagingScopes.hod.maxRecipients,
        messagingScopes.principal.maxRecipients,
        messagingScopes.parent.maxRecipients,
      );
      expect(messagingScopes.principal.maxRecipients).toBe(max);
    });
  });

  describe('createTestUserContext()', () => {
    it('returns a context with the given roleLevel', () => {
      const ctx = createTestUserContext(40);
      expect(ctx.roleLevel).toBe(40);
    });

    it('defaults schoolId and tenantId', () => {
      const ctx = createTestUserContext(70);
      expect(ctx.schoolId).toBe('school-001');
      expect(ctx.tenantId).toBe('tenant-001');
    });

    it('accepts optional overrides', () => {
      const ctx = createTestUserContext(60, {
        isHOD: true,
        departmentId: 'dept-custom',
        schoolId: 'school-custom',
        tenantId: 'tenant-custom',
      });
      expect(ctx.isHOD).toBe(true);
      expect(ctx.departmentId).toBe('dept-custom');
      expect(ctx.schoolId).toBe('school-custom');
      expect(ctx.tenantId).toBe('tenant-custom');
    });

    it('defaults isHOD to false', () => {
      const ctx = createTestUserContext(40);
      expect(ctx.isHOD).toBe(false);
    });
  });

  describe('rlsTestCases', () => {
    it('contains grades and messaging scenarios', () => {
      expect(Array.isArray(rlsTestCases.grades)).toBe(true);
      expect(Array.isArray(rlsTestCases.messaging)).toBe(true);
    });

    it('every grade scenario has a boolean expectedAccess', () => {
      rlsTestCases.grades.forEach((tc) => {
        expect(typeof tc.expectedAccess).toBe('boolean');
        expect(tc.scenario).toBeTruthy();
      });
    });

    it('every messaging scenario has a userRole', () => {
      rlsTestCases.messaging.forEach((tc) => {
        expect(tc.userRole).toBeTruthy();
      });
    });
  });
});
