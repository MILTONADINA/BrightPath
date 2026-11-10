import { describe, expect, it } from 'vitest';
import { capabilityOwnersForRoute } from '@/hooks/useCapabilities/capability-route-policy';

/**
 * Fee policy drafting is a finance function (BP-FEE-POLICY-DRAFT-001: ADMIN, FINANCE, BURSAR).
 * The navigation entry and the route must be visible to those roles only.
 */
describe('/finance/fee-policies route classification', () => {
  it('is owned by the finance roles that may draft fee policies, and no one else', () => {
    expect(capabilityOwnersForRoute('/finance/fee-policies').sort()).toEqual(
      ['admin', 'bursar', 'finance', 'school_admin'],
    );
  });

  it('is not owned by teaching, academic or school-leadership roles', () => {
    const owners = capabilityOwnersForRoute('/finance/fee-policies');
    for (const role of ['teacher', 'principal', 'hod', 'parent', 'student', 'nurse']) {
      expect(owners).not.toContain(role);
    }
  });
});
