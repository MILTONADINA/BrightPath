import { AcademicResourceVersionService } from './academic-resource-version.service';
import {
  ACTOR,
  INTENT,
  SCHOOL,
  SCHOOL_SCOPE,
  TENANT,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn().mockResolvedValue('2027-02-01'),
}));

/**
 * FR-038: an in-use change touches no timetable or booking record. A resource
 * with no facility link answers that nothing can be determined, never a list.
 * The linked cases are in FR-038.invalidated-bookings.spec.ts.
 */
const KEY = '44444444-4444-4444-8444-444444444444';
const dto = {
  intent_id: INTENT,
  name: 'Lab 2',
  resource_kind: 'laboratory',
  capacity: 30,
  effective_from: '2027-03-01',
  availability: [],
  accessibility: [],
  safety_assertions: [],
  evidence_provenance: 'Re-measured',
  base_version_no: 1,
};
const published = {
  id: 'r1',
  resource_key: KEY,
  version_no: 1,
  name: 'Lab 1',
  resource_kind: 'laboratory',
  capacity: 24,
  effective_from: new Date('2027-01-01T00:00:00.000Z'),
  availability: [],
  accessibility: [],
  safety_assertions: [],
  evidence_provenance: 'Original survey',
  status: 'published',
  published_at: new Date('2027-01-01T00:00:00.000Z'),
  intent_id: '99999999-9999-4999-8999-999999999999',
  intent_digest: 'a'.repeat(64),
};

function untouchable() {
  return {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    createMany: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
    upsert: jest.fn(),
  };
}

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038 in-use change of an unlinked resource', () => {
  it('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038: an in-use change reads, rewrites or deletes no timetable or booking record and returns no fabricated revalidation list', async () => {
    const timetableEntries = untouchable();
    const timetables = untouchable();
    const rows: Array<Record<string, unknown>> = [published];
    const create = jest.fn(
      async ({ data }: { data: Record<string, unknown> }) => ({
        ...published,
        ...data,
        id: 'r2',
      }),
    );
    const prisma = prismaDouble({
      academic_resource_versions: {
        findFirst: jest.fn(
          async ({ where }: { where: Record<string, unknown> }) =>
            where.intent_id
              ? null
              : (rows.find((r) => r.status === where.status) ?? null),
        ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create,
      },
      timetable_entries: timetableEntries,
      timetables,
    } as never);

    const view = await new AcademicResourceVersionService(prisma).supersede(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      KEY,
      dto,
    );

    expect(view).toMatchObject({
      resource_key: KEY,
      version_no: 2,
      reserves_capacity: false,
    });
    for (const fn of [
      ...Object.values(timetableEntries),
      ...Object.values(timetables),
    ]) {
      expect(fn).not.toHaveBeenCalled();
    }
    // The response states no revalidation outcome it did not compute.
    expect(Object.keys(view).sort()).toEqual(
      [
        'accessibility',
        'availability',
        'capacity',
        'effective_from',
        'evidence_provenance',
        'facility_id',
        'id',
        'name',
        'published_at',
        'reserves_capacity',
        'resource_key',
        'resource_kind',
        'revalidation',
        'safety_assertions',
        'status',
        'version_no',
      ].sort(),
    );
    expect(view).toMatchObject({
      facility_id: null,
      revalidation: {
        state: 'NOT_DETERMINABLE',
        code: 'ACADEMIC_RESOURCE_FACILITY_NOT_LINKED',
      },
    });
    expect(view.revalidation).not.toHaveProperty('bookings');
    // The only write is the appended version, in this tenant and school leaf.
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      resource_key: KEY,
      version_no: 2,
    });
  });
});
