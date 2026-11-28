import type { research_proposal_reviews } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchReviewController } from './university-research-review.controller';
import { UniversityResearchReviewService } from './university-research-review.service';
import { reviewDigest } from './university-research-review.helper';
import {
  AT,
  INTENT,
  ORG,
  PROJECT,
  ROW_ID,
  STAFF,
  TENANT,
  asPrisma,
  fakePrisma,
  researchContext,
  seedProject,
} from './university-research-shape.spec-helper';

/**
 * INV-CONTRACT-023: a panel decision publishes `reviewView`; the feedback read
 * nests the same view. The committed intent and a fresh write use the same
 * mapper over a `research_proposal_reviews` row.
 */
describe('INV-CONTRACT-023 university research review responses match their published DTOs', () => {
  const dto = {
    intent_id: INTENT,
    examined_version: 1,
    decision: 'approve' as const,
    reasons: ['Sound method'],
    feedback_audiences: ['student_self' as const],
  };
  const review: research_proposal_reviews = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    examined_version: 1,
    decision: 'approve',
    reasons: ['Sound method'],
    feedback_audiences: ['student_self'],
    appeal_state: 'none',
    internal_notes: 'never sent',
    panel_member_id: STAFF,
    intent_id: INTENT,
    intent_digest: reviewDigest(PROJECT, dto),
    created_at: AT,
  };

  function service() {
    const fake = fakePrisma();
    seedProject(fake);
    fake.research_proposal_reviews.findFirst.mockResolvedValue(review);
    return new UniversityResearchReviewService(asPrisma(fake));
  }

  it('createReview: the committed decision', async () => {
    const body = await service().createReview(researchContext(), PROJECT, dto);
    expect(
      routeResponseMismatches(
        UniversityResearchReviewController,
        'createReview',
        body,
      ),
    ).toEqual([]);
  });

  it('feedback: the reasons released to the named audience', async () => {
    const body = await service().feedbackFor(
      researchContext(),
      PROJECT,
      ROW_ID,
      'student_self',
    );
    expect(
      routeResponseMismatches(
        UniversityResearchReviewController,
        'feedback',
        body,
      ),
    ).toEqual([]);
  });
});
