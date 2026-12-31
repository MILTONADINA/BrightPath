import type { research_proposal_versions } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchProposalVersionController } from './university-research-proposal-version.controller';
import { UniversityResearchProposalVersionService } from './university-research-proposal-version.service';
import {
  AT,
  INTENT,
  ORG,
  PROJECT,
  ROW_ID,
  STAFF,
  TENANT,
  asPrisma,
  createReturns,
  createdData,
  fakePrisma,
  researchContext,
  seedCallerStaff,
  seedProject,
} from './university-research-shape.spec-helper';

/** INV-CONTRACT-023: proposal versions publish `proposalVersionView`. */
describe('INV-CONTRACT-023 university research proposal-version responses match their published DTOs', () => {
  const version: research_proposal_versions = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    version: 1,
    content_digest: 'c'.repeat(64),
    transition: 'submitted',
    provenance: 'AUTHORED',
    actor_id: STAFF,
    recorded_at: AT,
    intent_id: INTENT,
    intent_digest: 'digest',
    created_at: AT,
  };

  function world() {
    const fake = fakePrisma();
    seedProject(fake, 0);
    seedCallerStaff(fake);
    return {
      fake,
      service: new UniversityResearchProposalVersionService(asPrisma(fake)),
    };
  }

  it('createVersion: first append by the supervisor and replay', async () => {
    const { fake, service } = world();
    createReturns(fake.research_proposal_versions, version);
    const dto = {
      intent_id: INTENT,
      base_version: 0,
      content_digest: 'c'.repeat(64),
      transition: 'submitted' as const,
    };
    const first = await service.appendVersion(researchContext(), PROJECT, dto);
    fake.research_proposal_versions.findFirst.mockResolvedValue({
      ...version,
      intent_digest: createdData(fake.research_proposal_versions).intent_digest,
    });
    const replay = await service.appendVersion(researchContext(), PROJECT, dto);
    expect(fake.research_proposal_versions.create).toHaveBeenCalledTimes(1);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          UniversityResearchProposalVersionController,
          'createVersion',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('listVersions: a page with rows and an empty page', async () => {
    const { fake, service } = world();
    fake.research_proposal_versions.findMany.mockResolvedValueOnce([version]);
    const page = await service.listVersions(researchContext(), PROJECT, {});
    expect(page.items).toHaveLength(1);
    const empty = await service.listVersions(researchContext(), PROJECT, {
      limit: 5,
      cursor: 10,
    });
    for (const body of [page, empty]) {
      expect(
        routeResponseMismatches(
          UniversityResearchProposalVersionController,
          'listVersions',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('getVersion: one exact stored version', async () => {
    const { fake, service } = world();
    fake.research_proposal_versions.findMany.mockResolvedValue([version]);
    const body = await service.getVersion(researchContext(), PROJECT, 1);
    expect(
      routeResponseMismatches(
        UniversityResearchProposalVersionController,
        'getVersion',
        body,
      ),
    ).toEqual([]);
  });
});
