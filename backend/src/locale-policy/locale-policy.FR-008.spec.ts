import { LOCALE_POLICY_CAPABILITIES } from '../common/capabilities/locale-policy.capabilities';
import {
  LOCALE_POLICY_APPLICABILITY,
  LOCALE_POLICY_OPERATIONS,
  requirementActivatable,
} from './locale-policy-operations.catalogue';

/**
 * FR-008 (BP-GLOBAL-AC-013): every requirement carries exactly one explicit
 * applicability entry per global criterion; PENDING blocks activation; the
 * operation/capability vocabulary is defined once in the backend.
 */
const CRITERIA = Array.from(
  { length: 13 },
  (_, i) => `BP-GLOBAL-AC-${String(i + 1).padStart(3, '0')}`,
);

// LEVEL by the owner's receipt; the other by the builder, PROVISIONAL (JP-1).
const SETTLED = [
  'BP-ACADEMIC-LEVEL-001',
  'BP-JURISDICTION-PROFILE-PUBLISH-001',
  'BP-PRIVACY-LEGAL-HOLD-001',
];

describe('FR-008 applicability register and backend-owned vocabulary', () => {
  it('has one row per owned requirement with exactly one cell per criterion', () => {
    expect(Object.keys(LOCALE_POLICY_APPLICABILITY).sort()).toEqual([
      'BP-ACADEMIC-LEVEL-001',
      'BP-ACADEMIC-SUBJECT-001',
      'BP-JURISDICTION-PROFILE-PUBLISH-001',
      'BP-PRIVACY-LEGAL-HOLD-001',
      'BP-RIGHTS-ERASE-001',
      'BP-RIGHTS-INTAKE-001',
      'BP-SAFEGUARDING-DOMAIN-BOUNDARY-001',
    ]);
    for (const row of Object.values(LOCALE_POLICY_APPLICABILITY)) {
      expect(Object.keys(row).sort()).toEqual(CRITERIA);
    }
  });

  it('copies the generated register: atomic rows PENDING on 005..006, the control row APPLIES only 013', () => {
    // BP-ACADEMIC-LEVEL-001 005..006 settled APPLIES by the owner's signed receipt
    // OWNER-CELLS-FIRST-SCHOOL-20261218; the other atomic rows stay PENDING there.
    const level = LOCALE_POLICY_APPLICABILITY['BP-ACADEMIC-LEVEL-001'];
    expect(level['BP-GLOBAL-AC-005']).toBe('APPLIES');
    expect(level['BP-GLOBAL-AC-006']).toBe('APPLIES');
    expect(level['BP-GLOBAL-AC-001']).toBe('APPLIES');
    const subject = LOCALE_POLICY_APPLICABILITY['BP-ACADEMIC-SUBJECT-001'];
    expect(subject['BP-GLOBAL-AC-005']).toBe('PENDING');
    expect(subject['BP-GLOBAL-AC-006']).toBe('PENDING');
    const control =
      LOCALE_POLICY_APPLICABILITY['BP-SAFEGUARDING-DOMAIN-BOUNDARY-001'];
    expect(
      Object.entries(control)
        .filter(([, v]) => v === 'APPLIES')
        .map(([k]) => k),
    ).toEqual(['BP-GLOBAL-AC-013']);
  });

  it('blocks activation of every row while any cell is PENDING', () => {
    for (const requirement of Object.keys(LOCALE_POLICY_APPLICABILITY)) {
      const pending = Object.values(
        LOCALE_POLICY_APPLICABILITY[requirement],
      ).includes('PENDING');
      expect({ requirement, pending }).toEqual({
        requirement,
        pending: !SETTLED.includes(requirement),
      });
      expect(requirementActivatable(requirement)).toBe(!pending);
    }
    expect(requirementActivatable('BP-UNKNOWN-001')).toBe(false);
  });

  it('binds every operation to an owned requirement and a capability from the closed vocabulary', () => {
    const ids = new Set<string>();
    expect(Array.from(LOCALE_POLICY_OPERATIONS).length).toBeGreaterThan(0);
    for (const op of LOCALE_POLICY_OPERATIONS) {
      expect(ids.has(op.id)).toBe(false);
      ids.add(op.id);
      expect(LOCALE_POLICY_APPLICABILITY[op.requirement]).toBeDefined();
      if (op.capability !== null)
        expect(LOCALE_POLICY_CAPABILITIES).toContain(op.capability);
    }
  });

  it('has no capability that reads across safeguarding domains', () => {
    const safeguarding = LOCALE_POLICY_CAPABILITIES.filter((c) =>
      c.startsWith('safeguarding.'),
    );
    for (const capability of safeguarding)
      expect(capability.split('.')).toHaveLength(3);
    expect(safeguarding.some((c) => /all|combined|any/.test(c))).toBe(false);
  });
});
