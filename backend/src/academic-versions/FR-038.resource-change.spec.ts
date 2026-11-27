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
 * FR-038 (BP-ACADEMIC-RESOURCE-VERSION-AC-001): stale edits and wrong-school
 * references refuse, a retry after response loss returns the same version, and an
 * in-use change appends a version so earlier references stay valid.
 */
describe('FR-038 resource change, staleness and retry', () => {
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
  const stored = (over: Record<string, unknown> = {}) => ({
    id: 'r2',
    resource_key: KEY,
    version_no: 2,
    name: 'Lab 2',
    resource_kind: 'laboratory',
    capacity: 30,
    effective_from: new Date('2027-03-01T00:00:00Z'),
    availability: [],
    accessibility: [],
    safety_assertions: [],
    evidence_provenance: 'Re-measured',
    status: 'published',
    published_at: new Date(),
    intent_id: INTENT,
    intent_digest: academicIntentDigest(dto),
    ...over,
  });

  it('a retry after response loss returns the same version with no second write', async () => {
    const create = jest.fn();
    const prisma = prismaDouble({
      academic_resource_versions: {
        findFirst: jest.fn().mockResolvedValue(stored()),
        create,
      },
    } as never);
    const view = await new AcademicResourceVersionService(prisma).supersede(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      KEY,
      dto,
    );
    expect(view.id).toBe('r2');
    expect(create).not.toHaveBeenCalled();
  });

  it('a stale edit refuses', async () => {
    const prisma = prismaDouble({
      academic_resource_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue({ id: 'r3', version_no: 3 }),
      },
    } as never);
    await expect(
      new AcademicResourceVersionService(prisma).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        dto,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_STALE' }),
    });
  });

  it('a resource of another school is not found through this school', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = prismaDouble({
      academic_resource_versions: { findFirst },
    } as never);
    await expect(
      new AcademicResourceVersionService(prisma).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        dto,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
    expect(findFirst.mock.calls[1][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      resource_key: KEY,
    });
  });

  it('an in-use change supersedes, never edits, the referenced version', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const create = jest.fn().mockResolvedValue(stored({ intent_digest: 'x' }));
    const prisma = prismaDouble({
      academic_resource_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue({ id: 'r1', version_no: 1 }),
        updateMany,
        create,
      },
    } as never);
    await new AcademicResourceVersionService(prisma).supersede(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      KEY,
      dto,
    );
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
    });
  });
});
