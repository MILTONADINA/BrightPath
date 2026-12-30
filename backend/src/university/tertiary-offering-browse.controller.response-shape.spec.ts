import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryOfferingBrowseController } from './tertiary-offering-browse.controller';
import { UniversityOfferingBrowseService } from './university-offering-browse.service';
import { universityTestRequest } from './university-test-context.spec-helper';
import { tertiaryShapeController } from './university-tertiary-shape.spec-helper';
import type { Tables } from './university-tertiary-prisma.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const offeringId = (n: number) => `0000000${n}-0000-4000-8000-000000000000`;

const pub = (n: number) => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  offering_id: offeringId(n),
  programme_key: 'BSC-CS',
  period_key: '2026-S1',
  category: n % 2 === 0 ? 'elective' : 'core',
  effective_capacity: 2,
  slot_starts_at: null,
  slot_ends_at: null,
});

function fixture(publications: number[]): Tables {
  return {
    students: [
      {
        id: LEARNER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        profile_id: 'learner-user',
        deleted_at: null,
      },
    ],
    programs: [
      {
        id: 'prog-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        program_code: 'BSC-CS',
      },
    ],
    student_program_enrollments: [
      {
        id: 'enr-1',
        tenant_id: TENANT,
        student_id: LEARNER,
        program_id: 'prog-1',
        status: 'active',
      },
    ],
    tertiary_academic_period_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        period_key: '2026-S1',
        version: 1,
      },
    ],
    tertiary_browse_policies: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        programme_key: 'BSC-CS',
        version: 3,
        categories: ['core', 'elective'],
        effective_from: new Date('2020-01-01'),
      },
    ],
    tertiary_offering_publications: publications.map(pub),
    tertiary_course_reservations: [
      { tenant_id: TENANT, offering_id: offeringId(1), outcome: 'reserved' },
      { tenant_id: TENANT, offering_id: offeringId(1), outcome: 'reserved' },
    ],
  };
}

/** INV-CONTRACT-023: browse publishes `OfferingBrowseResult` (rows, last page, empty). */
describe('INV-CONTRACT-023 tertiary offering browse response matches its published DTO', () => {
  it('browse: a page with a cursor, the last page and an empty result', async () => {
    const req = universityTestRequest(
      TENANT,
      'registrar-1',
      'registrar',
      SCHOOL,
    );
    const query = (limit?: number, cursor?: string) => ({
      organization_id: SCHOOL,
      student_id: LEARNER,
      programme_key: 'BSC-CS',
      period_key: '2026-S1',
      ...(limit ? { limit } : {}),
      ...(cursor ? { cursor } : {}),
    });
    const browse = await tertiaryShapeController(
      TertiaryOfferingBrowseController,
      [UniversityOfferingBrowseService],
      fixture([1, 2, 3]),
    );
    const first = await browse.browse(query(2), req);
    const last = await browse.browse(query(2, first.next_cursor), req);
    const none = await tertiaryShapeController(
      TertiaryOfferingBrowseController,
      [UniversityOfferingBrowseService],
      fixture([]),
    );
    const empty = await none.browse(query(), req);
    expect(first.next_cursor).toEqual(expect.any(String));
    expect(last.next_cursor).toBeUndefined();
    expect(empty.state).toBe('empty');
    for (const body of [first, last, empty]) {
      expect(
        routeResponseMismatches(
          TertiaryOfferingBrowseController,
          'browse',
          body,
        ),
      ).toEqual([]);
    }
  });
});
