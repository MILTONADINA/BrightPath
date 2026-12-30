import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryCourseDraftController } from './tertiary-course-draft.controller';
import { UniversityCourseDraftService } from './university-course-draft.service';
import { universityTestRequest } from './university-test-context.spec-helper';
import { tertiaryShapeController } from './university-tertiary-shape.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';

const draft = (intent: string, base: number) => ({
  intent_id: intent,
  organization_id: SCHOOL,
  course_key: 'MTH101',
  base_version: base,
  prerequisites: [],
  corequisites: [],
  equivalencies: [],
  load_units: { credits: 3, contact_hours: 45 },
});

/** INV-CONTRACT-023: the course draft route publishes `courseDraftResult`. */
describe('INV-CONTRACT-023 tertiary course draft response matches its published DTO', () => {
  it('createVersion: version 1, its replay and version 2', async () => {
    const controller = await tertiaryShapeController(
      TertiaryCourseDraftController,
      [UniversityCourseDraftService],
      {
        organizations: [{ id: SCHOOL, tenant_id: TENANT }],
        tertiary_registration_policies: [
          {
            tenant_id: TENANT,
            organization_id: SCHOOL,
            version: 1,
            effective_from: new Date('2020-01-01T00:00:00.000Z'),
            load_limits: { credits: 30, contact_hours: 600 },
          },
        ],
      },
    );
    const req = universityTestRequest(TENANT, 'user-1', 'registrar', SCHOOL);
    const v1 = await controller.createVersion(draft('cd-1', 0), req);
    const replay = await controller.createVersion(draft('cd-1', 0), req);
    const v2 = await controller.createVersion(draft('cd-2', 1), req);
    expect([v1.status, replay.status, v2.version]).toEqual([
      'applied',
      'replayed',
      2,
    ]);
    for (const body of [v1, replay, v2]) {
      expect(
        routeResponseMismatches(
          TertiaryCourseDraftController,
          'createVersion',
          body,
        ),
      ).toEqual([]);
    }
  });
});
