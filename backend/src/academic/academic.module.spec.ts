import { AcademicModule } from './academic.module';
import {
  CORE_SCHOOL_OUTCOMES,
  evaluateCoreSchoolOutcome,
} from '../common/graph-academic-structure-policy-helper';

describe('AcademicModule', () => {
  it('should be defined', () => {
    expect(AcademicModule).toBeDefined();
  });
});

describe('BPA-ACADEMIC-STRUCTURE D3', () => {
  it('BP-BLUEPRINT-0172-AC-001: Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs', () => {
    // The core-school profile enables no outcome atomic contract. A parent family
    // id is refused for every outcome, whatever contracts exist in the profile.
    const enabledContracts = new Set<string>();
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      expect(
        evaluateCoreSchoolOutcome(
          { outcome, source_kind: 'CORE_SCHOOL_PARENT' },
          enabledContracts,
        ),
      ).toEqual({ ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' });
    }
  });
});
