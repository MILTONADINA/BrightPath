import type { research_thesis_submissions } from '@prisma/client';
import { UserRole } from '../auth/roles.decorator';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchSubmissionController } from './university-research-submission.controller';
import { UniversityResearchSubmissionService } from './university-research-submission.service';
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

/** INV-CONTRACT-023: a thesis submission publishes `submissionView`. */
describe('INV-CONTRACT-023 university research submission response matches its published DTO', () => {
  const submission: research_thesis_submissions = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    version: 1,
    content_digest: 'b'.repeat(64),
    receipt_id: 'receipt-1',
    submitted_by: USER,
    intent_id: INTENT,
    intent_digest: 'digest',
    created_at: AT,
  };

  it('submit: first write and replay', async () => {
    const fake = fakePrisma();
    seedProject(fake);
    fake.students.findFirst.mockResolvedValue({ id: STUDENT });
    createReturns(fake.research_thesis_submissions, submission);
    const service = new UniversityResearchSubmissionService(asPrisma(fake));
    const context = researchContext(UserRole.STUDENT);
    const dto = { intent_id: INTENT, content_digest: 'b'.repeat(64) };
    const first = await service.submit(context, PROJECT, dto);
    fake.research_thesis_submissions.findFirst.mockResolvedValue({
      ...submission,
      intent_digest: createdData(fake.research_thesis_submissions)
        .intent_digest,
    });
    const replay = await service.submit(context, PROJECT, dto);
    expect(fake.research_thesis_submissions.create).toHaveBeenCalledTimes(1);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          UniversityResearchSubmissionController,
          'submit',
          body,
        ),
      ).toEqual([]);
    }
  });
});
