import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { TvetCompetencyRecordOutcomeDto } from '../dto/tvet-competency-versions.dto';
import { deriveTvetCompetency } from './tvet-competency-derivation';
import {
  tvetOutcomeFixture as o,
  tvetRuleFixture,
} from './tvet-competency-fixtures.spec-helper';

describe('FR-008 server-side derivation records the rule version; clients cannot submit results', () => {
  it('BP-BLUEPRINT-0613-001 FR-008 the derivation names the rule version and the component outcomes it used', () => {
    const d = deriveTvetCompetency(tvetRuleFixture(), [
      o('theory', 'C'),
      o('practical', 'NYC'),
    ]);
    expect(d).toMatchObject({
      state: 'assessed',
      result: 'NYC',
      ruleVersionId: 'rule-1',
    });
    expect(d.componentOutcomeIds.sort()).toEqual([
      'practical-NYC-a1',
      'theory-C-a1',
    ]);
  });
  it('BP-BLUEPRINT-0613-001 FR-008 a client-submitted overall result or assessor identity is rejected by the DTO', () => {
    const body = {
      organization_id: '00000000-0000-4000-8000-000000000001',
      intent_id: '00000000-0000-4000-8000-000000000002',
      component_key: 'theory',
      value: 'C',
      evidence_form: 'written',
      evidence_refs: [],
      overall_result: 'competent',
      assessor_staff_id: '00000000-0000-4000-8000-000000000003',
    };
    const errors = validateSync(
      plainToInstance(TvetCompetencyRecordOutcomeDto, body),
      {
        whitelist: true,
        forbidNonWhitelisted: true,
      },
    );
    expect(errors.map((e) => e.property).sort()).toEqual([
      'assessor_staff_id',
      'overall_result',
    ]);
  });
});
