import type { research_data_grants } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchGrantsController } from './university-research-grants.controller';
import { UniversityResearchGrantsService } from './university-research-grants.service';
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
  };

  function world() {
    const fake = fakePrisma();
    seedProject(fake);
    return {
      fake,
      service: new UniversityResearchGrantsService(asPrisma(fake)),
    };
  }

  it('createGrant: first write, replay and an already-live grant', async () => {
    const { fake, service } = world();
    createReturns(fake.research_data_grants, grant);
    const dto = {
      intent_id: INTENT,
      holder_user_id: OTHER_ID,
      purpose: 'draft_access' as const,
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
