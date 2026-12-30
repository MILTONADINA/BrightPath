import type { research_ethics_approvals } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchEthicsController } from './university-research-ethics.controller';
import { UniversityResearchEthicsService } from './university-research-ethics.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  built,
  double,
} from '../auth/role-grants/authority-source.di.spec-helper';
import {
  AT,
  INTENT,
  LATER,
  ORG,
  OTHER_ID,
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
 * INV-CONTRACT-023: recording and revoking an approval publish `approvalView`.
 * Revoke keeps the 201 it already sends and documents (no @HttpCode change).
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
    // FR-064: the project stores a researcher other than the caller.
    fake.students.findFirst.mockResolvedValue({ profile_id: OTHER_ID });
    createReturns(fake.research_ethics_approvals, approval);
    const service = await built(
      UniversityResearchEthicsService,
      { provide: PrismaService, useValue: asPrisma(fake) },
      double(UniversityResearchCapabilityService, {
        ...grantingCapability(),
        requireIndependentApproval: jest.fn().mockResolvedValue(undefined),
      }),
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

  it('revokeApproval: the revoked row re-read after the CAS, and the intent replay', async () => {
    const fake = fakePrisma();
    seedProject(fake);
    const service = new UniversityResearchEthicsService(
      asPrisma(fake),
      grantingCapability() as never,
    );
    const revoked = {
      ...approval,
      state: 'revoked',
      state_changed_at: LATER,
      state_intent_id: INTENT,
    };
    fake.research_ethics_approvals.findFirst.mockResolvedValueOnce(approval);
    fake.research_ethics_approvals.updateMany.mockResolvedValueOnce({
      count: 1,
    });
    fake.research_ethics_approvals.findFirstOrThrow.mockImplementationOnce(
      async () => ({
        ...revoked,
        state_intent_digest: updatedData().state_intent_digest,
      }),
    );
    const dto = { intent_id: INTENT };
    const first = await service.revokeApproval(
      researchContext(),
      PROJECT,
      ROW_ID,
      dto,
    );
    fake.research_ethics_approvals.findFirst.mockResolvedValueOnce({
      ...revoked,
      state_intent_digest: updatedData().state_intent_digest,
    });
    const replay = await service.revokeApproval(
      researchContext(),
      PROJECT,
      ROW_ID,
      dto,
    );
    expect(fake.research_ethics_approvals.updateMany).toHaveBeenCalledTimes(1);
    expect(replay).toEqual(first);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          UniversityResearchEthicsController,
          'revokeApproval',
          body,
        ),
      ).toEqual([]);
    }

    function updatedData(): { state_intent_digest: string } {
      const calls = fake.research_ethics_approvals.updateMany.mock
        .calls as Array<[{ data: { state_intent_digest: string } }]>;
      return calls[0][0].data;
    }
  });
});
