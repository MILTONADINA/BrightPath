import { describe, expect, it } from 'vitest';
import {
  APP_ROLES,
  ROLE_HIERARCHY,
  assertValidRole,
  getAllRoles,
  isValidRole,
} from '@/lib/permissions';

describe('canonical product RBAC constants', () => {
  it.each([
    ['vendor', 1],
    ['platform_admin', 5],
    ['owner', 10],
    ['org_admin', 12],
    ['principal', 15],
    ['deputy_principal', 18],
    ['director_of_studies', 20],
    ['department_chair', 28],
    ['hod', 30],
    ['admin', 35],
    ['finance', 35],
    ['teacher', 42],
    ['assistant_lecturer', 44],
    ['librarian', 50],
    ['warden', 52],
    ['transport_officer', 55],
    ['security', 60],
    ['cleaner', 70],
    ['parent', 80],
    ['student', 100],
  ] as const)('binds %s to its canonical presentation rank', (role, rank) => {
    expect(ROLE_HIERARCHY[role]).toBe(rank);
  });

  it('ranks platform administration above tenant ownership', () => {
    expect(ROLE_HIERARCHY.platform_admin).toBeLessThan(ROLE_HIERARCHY.owner);
  });

  it('ranks school leadership above departments', () => {
    expect(ROLE_HIERARCHY.principal).toBeLessThan(ROLE_HIERARCHY.department_chair);
  });

  it('ranks departments above classroom teaching', () => {
    expect(ROLE_HIERARCHY.hod).toBeLessThan(ROLE_HIERARCHY.teacher);
  });

  it('ranks staff above parent accounts', () => {
    expect(ROLE_HIERARCHY.teacher).toBeLessThan(ROLE_HIERARCHY.parent);
  });

  it('ranks parent accounts above student accounts', () => {
    expect(ROLE_HIERARCHY.parent).toBeLessThan(ROLE_HIERARCHY.student);
  });

  it('keeps every canonical role at a numeric rank', () => {
    const roles = getAllRoles();
    expect(roles.length).toBeGreaterThan(0);
    for (const role of roles) {
      expect(ROLE_HIERARCHY[role]).toEqual(expect.any(Number));
    }
  });

  it('recognizes a canonical app role', () => {
    expect(isValidRole(APP_ROLES.TEACHER)).toBe(true);
  });

  it('rejects a role invented by test fixtures', () => {
    expect(isValidRole('super_teacher')).toBe(false);
  });

  it('returns every role exposed by APP_ROLES', () => {
    expect(new Set(getAllRoles())).toEqual(new Set(Object.values(APP_ROLES)));
  });

  it('does not duplicate role identifiers', () => {
    expect(new Set(getAllRoles()).size).toBe(getAllRoles().length);
  });

  it('accepts a canonical role through the assertion boundary', () => {
    expect(() => assertValidRole('principal')).not.toThrow();
  });

  it('fails closed for an unknown role through the assertion boundary', () => {
    expect(() => assertValidRole('fixture_admin')).toThrow(/Invalid role/);
  });
});
