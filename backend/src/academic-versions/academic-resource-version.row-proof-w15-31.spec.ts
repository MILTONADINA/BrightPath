import { AcademicResourceVersionService } from './academic-resource-version.service';
import { academicIntentDigest } from './academic-version-common.helper';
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

const KEY = '44444444-4444-4444-8444-444444444444';
const dto = {
  intent_id: INTENT,
  name: 'Lab 2',
  resource_kind: 'laboratory',
  capacity: 30,
  effective_from: '2027-03-01',
  availability: [],
  accessibility: [],
  safety_assertions: [
    { kind: 'gas', evidence_ref: 'ref-1', expires_on: '2027-01-31' },
  ],
  evidence_provenance: 'Re-measured',
  base_version_no: 1,
};

const publishedRow = {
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

const newRow = (digest: string) => ({
  ...publishedRow,
  id: 'r2',
  version_no: 2,
  name: dto.name,
  capacity: dto.capacity,
  safety_assertions: [
    { kind: 'gas', evidence_ref: 'ref-1', expires_on: '2027-01-31' },
  ],
  intent_id: dto.intent_id,
  intent_digest: digest,
});

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038 NOT_PROVEN (no booking or timetable-reference consumer exists to report invalidated future bookings; feature 31 defers room booking to feature 89) in-use resource change', () => {
  it('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038 NOT_PROVEN (no booking or timetable-reference consumer exists to report invalidated future bookings; feature 31 defers room booking to feature 89)', async () => {
    const digest = academicIntentDigest(dto);
    const create = jest.fn();
    let rows = [publishedRow];
    const findFirst = jest.fn(
      async ({ where }: { where: Record<string, unknown> }) => {
        if (where.intent_id)
          return rows.find((r) => r.intent_id === where.intent_id) ?? null;
        return (
          rows.find(
            (r) =>
              r.resource_key === where.resource_key &&
              r.status === where.status,
          ) ?? null
        );
      },
    );
    const updateMany = jest.fn(async ({ where }: { where: { id: string } }) => {
      rows = rows.map((r) =>
        r.id === where.id ? { ...r, status: 'superseded' } : r,
      );
      return { count: 1 };
    });
    create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => {
        const row = { ...publishedRow, ...data, id: 'r2' };
        rows = [...rows, row];
        return row;
      },
    );
    const prisma = prismaDouble({
      academic_resource_versions: { findFirst, updateMany, create },
    } as never);

    const view = await new AcademicResourceVersionService(prisma).supersede(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      KEY,
      dto,
    );

    // The published version is looked up inside the same tenant AND school leaf.
    expect(findFirst.mock.calls[1][0].where).toEqual({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      resource_key: KEY,
      status: 'published',
    });
    // The in-use row is superseded, never deleted or rewritten: history keeps
    // the v1 reference it held.
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'r1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'published',
      },
      data: { status: 'superseded' },
    });
    expect(rows.find((r) => r.id === 'r1')).toMatchObject({
      version_no: 1,
      status: 'superseded',
    });
    expect(create.mock.calls[0][0].data).toMatchObject({
      resource_key: KEY,
      version_no: 2,
      organization_id: SCHOOL,
      tenant_id: TENANT,
    });
    // An expired safety assertion stays labelled and never satisfies the
    // separate booking/publication safety gate; defining never reserves.
    expect(view.version_no).toBe(2);
    expect(view.safety_assertions[0]).toMatchObject({
      label: 'EXPIRED',
      satisfies_safety_gate: false,
    });
    expect(view.reserves_capacity).toBe(false);

    // A wrong-school or never-published reference refuses with no write.
    const absent = prismaDouble({
      academic_resource_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create,
        updateMany,
      },
    } as never);
    create.mockClear();
    updateMany.mockClear();
    await expect(
      new AcademicResourceVersionService(absent).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        dto,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });

    // A stale edit refuses; an impossible declared value refuses.
    const stale = prismaDouble({
      academic_resource_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue({ ...publishedRow, version_no: 3 }),
        create,
        updateMany,
      },
    } as never);
    await expect(
      new AcademicResourceVersionService(stale).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        dto,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_STALE' }),
    });
    const invalid = prismaDouble({
      academic_resource_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create,
        updateMany,
      },
    } as never);
    await expect(
      new AcademicResourceVersionService(invalid).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        {
          ...dto,
          safety_assertions: [{ kind: 'gas' }, { kind: 'gas' }],
        } as never,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_RESOURCE_VALUE_INVALID',
      }),
    });
    expect(create).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();

    // A retry after response loss returns the same committed version instead of
    // appending a second one.
    const committed = newRow(digest);
    const lost = prismaDouble({
      academic_resource_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(publishedRow)
          .mockResolvedValue(committed),
        create: jest.fn().mockRejectedValue(new Error('response lost')),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    } as never);
    const retried = await new AcademicResourceVersionService(lost).supersede(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      KEY,
      dto,
    );
    expect(retried.id).toBe('r2');
    expect(retried.version_no).toBe(2);
  });
});
