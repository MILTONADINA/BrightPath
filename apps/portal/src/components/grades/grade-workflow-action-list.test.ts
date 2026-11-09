import { describe, it, expect } from 'vitest';
import { buildGradeWorkflowActions } from './grade-workflow-action-list';

const isHOD = () => false;

describe('buildGradeWorkflowActions', () => {
  it('offers Submit to a teacher on a draft, and disables it for a student', () => {
    const teacher = buildGradeWorkflowActions({
      currentStatus: 'draft',
      roles: [{ role: 'teacher' }],
      isHODOfDepartment: isHOD,
    });
    expect(teacher.map((a) => a.operation)).toEqual(['submit']);
    expect(teacher[0].canPerform).toBe(true);

    const student = buildGradeWorkflowActions({
      currentStatus: 'draft',
      roles: [{ role: 'student' }],
      isHODOfDepartment: isHOD,
    });
    expect(student[0].canPerform).toBe(false);
  });

  it('enables HOD verify and reject for the head of that department only', () => {
    const headOfDept = buildGradeWorkflowActions({
      currentStatus: 'submitted',
      departmentId: 'dept-science',
      roles: [{ role: 'teacher' }],
      isHODOfDepartment: (id) => id === 'dept-science',
    });
    expect(headOfDept.map((a) => [a.operation, a.canPerform])).toEqual([
      ['hod_verify', true],
      ['reject', true],
    ]);

    const otherTeacher = buildGradeWorkflowActions({
      currentStatus: 'submitted',
      departmentId: 'dept-science',
      roles: [{ role: 'teacher' }],
      isHODOfDepartment: isHOD,
    });
    expect(otherTeacher.every((a) => a.canPerform === false)).toBe(true);
  });

  it('relabels release for an exam officer who may verify but not release', () => {
    const examOfficer = buildGradeWorkflowActions({
      currentStatus: 'verified',
      roles: [{ role: 'exam_officer' }],
      isHODOfDepartment: isHOD,
    });
    const release = examOfficer.find((a) => a.status === 'released');
    expect(release).toMatchObject({
      operation: 'exam_release',
      label: 'Verify and Release Grades',
      canPerform: true,
    });

    const admin = buildGradeWorkflowActions({
      currentStatus: 'verified',
      roles: [{ role: 'school_admin' }],
      isHODOfDepartment: isHOD,
    });
    expect(admin.find((a) => a.status === 'released')).toMatchObject({
      operation: 'release',
      label: 'Release Grades',
      canPerform: true,
    });
  });
});
