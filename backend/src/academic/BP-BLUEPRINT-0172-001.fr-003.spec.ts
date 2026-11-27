// FR-003 (BP-BLUEPRINT-0172-001): a core-school parent identifier never activates registration,
// GPA, rank, progression or competency output; each operation selects its own atomic contract.
import {
  CORE_SCHOOL_OUTCOMES,
  CORE_SCHOOL_OUTCOME_CONTRACT,
  evaluateCoreSchoolOutcome,
} from '../common/graph-academic-structure-policy-helper';

const REFUSED = { ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' };
const all = new Set<string>(
  CORE_SCHOOL_OUTCOMES.map((o) => CORE_SCHOOL_OUTCOME_CONTRACT[o]),
);

describe('BP-BLUEPRINT-0172-001 FR-003', () => {
  it('BP-BLUEPRINT-0172-001 FR-003: the five gated outcomes are exactly registration, GPA, rank, progression and competency, each with a distinct contract', () => {
    expect([...CORE_SCHOOL_OUTCOMES].sort()).toEqual(
      ['COMPETENCY', 'GPA', 'PROGRESSION', 'RANK', 'REGISTRATION'].sort(),
    );
    expect(all.size).toBe(CORE_SCHOOL_OUTCOMES.length);
  });

  it('BP-BLUEPRINT-0172-001 FR-003: a core-school parent id activates no outcome even with every contract enabled', () => {
    expect(Array.from(CORE_SCHOOL_OUTCOMES).length).toBeGreaterThan(0);
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      expect(
        evaluateCoreSchoolOutcome(
          {
            outcome,
            source_kind: 'CORE_SCHOOL_PARENT',
            atomic_contract_id: CORE_SCHOOL_OUTCOME_CONTRACT[outcome],
          },
          all,
        ),
      ).toEqual(REFUSED);
    }
  });

  it('BP-BLUEPRINT-0172-001 FR-003: each outcome activates only through its own enabled contract, not another outcome contract or none', () => {
    expect(Array.from(CORE_SCHOOL_OUTCOMES).length).toBeGreaterThan(0);
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      const own = CORE_SCHOOL_OUTCOME_CONTRACT[outcome];
      expect(
        evaluateCoreSchoolOutcome(
          { outcome, source_kind: 'ATOMIC_CONTRACT', atomic_contract_id: own },
          all,
        ),
      ).toEqual({ ok: true, value: null });
      expect(
        evaluateCoreSchoolOutcome(
          { outcome, source_kind: 'ATOMIC_CONTRACT', atomic_contract_id: own },
          new Set<string>(),
        ),
      ).toEqual(REFUSED);
      expect(
        evaluateCoreSchoolOutcome(
          { outcome, source_kind: 'ATOMIC_CONTRACT' },
          all,
        ),
      ).toEqual(REFUSED);
      for (const other of CORE_SCHOOL_OUTCOMES) {
        if (other === outcome) continue;
        expect(
          evaluateCoreSchoolOutcome(
            {
              outcome,
              source_kind: 'ATOMIC_CONTRACT',
              atomic_contract_id: CORE_SCHOOL_OUTCOME_CONTRACT[other],
            },
            all,
          ),
        ).toEqual(REFUSED);
      }
    }
  });
});
