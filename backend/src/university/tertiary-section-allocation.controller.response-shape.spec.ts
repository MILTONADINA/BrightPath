import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiarySectionAllocationController } from './tertiary-section-allocation.controller';
import { UniversitySectionAllocationService } from './university-section-allocation.service';
import { universityTestRequest } from './university-test-context.spec-helper';
import { tertiaryShapeController } from './university-tertiary-shape.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OFFERING = '11111111-1111-4111-8111-111111111111';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const SECTION = '66666666-6666-4666-8666-666666666666';
const leaf = { tenant_id: TENANT, organization_id: SCHOOL };

/** INV-CONTRACT-023: the allocation route publishes `SectionAllocationResult`. */
describe('INV-CONTRACT-023 tertiary section allocation response matches its published DTO', () => {
  it('allocate: the placement and its replay', async () => {
    const controller = await tertiaryShapeController(
      TertiarySectionAllocationController,
      [UniversitySectionAllocationService],
      {
        students: [
          {
            id: LEARNER,
            ...leaf,
            profile_id: 'learner-user',
            deleted_at: null,
          },
        ],
        tertiary_offering_publications: [
          { ...leaf, offering_id: OFFERING, programme_key: 'BSC-CS' },
        ],
        tertiary_section_policies: [
          {
            ...leaf,
            programme_key: 'BSC-CS',
            version: 2,
            mode: 'administrator_placement',
            effective_from: new Date('2020-01-01'),
          },
        ],
        tertiary_offering_sections: [
          {
            id: SECTION,
            ...leaf,
            offering_id: OFFERING,
            section_label: 'B',
            capacity: 5,
            allocated_count: 0,
          },
        ],
      },
    );
    const req = universityTestRequest(
      TENANT,
      'allocator-1',
      'registrar',
      SCHOOL,
    );
    const body = {
      intent_id: 'intent-section-place-01',
      organization_id: SCHOOL,
      offering_id: OFFERING,
      student_id: LEARNER,
      section_id: SECTION,
      policy_version: 2,
    };
    const allocated = await controller.allocate(body, req);
    const replay = await controller.allocate(body, req);
    expect([allocated.status, replay.status]).toEqual([
      'allocated',
      'replayed',
    ]);
    for (const result of [allocated, replay]) {
      expect(
        routeResponseMismatches(
          TertiarySectionAllocationController,
          'allocate',
          result,
        ),
      ).toEqual([]);
    }
  });
});
