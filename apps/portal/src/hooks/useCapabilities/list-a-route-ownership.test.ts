/**
 * FIRST_SCHOOL_PORTAL_V1 list A route ownership (presentation only; the backend
 * authorizes every call). The role that holds a list A operation in
 * backend first-school-role.catalogue.ts must be offered the portal screen that
 * drives it, and the grant must stay an exact root, never a broader prefix.
 */
import { describe, expect, it } from 'vitest';
import { capabilityOwnersForRoute } from './capability-route-policy';

const owns = (role: string, path: string) => capabilityOwnersForRoute(path).includes(role);

describe('list A route ownership', () => {
  it('BP-ASSESSMENT-DEFINE-001: the school administrator is offered the definition screen', () => {
    expect(owns('admin', '/academic/assessment-definitions')).toBe(true);
    // Existing holders keep it.
    expect(owns('teacher', '/academic/assessment-definitions')).toBe(true);
    expect(owns('hod', '/academic/assessment-definitions')).toBe(true);
    // Not widened to the whole /academic tree.
    expect(owns('admin', '/academic')).toBe(false);
  });

  it('BP-GRADE-DRAFT-001 / BP-GRADE-SUBMIT-001: the teacher is offered the versioned draft/submit screen only', () => {
    expect(owns('teacher', '/grades/class-entry')).toBe(true);
    expect(owns('teacher', '/grades/manager')).toBe(false);
    expect(owns('teacher', '/grades/assessment/x')).toBe(false);
    expect(owns('teacher', '/grades')).toBe(false);
    expect(owns('parent', '/grades/class-entry')).toBe(false);
    expect(owns('student', '/grades/class-entry')).toBe(false);
  });

  it('BP-REPORT-VIEW-001: the school administrator is offered the projection view, not the principal report hub', () => {
    expect(owns('admin', '/principal/reports/projections/attendance_daily')).toBe(true);
    expect(owns('admin', '/principal/reports')).toBe(false);
    expect(owns('admin', '/principal/dashboard')).toBe(false);
    expect(owns('teacher', '/principal/reports/projections/attendance_daily')).toBe(false);
  });
});
