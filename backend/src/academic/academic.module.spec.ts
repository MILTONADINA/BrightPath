import 'reflect-metadata';
import { AcademicModule } from './academic.module';
import { PATH_METADATA } from '@nestjs/common/constants';
import {
  CORE_SCHOOL_OUTCOMES,
  CORE_SCHOOL_OUTCOME_CONTRACT,
  evaluateCoreSchoolOutcome,
} from '../common/graph-academic-structure-policy-helper';
import { AcademicStructureController } from './academic-structure.controller';
import { AcademicAssessmentPolicyController } from './academic-assessment-policy.controller';
import { AcademicAssessmentReadController } from './academic-assessment-read.controller';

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
    expect(Array.from(CORE_SCHOOL_OUTCOMES).length).toBeGreaterThan(0);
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

describe('BPA-ACADEMIC-STRUCTURE D4', () => {
  it('BP-BLUEPRINT-0172-AC-001: Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs', () => {
    // Joined journey: every core-school contract the academic-structure routes
    // serve is enabled, together with the core-school parent family ids. None
    // of them selects an outcome contract, so every outcome stays refused.
    const coreSchoolParents = [
      'BP-ACADEMIC-SCHOOL-001',
      'BP-GRADE-LIFECYCLE-001',
      'BP-ASSESSMENT-POLICY-001',
      'BP-ASSESSMENT-DEFINE-001',
    ];
    const enabled = new Set<string>(coreSchoolParents);
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      expect(
        evaluateCoreSchoolOutcome(
          { outcome, source_kind: 'CORE_SCHOOL_PARENT' },
          enabled,
        ),
      ).toEqual({ ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' });
      for (const parent of coreSchoolParents) {
        expect(
          evaluateCoreSchoolOutcome(
            {
              outcome,
              source_kind: 'ATOMIC_CONTRACT',
              atomic_contract_id: parent,
            },
            enabled,
          ),
        ).toEqual({ ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' });
      }
      // Another outcome's own contract never activates this outcome.
      for (const other of CORE_SCHOOL_OUTCOMES) {
        if (other === outcome) continue;
        const otherContract = CORE_SCHOOL_OUTCOME_CONTRACT[other];
        expect(
          evaluateCoreSchoolOutcome(
            {
              outcome,
              source_kind: 'ATOMIC_CONTRACT',
              atomic_contract_id: otherContract,
            },
            new Set([...enabled, otherContract]),
          ),
        ).toEqual({ ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' });
      }
    }

    // The feature-02 routes the core-school profile mounts expose no
    // registration, GPA, rank, progression or competency path.
    const forbidden = /registration|gpa|rank|progression|competenc/i;
    for (const controller of [
      AcademicStructureController,
      AcademicAssessmentPolicyController,
      AcademicAssessmentReadController,
    ]) {
      const base = String(Reflect.getMetadata(PATH_METADATA, controller));
      expect(base).not.toMatch(forbidden);
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        if (name === 'constructor') continue;
        const handler = (
          controller.prototype as unknown as Record<string, unknown>
        )[name];
        if (typeof handler !== 'function') continue;
        const path = Reflect.getMetadata(PATH_METADATA, handler) as
          string | undefined;
        if (path !== undefined) expect(String(path)).not.toMatch(forbidden);
      }
    }
  });
});
