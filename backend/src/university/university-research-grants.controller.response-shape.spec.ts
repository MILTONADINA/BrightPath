import type { research_data_grants } from '@prisma/client';
import { governedResearchFixture } from './university-governance-readers.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchGrantsController } from './university-research-grants.controller';
import { UniversityResearchGrantsService } from './university-research-grants.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import {
  AT,
  INTENT,
  ORG,
  OTHER_ID,
  PROJECT,
  ROW_ID,
  TENANT,
  USER,
  asPrisma,
  createReturns,
  fakePrisma,
  researchContext,
  seedProject,
} from './university-research-shape.spec-helper';

/** INV-CONTRACT-023: a purpose grant returns its stored row; the access check its verdict. */
describe('INV-CONTRACT-023 university research grant responses match their published DTOs', () => {
  // FR-024: every research data grant carries a future valid_to.
  const VALID_TO = new Date(Date.now() + 86_400_000);
  const grant: research_data_grants = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    holder_user_id: OTHER_ID,
    purpose: 'draft_access',
    active: true,
    granted_by: USER,
    granted_at: AT,
    intent_id: INTENT,
    valid_to: VALID_TO,
    revoked_at: null,
    revoked_by: null,
    revoke_intent_id: null,
  };

  function world() {
    const fake = fakePrisma();
    seedProject(fake);
    // FR-024: a current research.grant.issue capability of the caller in ORG.
    fake.research_capability_grants.findMany.mockResolvedValue([
      {
        id: ROW_ID,
        organization_id: ORG,
        valid_from: AT,
        valid_to: null,
        revoked_at: null,
      },
    ]);
    fake.research_governance_decisions.findFirst.mockImplementation(
      governedResearchFixture().research_governance_decisions.findFirst,
    );
    // FR-024: the holder is a member of the tenant in ORG.
    fake.user_roles.findFirst.mockResolvedValue({ id: OTHER_ID });
    const prisma = asPrisma(fake);
    return {
      fake,
      service: new UniversityResearchGrantsService(
        prisma,
        new UniversityResearchCapabilityService(prisma),
      ),
    };
  }

  it('createGrant: first write, replay and an already-live grant', async () => {
    const { fake, service } = world();
    createReturns(fake.research_data_grants, grant);
    const dto = {
      intent_id: INTENT,
      holder_user_id: OTHER_ID,
      purpose: 'draft_access' as const,
      valid_to: VALID_TO.toISOString(),
    };
    const first = await service.createGrant(researchContext(), PROJECT, dto);
    fake.research_data_grants.findFirst.mockResolvedValueOnce(grant);
    const replay = await service.createGrant(researchContext(), PROJECT, dto);
    fake.research_data_grants.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(grant);
    const live = await service.createGrant(researchContext(), PROJECT, dto);
    expect(fake.research_data_grants.create).toHaveBeenCalledTimes(1);
    for (const body of [first, replay, live]) {
      expect(
        routeResponseMismatches(
          UniversityResearchGrantsController,
          'createGrant',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('revokeGrant: first revocation and its replay', async () => {
    const { fake, service } = world();
    const revoked = {
      ...grant,
      active: false,
      revoked_at: AT,
      revoked_by: USER,
      revoke_intent_id: OTHER_ID,
    };
    fake.research_data_grants.findFirst
      .mockResolvedValueOnce(grant)
      .mockResolvedValueOnce(revoked);
    fake.research_data_grants.findFirstOrThrow.mockResolvedValue(revoked);
    const dto = { intent_id: OTHER_ID };
    const first = await service.revokeGrant(
      researchContext(),
      PROJECT,
      ROW_ID,
      dto,
    );
    const replay = await service.revokeGrant(
      researchContext(),
      PROJECT,
      ROW_ID,
      dto,
    );
    expect(fake.research_data_grants.updateMany).toHaveBeenCalledTimes(1);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          UniversityResearchGrantsController,
          'revokeGrant',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('participantDataAccess: the granted verdict', async () => {
    const { fake, service } = world();
    fake.research_data_grants.findMany.mockResolvedValue([
      { purpose: 'participant_data' },
    ]);
    const body = await service.participantDataAccess(
      researchContext(),
      PROJECT,
    );
    expect(
      routeResponseMismatches(
        UniversityResearchGrantsController,
        'participantDataAccess',
        body,
      ),
    ).toEqual([]);
  });
});
