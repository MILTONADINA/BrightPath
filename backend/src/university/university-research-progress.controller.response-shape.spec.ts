import type {
  research_progress_records,
  research_progress_rules,
} from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchProgressController } from './university-research-progress.controller';
import { UniversityResearchProgressService } from './university-research-progress.service';
import { UniversityResearchProgressRuleService } from './university-research-progress-rule.service';
import {
  AT,
  INTENT,
  LATER,
  ORG,
  OTHER_ID,
  PROGRAMME,
  PROJECT,
  ROW_ID,
  STAFF,
  TENANT,
  USER,
  asPrisma,
  createReturns,
  createdData,
  fakePrisma,
  researchContext,
  seedCallerStaff,
  seedProject,
} from './university-research-shape.spec-helper';

/** INV-CONTRACT-023: progress rules and check-ins return their stored rows. */
describe('INV-CONTRACT-023 university research progress responses match their published DTOs', () => {
  const rule: research_progress_rules = {
    id: OTHER_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    programme_id: PROGRAMME,
    version: 1,
    frequency_days: 30,
    minimum_audience: ['student_self'],
    intent_id: INTENT,
    created_by: USER,
    created_at: AT,
  };
  const record: research_progress_records = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    rule_id: OTHER_ID,
    rule_version: 1,
    frequency_days: 30,
    audience: ['student_self'],
    summary: 'Chapter two drafted',
    next_due_at: LATER,
    recorded_by: STAFF,
    recorded_at: AT,
    intent_id: INTENT,
    intent_digest: 'digest',
  };

  function world() {
    const fake = fakePrisma();
    seedProject(fake);
    seedCallerStaff(fake);
    fake.programs.findFirst.mockResolvedValue({
      id: PROGRAMME,
      organization_id: ORG,
    });
    const prisma = asPrisma(fake);
    return {
      fake,
      progress: new UniversityResearchProgressService(prisma),
      rules: new UniversityResearchProgressRuleService(prisma),
    };
  }

  it('createRule: first write and replay', async () => {
    const { fake, rules } = world();
    createReturns(fake.research_progress_rules, rule);
    const dto = {
      intent_id: INTENT,
      programme_id: PROGRAMME,
      frequency_days: 30,
      minimum_audience: ['student_self' as const],
    };
    const first = await rules.createRule(researchContext(), dto);
    fake.research_progress_rules.findFirst.mockResolvedValueOnce(rule);
    const replay = await rules.createRule(researchContext(), dto);
    expect(fake.research_progress_rules.create).toHaveBeenCalledTimes(1);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          UniversityResearchProgressController,
          'createRule',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('createCheckIn: first write and replay', async () => {
    const { fake, progress } = world();
    fake.research_progress_rules.findFirst.mockResolvedValue(rule);
    createReturns(fake.research_progress_records, record);
    const dto = { intent_id: INTENT, summary: 'Chapter two drafted' };
    const first = await progress.createCheckIn(researchContext(), PROJECT, dto);
    fake.research_progress_records.findFirst.mockResolvedValueOnce({
      ...record,
      intent_digest: createdData(fake.research_progress_records).intent_digest,
    });
    const replay = await progress.createCheckIn(
      researchContext(),
      PROJECT,
      dto,
    );
    expect(fake.research_progress_records.create).toHaveBeenCalledTimes(1);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          UniversityResearchProgressController,
          'createCheckIn',
          body,
        ),
      ).toEqual([]);
    }
  });
});
