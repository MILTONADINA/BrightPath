import type {
  research_defence_records,
  research_examination_decisions,
} from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchDefenceController } from './university-research-defence.controller';
import { UniversityResearchDefenceService } from './university-research-defence.service';
import { UniversityResearchDecisionService } from './university-research-decision.service';
import {
  decisionDigest,
  defenceDigest,
} from './university-research-defence.helper';
import {
  AT,
  INTENT,
  ORG,
  OTHER_ID,
  PROJECT,
  ROW_ID,
  STAFF,
  TENANT,
  USER,
  asPrisma,
  fakePrisma,
  grantingCapability,
  researchContext,
  seedCallerStaff,
  seedProject,
} from './university-research-shape.spec-helper';

/**
 * INV-CONTRACT-023: defences publish `defenceView` and decisions publish
 * `decisionView`. The service answers a committed intent and a fresh write
 * with the same mapper over a row of the same model, so the replay driven
 * here exercises the published shape on a full stored row.
 */
describe('INV-CONTRACT-023 university research defence responses match their published DTOs', () => {
  it('recordDefence: the committed record', async () => {
    const fake = fakePrisma();
    seedProject(fake);
    const dto = {
      intent_id: INTENT,
      defence_interval_id: OTHER_ID,
      attendance: 'attended' as const,
      accommodation: 'none',
      vocabulary_version: 'v1',
    };
    const row: research_defence_records = {
      id: ROW_ID,
      tenant_id: TENANT,
      organization_id: ORG,
      project_id: PROJECT,
      calendar_interval_id: OTHER_ID,
      attendance: 'attended',
      accommodation: 'none',
      vocabulary_version: 'v1',
      recorded_by: USER,
      intent_id: INTENT,
      intent_digest: defenceDigest(PROJECT, dto),
      created_at: AT,
    };
    fake.research_defence_records.findFirst.mockResolvedValue(row);
    const service = new UniversityResearchDefenceService(
      asPrisma(fake),
      grantingCapability() as never,
    );
    const body = await service.record(researchContext(), PROJECT, dto);
    expect(
      routeResponseMismatches(
        UniversityResearchDefenceController,
        'recordDefence',
        body,
      ),
    ).toEqual([]);
  });

  it('issueDecision: the committed decision of the appointed examiner', async () => {
    const fake = fakePrisma();
    seedProject(fake);
    seedCallerStaff(fake);
    fake.examiner_appointments.findFirst.mockResolvedValue({
      examiner_id: STAFF,
    });
    const dto = {
      intent_id: INTENT,
      defence_record_id: OTHER_ID,
      label: 'pass',
      reasons: ['Met the standard'],
    };
    const row: research_examination_decisions = {
      id: ROW_ID,
      tenant_id: TENANT,
      organization_id: ORG,
      project_id: PROJECT,
      defence_record_id: OTHER_ID,
      label: 'pass',
      vocabulary_version: 'v1',
      reasons: ['Met the standard'],
      issued_by: STAFF,
      intent_id: INTENT,
      intent_digest: decisionDigest(PROJECT, dto),
      created_at: AT,
    };
    fake.research_examination_decisions.findFirst.mockResolvedValue(row);
    const service = new UniversityResearchDecisionService(asPrisma(fake));
    const body = await service.issue(researchContext(), PROJECT, dto);
    expect(
      routeResponseMismatches(
        UniversityResearchDefenceController,
        'issueDecision',
        body,
      ),
    ).toEqual([]);
  });
});
