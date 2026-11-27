import { HttpStatus } from '@nestjs/common';
import {
  CORE_SCHOOL_OUTCOMES,
  CORE_SCHOOL_OUTCOME_CONTRACT,
  evaluateCoreSchoolOutcome,
} from '../common/graph-academic-structure-policy-helper';
import { AcademicStructureRefusalException } from './academic-structure.helper';

// FR-003 / US-02.3 (BP-BLUEPRINT-0172-001, BP-BLUEPRINT-0172-AC-001): a core-school
// parent identifier must never activate registration, GPA, rank, progression or
// competency output. Each outcome needs its own enabled atomic contract id.
// Every case has a positive control so a guard that refuses everything fails.

const contractFor = (
  outcome: keyof typeof CORE_SCHOOL_OUTCOME_CONTRACT,
): string => CORE_SCHOOL_OUTCOME_CONTRACT[outcome];
const allContracts = new Set<string>(CORE_SCHOOL_OUTCOMES.map(contractFor));

describe('FR-003 core-school parent boundary', () => {
  it('FR-003: a core-school parent id cannot activate any outcome, even when every outcome contract is enabled', () => {
    expect(Array.from(CORE_SCHOOL_OUTCOMES).length).toBeGreaterThan(0);
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      expect(
        evaluateCoreSchoolOutcome(
          {
            outcome,
            source_kind: 'CORE_SCHOOL_PARENT',
            atomic_contract_id: contractFor(outcome),
          },
          allContracts,
        ),
      ).toEqual({ ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' });
    }
  });

  it('FR-003: positive control - an outcome activates only through its own enabled atomic contract', () => {
    expect(Array.from(CORE_SCHOOL_OUTCOMES).length).toBeGreaterThan(0);
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      expect(
        evaluateCoreSchoolOutcome(
          {
            outcome,
            source_kind: 'ATOMIC_CONTRACT',
            atomic_contract_id: contractFor(outcome),
          },
          allContracts,
        ),
      ).toEqual({ ok: true, value: null });
    }
  });

  it('FR-003: an enabled contract of another outcome does not activate this outcome', () => {
    expect(Array.from(CORE_SCHOOL_OUTCOMES).length).toBeGreaterThan(0);
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      for (const other of CORE_SCHOOL_OUTCOMES) {
        if (other === outcome) continue;
        expect(
          evaluateCoreSchoolOutcome(
            {
              outcome,
              source_kind: 'ATOMIC_CONTRACT',
              atomic_contract_id: CORE_SCHOOL_OUTCOME_CONTRACT[other],
            },
            allContracts,
          ),
        ).toEqual({ ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' });
      }
    }
  });

  it('FR-003: an unregistered contract id is refused even when others are enabled', () => {
    expect(Array.from(CORE_SCHOOL_OUTCOMES).length).toBeGreaterThan(0);
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      expect(
        evaluateCoreSchoolOutcome(
          {
            outcome,
            source_kind: 'ATOMIC_CONTRACT',
            atomic_contract_id: 'CONTRACT-UNREGISTERED',
          },
          allContracts,
        ),
      ).toEqual({ ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' });
    }
  });

  it('FR-003: a request with no contract id is refused, even with an empty enabled set', () => {
    expect(Array.from(CORE_SCHOOL_OUTCOMES).length).toBeGreaterThan(0);
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      expect(
        evaluateCoreSchoolOutcome(
          { outcome, source_kind: 'ATOMIC_CONTRACT' },
          new Set<string>(),
        ),
      ).toEqual({ ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' });
    }
  });

  it('FR-003: the refusal reaches the client as 403 CORE_SCHOOL_OUTCOME_NOT_ENABLED', () => {
    const error = new AcademicStructureRefusalException(
      'CORE_SCHOOL_OUTCOME_NOT_ENABLED',
    );
    expect(error.getStatus()).toBe(HttpStatus.FORBIDDEN);
    expect(error.getResponse()).toEqual(
      expect.objectContaining({ code: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' }),
    );
  });
});

describe('US-02.3 core-school semantics', () => {
  it('US-02.3: a parent family id is refused for registration, GPA, rank, progression and competency', () => {
    expect([...CORE_SCHOOL_OUTCOMES]).toEqual([
      'REGISTRATION',
      'GPA',
      'RANK',
      'PROGRESSION',
      'COMPETENCY',
    ]);
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      const verdict = evaluateCoreSchoolOutcome(
        { outcome, source_kind: 'CORE_SCHOOL_PARENT' },
        allContracts,
      );
      expect(verdict.ok).toBe(false);
    }
  });
});
