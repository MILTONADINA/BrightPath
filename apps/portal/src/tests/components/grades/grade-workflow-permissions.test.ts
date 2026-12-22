/**
 * INV-AUTHZ-001 regression guard — a role LEVEL is a ranking, never a
 * capability.
 *
 * The grade workflow buttons were gated on `canReleaseGrades()` /
 * `canVerifyGrades()`, i.e. `hasMinLevel(70)` / `hasMinLevel(60)`. That rank
 * comparison disagreed with the routes' own `@Roles(...)` in BOTH directions:
 * `admin` (level 35 -> maxLevel 65) could never press Release even though
 * `POST /grades/assessments/:id/release` is `@Roles(ADMIN, PRINCIPAL)`, while
 * `class_teacher` / `director_of_studies` / `deputy_academics` were offered an
 * enabled Exam Verify button that the server answers with 403.
 *
 * These assertions pin the client gate to the server's role policy.
 */

import { describe, it, expect } from 'vitest';
import {
  canPerformGradeWorkflowAction,
  expandUserRoles,
  normalizeRoleName,
  GRADE_WORKFLOW_ROUTE_ROLES,
} from '@/components/grades/grade-workflow-permissions';

const rows = (...roles: string[]) => roles.map((role) => ({ role }));

describe('grade workflow permissions — INV-AUTHZ-001', () => {
  describe('release (@Roles(ADMIN, PRINCIPAL))', () => {
    it('admits admin — the rank gate denied it', () => {
      expect(canPerformGradeWorkflowAction('release', rows('admin'))).toBe(true);
    });

    it('admits school_admin, which the backend normalises to admin', () => {
      expect(canPerformGradeWorkflowAction('release', rows('school_admin'))).toBe(true);
    });

    it('admits principal and its head_teacher alias', () => {
      expect(canPerformGradeWorkflowAction('release', rows('principal'))).toBe(true);
      expect(canPerformGradeWorkflowAction('release', rows('head_teacher'))).toBe(true);
    });

    it.each([
      'exam_officer',
      'hod',
      'teacher',
      'class_teacher',
      'director_of_studies',
      'deputy_academics',
      'registrar',
      'dean',
    ])('denies %s — the route does not grant it', (role) => {
      expect(canPerformGradeWorkflowAction('release', rows(role))).toBe(false);
    });
  });

  describe('exam_verify (@Roles(EXAM_OFFICER, ADMIN, PRINCIPAL))', () => {
    it.each(['exam_officer', 'admin', 'school_admin', 'principal'])(
      'admits %s',
      (role) => {
        expect(canPerformGradeWorkflowAction('exam_verify', rows(role))).toBe(true);
      },
    );

    // These three reach /grades/assessment/:id (they carry '/grades' in
    // useCapabilities) and all satisfied hasMinLevel(60), so the button
    // rendered ENABLED and the click 403'd.
    it.each(['class_teacher', 'director_of_studies', 'deputy_academics'])(
      'denies %s — enabled by the rank gate, rejected by the server',
      (role) => {
        expect(canPerformGradeWorkflowAction('exam_verify', rows(role))).toBe(false);
      },
    );
  });

  describe('reject (@Roles(ADMIN, PRINCIPAL, HOD))', () => {
    it.each(['admin', 'principal', 'hod', 'head_of_department'])('admits %s', (role) => {
      expect(canPerformGradeWorkflowAction('reject', rows(role))).toBe(true);
    });

    it('denies exam_officer — reject is not its route', () => {
      expect(canPerformGradeWorkflowAction('reject', rows('exam_officer'))).toBe(false);
    });
  });

  describe('submit (@Roles(TEACHER, ADMIN, HOD))', () => {
    it('admits teacher', () => {
      expect(canPerformGradeWorkflowAction('submit', rows('teacher'))).toBe(true);
    });

    it('admits class_teacher through the backend role implication', () => {
      expect(canPerformGradeWorkflowAction('submit', rows('class_teacher'))).toBe(true);
    });

    it('denies principal — PATCH .../status does not grant it', () => {
      expect(canPerformGradeWorkflowAction('submit', rows('principal'))).toBe(false);
    });

    it('denies a parent, who used to get an unconditionally enabled button', () => {
      expect(canPerformGradeWorkflowAction('submit', rows('parent'))).toBe(false);
    });
  });

  describe('role normalisation', () => {
    it('folds aliases and is case/whitespace insensitive', () => {
      expect(normalizeRoleName(' School_Admin ')).toBe('admin');
      expect(normalizeRoleName('HEAD_OF_DEPARTMENT')).toBe('hod');
      expect(normalizeRoleName(null)).toBe('');
    });

    it('expands implications without inventing anything else', () => {
      expect([...expandUserRoles(rows('class_teacher'))].sort()).toEqual([
        'class_teacher',
        'teacher',
      ]);
      expect(expandUserRoles(null).size).toBe(0);
      expect(expandUserRoles([{ role: null }]).size).toBe(0);
    });
  });

  it('no action grants a role by rank alone', () => {
    // A user with no role rows can do nothing, whatever their level.
    expect(Object.keys(GRADE_WORKFLOW_ROUTE_ROLES).length).toBeGreaterThan(0);
    for (const action of Object.keys(GRADE_WORKFLOW_ROUTE_ROLES) as Array<
      keyof typeof GRADE_WORKFLOW_ROUTE_ROLES
    >) {
      expect(canPerformGradeWorkflowAction(action, [])).toBe(false);
      expect(canPerformGradeWorkflowAction(action, undefined)).toBe(false);
    }
  });
});
