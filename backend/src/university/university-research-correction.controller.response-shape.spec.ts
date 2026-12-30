import type { research_correction_cycles } from '@prisma/client';
import { UserRole } from '../auth/roles.decorator';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchCorrectionController } from './university-research-correction.controller';
import { UniversityResearchCorrectionService } from './university-research-correction.service';
import {
  AT,
  INTENT,
  ORG,
  PROJECT,
  ROW_ID,
  STUDENT,
  TENANT,
  USER,
  asPrisma,
  createReturns,
  createdData,
  fakePrisma,
  researchContext,
  seedProject,
} from './university-research-shape.spec-helper';

/** INV-CONTRACT-023: a correction cycle publishes `correctionView`. */
describe('INV-CONTRACT-023 university research correction response matches its published DTO', () => {
  const cycle: research_correction_cycles = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    base_version: 1,
    resubmitted_version: 1,
    content_digest: 'a'.repeat(64),
    submitted_by: USER,
    intent_id: INTENT,
    intent_digest: 'digest',
    created_at: AT,
  };

  it('resubmit: first write and replay', async () => {
    const fake = fakePrisma();
    seedProject(fake);
    fake.students.findFirst.mockResolvedValue({ id: STUDENT });
    fake.research_thesis_submissions.findFirst.mockResolvedValue({
      version: 1,
    });
    createReturns(fake.research_correction_cycles, cycle);
    const service = new UniversityResearchCorrectionService(asPrisma(fake));
    const context = researchContext(UserRole.STUDENT);
    const dto = {
      intent_id: INTENT,
      base_version: 1,
      content_digest: 'a'.repeat(64),
    };
    const first = await service.resubmit(context, PROJECT, dto);
    fake.research_correction_cycles.findFirst.mockResolvedValue({
      ...cycle,
      intent_digest: createdData(fake.research_correction_cycles).intent_digest,
    });
    const replay = await service.resubmit(context, PROJECT, dto);
    expect(fake.research_correction_cycles.create).toHaveBeenCalledTimes(1);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          UniversityResearchCorrectionController,
          'resubmit',
          body,
        ),
      ).toEqual([]);
    }
  });
});
