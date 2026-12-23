import { rolesHolding } from '../auth/role-grants/first-school-role.catalogue';
import {
  SCHOOL_CAPABILITIES,
  SCHOOL_CAPABILITY_PAIRS,
  isSchoolCapability,
} from '../auth/role-grants/school-capability.catalogue';

describe('FR-080 the closed school capability catalogue', () => {
  const ids = Object.keys(SCHOOL_CAPABILITIES);

  it('lists no grant-management, approver or role operation', () => {
    const forbidden = ids.filter(
      (id) =>
        id.startsWith('access.') ||
        id.startsWith('school.named_approver.') ||
        rolesHolding(id).length > 0,
    );
    expect(forbidden).toEqual([]);
    expect(ids.length).toBeGreaterThan(300);
  });

  it('holds no wildcard and names a spec place and a factor per entry', () => {
    for (const id of ids) {
      expect(id).not.toContain('*');
      expect(SCHOOL_CAPABILITIES[id].spec).toMatch(/^\d\d:(\d+|FR-\d{3})$/);
      expect(['REQUIRED', 'NONE']).toContain(SCHOOL_CAPABILITIES[id].mfa);
    }
  });

  it('pairs only listed capabilities, each pair once in either order', () => {
    const seen = new Set<string>();
    for (const [a, b] of SCHOOL_CAPABILITY_PAIRS) {
      expect([isSchoolCapability(a), isSchoolCapability(b)]).toEqual([
        true,
        true,
      ]);
      expect(a).not.toBe(b);
      seen.add([a, b].sort().join(' '));
    }
    expect(seen.size).toBe(SCHOOL_CAPABILITY_PAIRS.length);
    expect(seen.has('payroll.approve payroll.prepare')).toBe(true);
  });

  it.each([
    'payroll.payslip.read-own',
    'profile.claims.read',
    'school.create',
    'secret.inspect',
    'recognition.audience.read_own',
    'toString',
  ])('refuses %s', (id) => {
    expect(isSchoolCapability(id)).toBe(false);
  });
});
