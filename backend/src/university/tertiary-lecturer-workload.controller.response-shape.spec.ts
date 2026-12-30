import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryLecturerWorkloadController } from './tertiary-lecturer-workload.controller';
import { UniversityLecturerAssignmentEndService } from './university-lecturer-assignment-end.service';
import { UniversityLecturerAssignmentService } from './university-lecturer-assignment.service';
import { UniversityLecturerWorkloadReadService } from './university-lecturer-workload-read.service';
import { universityTestRequest } from './university-test-context.spec-helper';
import { tertiaryShapeController } from './university-tertiary-shape.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const OFFERINGS = [1, 2].map((n) => `1111111${n}-1111-4111-8111-111111111111`);

const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(TertiaryLecturerWorkloadController, handler, body);

/** INV-CONTRACT-023: assign, end and project publish `lecturerResult` and the projection. */
describe('INV-CONTRACT-023 tertiary lecturer workload responses match their published DTOs', () => {
  it('assign (assigned, replayed), end (ended, already ended) and project', async () => {
    const controller = await tertiaryShapeController(
      TertiaryLecturerWorkloadController,
      [
        UniversityLecturerAssignmentService,
        UniversityLecturerAssignmentEndService,
        UniversityLecturerWorkloadReadService,
      ],
      {
        staff: [
          {
            id: STAFF,
            tenant_id: TENANT,
            organization_id: SCHOOL,
            employment_status: 'active',
          },
        ],
        course_offerings: OFFERINGS.map((id) => ({
          id,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          courses: { credit_hours: 3, theory_hours: 2, practical_hours: 1 },
        })),
        tertiary_workload_rule_versions: [
          {
            tenant_id: TENANT,
            organization_id: SCHOOL,
            version: 4,
            max_courses: 2,
            max_credit_hundredths: 600,
            effective_from: new Date('2020-01-01'),
          },
        ],
      },
    );
    const req = universityTestRequest(
      TENANT,
      'coordinator-1',
      'program_coordinator',
      SCHOOL,
    );
    const assign = (n: number) =>
      controller.assign(
        {
          intent_id: `intent-assign-${n}`,
          organization_id: SCHOOL,
          staff_id: STAFF,
          offering_id: OFFERINGS[n - 1],
        },
        req,
      );
    const first = await assign(1);
    const replay = await assign(1);
    await assign(2);
    expect([first.status, replay.status]).toEqual(['assigned', 'replayed']);
    for (const body of [first, replay]) {
      expect(shape('assign', body)).toEqual([]);
    }
    const end = () =>
      controller.end(
        {
          intent_id: 'intent-end-1',
          organization_id: SCHOOL,
          assignment_id: first.assignment_id,
        },
        req,
      );
    const ended = await end();
    const again = await end();
    expect(ended.status).toBe('ended');
    for (const body of [ended, again]) {
      expect(shape('end', body)).toEqual([]);
    }
    const projection = await controller.project(
      { organization_id: SCHOOL, staff_id: STAFF },
      req,
    );
    expect(projection.assignments).toHaveLength(1);
    expect(shape('project', projection)).toEqual([]);
  });
});
