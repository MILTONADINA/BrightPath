import { UnprocessableEntityException } from '@nestjs/common';
import {
  assertEmploymentTransitionAllowed,
  staffExitDataFor,
  type EmploymentTransitionGateInput,
} from './employment-transition.rules';

const POLICY = { id: '00000000-0000-4000-8000-000000000001', rules: {} };
const BASE: EmploymentTransitionGateInput = {
  transitionType: 'resignation',
  effectiveDate: '2026-12-31',
  verifiedIntent: true,
  recordedBy: 'actor-1',
  verifiedBy: null,
  staff: { contract_end_date: null },
  policy: POLICY,
};

function codeOf(fn: () => void): string {
  try {
    fn();
  } catch (error) {
    if (error instanceof UnprocessableEntityException) {
      return (error.getResponse() as { code: string }).code;
    }
    throw error;
  }
  return 'ALLOWED';
}

describe('feature-16 employment transition gates', () => {
  describe('FR-013 resignation', () => {
    it('refuses a resignation without verified employee intent (message or absence is not resignation)', () => {
      expect(
        codeOf(() =>
          assertEmploymentTransitionAllowed({ ...BASE, verifiedIntent: false }),
        ),
      ).toBe('EMPLOYMENT_INTENT_NOT_VERIFIED');
    });

    it('admits a resignation with verified intent and writes only resignation_date', () => {
      expect(codeOf(() => assertEmploymentTransitionAllowed(BASE))).toBe(
        'ALLOWED',
      );
      const data = staffExitDataFor('resignation', new Date('2026-12-31'));
      expect(Object.keys(data)).toEqual(['resignation_date']);
    });
  });

  describe('FR-015 retirement', () => {
    it('refuses retirement without verified intent: an age field alone is never a basis', () => {
      expect(
        codeOf(() =>
          assertEmploymentTransitionAllowed({
            ...BASE,
            transitionType: 'retirement',
            verifiedIntent: false,
          }),
        ),
      ).toBe('EMPLOYMENT_INTENT_NOT_VERIFIED');
    });

    it('records retirement as a termination date with reason retirement', () => {
      expect(staffExitDataFor('retirement', new Date('2026-12-31'))).toEqual({
        termination_date: new Date('2026-12-31'),
        termination_reason: 'retirement',
      });
    });
  });

  describe('FR-005 NOT_PROVEN (only presence and distinctness of the verifier are checked, never that the verifier holds current authority; see feature-16-exit-transition-rows.spec.ts) death closure', () => {
    const DEATH = { ...BASE, transitionType: 'death_closure' as const };

    it('refuses an unverified death report', () => {
      expect(
        codeOf(() =>
          assertEmploymentTransitionAllowed({ ...DEATH, verifiedBy: null }),
        ),
      ).toBe('DEATH_CLOSURE_UNVERIFIED');
    });

    it('refuses self-verification by the person who recorded the report', () => {
      expect(
        codeOf(() =>
          assertEmploymentTransitionAllowed({
            ...DEATH,
            verifiedBy: 'actor-1',
          }),
        ),
      ).toBe('DEATH_CLOSURE_UNVERIFIED');
    });

    it('admits a closure verified by a different person and writes no HR column (estate and payroll stay separate)', () => {
      expect(
        codeOf(() =>
          assertEmploymentTransitionAllowed({
            ...DEATH,
            verifiedBy: 'verifier-2',
          }),
        ),
      ).toBe('ALLOWED');
      expect(staffExitDataFor('death_closure', new Date('2026-12-31'))).toEqual(
        {},
      );
    });
  });

  describe('FR-004 NOT_PROVEN (pending renewal, dispute and required notice are never checked; the gate reads only staff.contract_end_date and the policy row) contract end', () => {
    const CONTRACT = {
      ...BASE,
      transitionType: 'contract_end' as const,
      verifiedIntent: false,
    };

    it('refuses when the bound contract end date is missing (a missing document cannot end employment)', () => {
      expect(codeOf(() => assertEmploymentTransitionAllowed(CONTRACT))).toBe(
        'CONTRACT_TERMS_MISSING',
      );
    });

    it('refuses a date that does not equal the bound contract end date (local clock is not authority)', () => {
      expect(
        codeOf(() =>
          assertEmploymentTransitionAllowed({
            ...CONTRACT,
            staff: { contract_end_date: new Date('2026-06-30T00:00:00.000Z') },
          }),
        ),
      ).toBe('CONTRACT_END_DATE_MISMATCH');
    });

    it('admits the exact bound contract end date', () => {
      expect(
        codeOf(() =>
          assertEmploymentTransitionAllowed({
            ...CONTRACT,
            effectiveDate: '2026-06-30',
            staff: { contract_end_date: new Date('2026-06-30T00:00:00.000Z') },
          }),
        ),
      ).toBe('ALLOWED');
    });
  });

  describe('FR-022 policy-version input', () => {
    it.each([
      'resignation',
      'contract_end',
      'retirement',
      'death_closure',
    ] as const)(
      'refuses %s with no configured policy version, before any other gate',
      (transitionType) => {
        expect(
          codeOf(() =>
            assertEmploymentTransitionAllowed({
              ...BASE,
              transitionType,
              verifiedBy: 'verifier-2',
              staff: { contract_end_date: new Date('2026-12-31') },
              policy: null,
            }),
          ),
        ).toBe('EMPLOYMENT_POLICY_NOT_CONFIGURED');
      },
    );
  });

  describe('FR-019 wage rights', () => {
    it('no exit transition writes salary, bank, tax or any hold column', () => {
      const allowed = new Set([
        'resignation_date',
        'termination_date',
        'termination_reason',
      ]);
      for (const type of [
        'resignation',
        'contract_end',
        'retirement',
        'death_closure',
      ] as const) {
        expect(
          Object.keys(staffExitDataFor(type, new Date())).filter(
            (key) => !allowed.has(key),
          ),
        ).toEqual([]);
        for (const key of Object.keys(staffExitDataFor(type, new Date()))) {
          expect(allowed.has(key)).toBe(true);
        }
      }
    });
  });
});
