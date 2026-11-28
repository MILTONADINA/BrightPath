import type {
  research_proposal_reviews,
  research_review_corrections,
} from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchReviewCorrectionController } from './university-research-review-correction.controller';
import { UniversityResearchReviewCorrectionService } from './university-research-review-correction.service';
import { correctionDigest } from './university-research-review-correction.helper';
import {
  AT,
  INTENT,
  ORG,
  OTHER_ID,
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
 * INV-CONTRACT-023: a correction publishes `{ correction, original_decision,
 * implies_collection }` and the list an offset page of `correctionView`. The
 * committed intent and a fresh write use the same mapper over a
 * `research_review_corrections` row.
 */
describe('INV-CONTRACT-023 university research review-correction responses match their published DTOs', () => {
  const dto = {
    intent_id: INTENT,
    kind: 'appeal' as const,
    reasons: ['Evidence overlooked'],
  };
  const review: research_proposal_reviews = {
    id: OTHER_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    examined_version: 1,
    decision: 'reject',
    reasons: ['Weak method'],
    feedback_audiences: [],
    appeal_state: 'none',
    internal_notes: null,
    panel_member_id: STAFF,
    intent_id: OTHER_ID,
    intent_digest: 'digest',
    created_at: AT,
  };
  const correction: research_review_corrections = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    review_id: OTHER_ID,
    kind: 'appeal',
    reasons: ['Evidence overlooked'],
    actor_id: STAFF,
    intent_id: INTENT,
    intent_digest: correctionDigest(OTHER_ID, dto),
    created_at: AT,
  };

  function world() {
    const fake = fakePrisma();
    seedProject(fake);
    fake.research_proposal_reviews.findFirst.mockResolvedValue(review);
    fake.research_review_corrections.findFirst.mockResolvedValue(correction);
    return {
      fake,
      service: new UniversityResearchReviewCorrectionService(asPrisma(fake)),
    };
  }

  it('recordCorrection: the committed correction with its original decision', async () => {
    const { service } = world();
    const body = await service.recordCorrection(
      researchContext(),
      PROJECT,
      OTHER_ID,
      dto,
    );
    expect(
      routeResponseMismatches(
        UniversityResearchReviewCorrectionController,
        'recordCorrection',
        body,
      ),
    ).toEqual([]);
  });

  it('listCorrections: a page with rows and an empty page', async () => {
    const { fake, service } = world();
    fake.research_review_corrections.findMany.mockResolvedValueOnce([
      correction,
    ]);
    const page = await service.listCorrections(
      researchContext(),
      PROJECT,
      OTHER_ID,
      {},
    );
    expect(page.items).toHaveLength(1);
    const empty = await service.listCorrections(
      researchContext(),
      PROJECT,
      OTHER_ID,
      { limit: 10, offset: 50 },
    );
    for (const body of [page, empty]) {
      expect(
        routeResponseMismatches(
          UniversityResearchReviewCorrectionController,
          'listCorrections',
          body,
        ),
      ).toEqual([]);
    }
  });
});
