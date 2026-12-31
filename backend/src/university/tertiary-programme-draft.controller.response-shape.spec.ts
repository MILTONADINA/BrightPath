import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryProgrammeDraftController } from './tertiary-programme-draft.controller';
import { UniversityProgrammeDraftService } from './university-programme-draft.service';
import { universityTestRequest } from './university-test-context.spec-helper';
import { tertiaryShapeController } from './university-tertiary-shape.spec-helper';

const TENANT = 'tenant-1';
const PROGRAMME = 'e0000000-0000-4000-8000-00000000000e';
const SCHOOL = 'school-a';

const draft = (intent: string, base: number) => ({
  intent_id: intent,
  organization_id: SCHOOL,
  academic_program_id: PROGRAMME,
  programme_key: 'BSC-CS',
  base_version: base,
  components: ['MTH101'],
  rule_provenance: ['rule-catalogue-2027-01'],
  effective_from: '2027-01-01',
  effective_to: '2027-12-31',
});

/** INV-CONTRACT-023: the programme draft route publishes `ProgrammeDraftWriteResult`. */
describe('INV-CONTRACT-023 tertiary programme draft response matches its published DTO', () => {
  it('createVersion: version 1, its replay and version 2', async () => {
    const controller = await tertiaryShapeController(
      TertiaryProgrammeDraftController,
      [UniversityProgrammeDraftService],
      {
        organizations: [{ id: SCHOOL, tenant_id: TENANT }],
        academic_programs: [
          {
            id: PROGRAMME,
            tenant_id: TENANT,
            academic_departments: {
              tenant_id: TENANT,
              faculties: { tenant_id: TENANT, organization_id: SCHOOL },
            },
          },
        ],
        academic_programme_versions: [
          {
            tenant_id: TENANT,
            organization_id: SCHOOL,
            programme_id: PROGRAMME,
            version_no: 1,
            draft_id: 'd',
            effective_from: new Date(0),
          },
        ],
        academic_programme_drafts: [
          {
            tenant_id: TENANT,
            organization_id: SCHOOL,
            id: 'd',
            is_offered: true,
          },
        ],
        tertiary_course_versions: [
          {
            tenant_id: TENANT,
            organization_id: SCHOOL,
            course_key: 'MTH101',
            version: 1,
          },
        ],
      },
    );
    const req = universityTestRequest(TENANT, 'user-1', 'registrar', SCHOOL);
    const v1 = await controller.createVersion(draft('pd-1', 0), req);
    const replay = await controller.createVersion(draft('pd-1', 0), req);
    const v2 = await controller.createVersion(draft('pd-2', 1), req);
    expect([v1.status, replay.status, v2.version]).toEqual([
      'applied',
      'replayed',
      2,
    ]);
    for (const body of [v1, replay, v2]) {
      expect(
        routeResponseMismatches(
          TertiaryProgrammeDraftController,
          'createVersion',
          body,
        ),
      ).toEqual([]);
    }
  });
});
