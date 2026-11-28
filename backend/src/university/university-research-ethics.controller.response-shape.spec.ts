import type { research_ethics_approvals } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchEthicsController } from './university-research-ethics.controller';
import { UniversityResearchEthicsService } from './university-research-ethics.service';
import {
  AT,
  INTENT,
  LATER,
  ORG,
  PROJECT,
  ROW_ID,
  TENANT,
  USER,
  asPrisma,
  createReturns,
  createdData,
  fakePrisma,
  grantingCapability,
  researchContext,
  seedProject,
} from './university-research-shape.spec-helper';

/**
 * INV-CONTRACT-023: recording an approval publishes `approvalView`. The
 * revoke route is left without a schema on purpose: it documents 201 for a
 * transition that creates no resource (an owner status decision).
 */
describe('INV-CONTRACT-023 university research ethics response matches its published DTO', () => {
  const approval: research_ethics_approvals = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    scope: ['people'],
    site_ids: [],
    valid_from: AT,
    valid_to: null,
    state: 'active',
    state_changed_at: null,
    state_intent_id: null,
    state_intent_digest: null,
    intent_id: INTENT,
    intent_digest: 'digest',
    recorded_by: USER,
    recorded_at: AT,
  };

  it('recordApproval: first write, replay, and a closed, state-changed row', async () => {
    const fake = fakePrisma();
    seedProject(fake);
    createReturns(fake.research_ethics_approvals, approval);
    const service = new UniversityResearchEthicsService(
      asPrisma(fake),
      grantingCapability() as never,
    );
    const dto = {
      intent_id: INTENT,
      scope: ['people'],
      valid_from: AT.toISOString(),
    };
    const first = await service.recordApproval(researchContext(), PROJECT, dto);
    const digest = createdData(fake.research_ethics_approvals).intent_digest;
    fake.research_ethics_approvals.findFirst.mockResolvedValueOnce({
      ...approval,
      intent_digest: digest,
    });
    const replay = await service.recordApproval(
      researchContext(),
      PROJECT,
      dto,
    );
    fake.research_ethics_approvals.findFirst.mockResolvedValueOnce({
      ...approval,
      intent_digest: digest,
      valid_to: LATER,
      state: 'revoked',
      state_changed_at: LATER,
    });
    const changed = await service.recordApproval(
      researchContext(),
      PROJECT,
      dto,
    );
    expect(changed.state_changed_at).not.toBeNull();
    for (const body of [first, replay, changed]) {
      expect(
        routeResponseMismatches(
          UniversityResearchEthicsController,
          'recordApproval',
          body,
        ),
      ).toEqual([]);
    }
  });
});
