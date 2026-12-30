import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { CatalogueManifestKind } from './dto/tertiary-catalogue-publication.dto';
import { TertiaryCataloguePublicationController } from './tertiary-catalogue-publication.controller';
import { UniversityCataloguePublicationService } from './university-catalogue-publication.service';
import { universityTestRequest } from './university-test-context.spec-helper';
import { tertiaryShapeController } from './university-tertiary-shape.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const DRAFTER = 'drafter-1';

const closure = (intent: string) => ({
  intent_id: intent,
  organization_id: SCHOOL,
  items: [
    {
      kind: CatalogueManifestKind.COURSE,
      id: 'MTH101',
      reviewed: true,
      depends_on: [],
    },
    {
      kind: CatalogueManifestKind.PROGRAMME,
      id: 'BSC-CS',
      reviewed: true,
      depends_on: ['MTH101'],
    },
  ],
});

/** INV-CONTRACT-023: the closure route publishes `CataloguePublicationResult`. */
describe('INV-CONTRACT-023 tertiary catalogue publication response matches its published DTO', () => {
  it('publish: version 1, its replay and version 2', async () => {
    const controller = await tertiaryShapeController(
      TertiaryCataloguePublicationController,
      [UniversityCataloguePublicationService],
      {
        organizations: [{ id: SCHOOL, tenant_id: TENANT }],
        tertiary_course_versions: [
          {
            tenant_id: TENANT,
            organization_id: SCHOOL,
            course_key: 'MTH101',
            actor_id: DRAFTER,
          },
        ],
        tertiary_programme_versions: [
          {
            tenant_id: TENANT,
            organization_id: SCHOOL,
            programme_key: 'BSC-CS',
            actor_id: DRAFTER,
          },
        ],
      },
    );
    const req = universityTestRequest(TENANT, 'user-1', 'vice_chancellor');
    const v1 = await controller.publish(closure('c-1'), req);
    const replay = await controller.publish(closure('c-1'), req);
    const v2 = await controller.publish(closure('c-2'), req);
    expect([v1.status, replay.status, v2.publication_version]).toEqual([
      'published',
      'replayed',
      2,
    ]);
    for (const body of [v1, replay, v2]) {
      expect(
        routeResponseMismatches(
          TertiaryCataloguePublicationController,
          'publish',
          body,
        ),
      ).toEqual([]);
    }
  });
});
