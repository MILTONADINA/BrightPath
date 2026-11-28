import type { research_publication_records } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchPublicationController } from './university-research-publication.controller';
import { UniversityResearchPublicationService } from './university-research-publication.service';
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

/** INV-CONTRACT-023: a publication record publishes `publicationView`. */
describe('INV-CONTRACT-023 university research publication response matches its published DTO', () => {
  const record: research_publication_records = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    identifier_kind: 'doi',
    identifier_value: '10.1234/example.5678',
    contributor_roles: ['author'],
    venue: 'Journal of Examples',
    provenance_status: 'UNVERIFIED',
    verified_source: null,
    public_disclosure: false,
    recorded_by: STAFF,
    intent_id: INTENT,
    intent_digest: 'digest',
    created_at: AT,
  };

  it('createPublication: first write, replay and a verified stored row', async () => {
    const fake = fakePrisma();
    seedProject(fake);
    seedCallerStaff(fake);
    createReturns(fake.research_publication_records, record);
    const service = new UniversityResearchPublicationService(asPrisma(fake));
    const dto = {
      intent_id: INTENT,
      identifier_kind: 'doi' as const,
      identifier_value: '10.1234/example.5678',
      contributor_roles: ['author'],
      venue: 'Journal of Examples',
    };
    const first = await service.createPublication(
      researchContext(),
      PROJECT,
      dto,
    );
    const digest = createdData(fake.research_publication_records).intent_digest;
    fake.research_publication_records.findFirst.mockResolvedValueOnce({
      ...record,
      intent_digest: digest,
    });
    const replay = await service.createPublication(
      researchContext(),
      PROJECT,
      dto,
    );
    fake.research_publication_records.findFirst.mockResolvedValueOnce({
      ...record,
      intent_digest: digest,
      provenance_status: 'VERIFIED_BY_CONFIGURED_SOURCE',
    });
    const verified = await service.createPublication(
      researchContext(),
      PROJECT,
      dto,
    );
    for (const body of [first, replay, verified]) {
      expect(
        routeResponseMismatches(
          UniversityResearchPublicationController,
          'createPublication',
          body,
        ),
      ).toEqual([]);
    }
  });
});
