import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** Shared fixture for the feature-31 academic version specs (two tenants, sibling schools). */
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
export const SCHOOL = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const SIBLING_SCHOOL = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const ACTOR = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
export const INTENT = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
export const YEAR = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

export const SCHOOL_SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [SCHOOL],
};

type Fn = jest.Mock;

/** A Prisma double whose $transaction runs the callback against itself. */
export function prismaDouble(
  overrides: Record<string, Record<string, Fn>> = {},
) {
  const model = () => ({
    findFirst: jest.fn().mockResolvedValue(null),
    findUnique: jest.fn().mockResolvedValue(null),
    findMany: jest.fn().mockResolvedValue([]),
    create: jest.fn(),
    createMany: jest.fn().mockResolvedValue({ count: 0 }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    count: jest.fn().mockResolvedValue(0),
  });
  const db: Record<string, unknown> = {
    profiles: {
      ...model(),
      findUnique: jest.fn().mockResolvedValue({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        school_id: null,
      }),
    },
    // The school leaf's own profile carries the institution level (feature 62, ADR-006).
    schools: {
      ...model(),
      findFirst: jest.fn().mockResolvedValue({ level: 'secondary' }),
    },
    academic_years: model(),
    academic_calendar_versions: model(),
    academic_calendar_terms: model(),
    // Publishing a calendar writes the term rows the journeys read (BM-085).
    terms: model(),
    academic_cohort_versions: model(),
    academic_assignment_versions: model(),
    academic_resource_versions: model(),
    enrolment_memberships: model(),
    grade_levels: model(),
    // FR-005.b: cohort answers read whether the version has its derived class.
    classes: model(),
    // The level check also reads the structure in force, on the school's date.
    academic_level_structures: model(),
    tenants: model(),
    staff: model(),
    $executeRaw: jest.fn().mockResolvedValue(1),
    // A standalone school: its root row is found and no other school counted.
    organizations: model(),
    $queryRaw: jest.fn().mockResolvedValue([{ id: SCHOOL }]),
  };
  for (const [name, fns] of Object.entries(overrides)) {
    db[name] = { ...(db[name] as object), ...fns };
  }
  db.$transaction = jest.fn((work: (tx: unknown) => unknown) => work(db));
  return db as never;
}
