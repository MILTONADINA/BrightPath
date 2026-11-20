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

/**
 * Titles carry NOT_PROVEN: FR-038 also requires reporting invalidated FUTURE
 * BOOKINGS for explicit revalidation, but no booking or timetable-reference store
 * exists (timetable_entries.room is free text, room booking is deferred to
 * feature 89), so that clause cannot be asserted. The decided clauses below are
 * regression coverage only and earn no row credit.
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
  safety_assertions: [
    { kind: 'gas', evidence_ref: 'ref-1', expires_on: '2027-01-31' },
  ],
  evidence_provenance: 'Re-measured',
  base_version_no: 1,
};

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038 NOT_PROVEN in-use change keeps history, labels safety and refuses wrong-school, invalid and stale edits', () => {
  it('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038 NOT_PROVEN: an in-use change appends a version, supersedes only the school-scoped published row and labels an expired assertion', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const create = jest.fn(({ data }) =>
      Promise.resolve({ ...data, id: 'r2', published_at: new Date() }),
    );
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ id: 'r1', version_no: 1 });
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
    expect(findFirst.mock.calls[1][0].where).toEqual({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      resource_key: KEY,
      status: 'published',
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'r1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'published',
      },
      data: { status: 'superseded' },
    });
    expect(create.mock.calls[0][0].data).toMatchObject({
      resource_key: KEY,
      version_no: 2,
      organization_id: SCHOOL,
    });
    expect(view.safety_assertions[0]).toMatchObject({
      label: 'EXPIRED',
      satisfies_safety_gate: false,
    });
  });

  it('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038 NOT_PROVEN: an invalid value or a stale edit refuses with no write and a reused intent with another payload is refused', async () => {
    const create = jest.fn();
    const updateMany = jest.fn();
    const stale = prismaDouble({
      academic_resource_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue({ id: 'r3', version_no: 3 }),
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
    const reused = prismaDouble({
      academic_resource_versions: {
        findFirst: jest.fn().mockResolvedValue({
          intent_digest: academicIntentDigest({ ...dto, name: 'Other' }),
        }),
        create,
      },
    } as never);
    await expect(
      new AcademicResourceVersionService(reused).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        dto,
      ),
    ).rejects.toBeDefined();
    expect(create).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });
});
