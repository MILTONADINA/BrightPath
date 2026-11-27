import { Prisma } from '@prisma/client';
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

const KEY = '77777777-7777-4777-8777-777777777777';
const dto = {
  intent_id: INTENT,
  name: 'Lab 2',
  resource_kind: 'laboratory',
  capacity: 32,
  effective_from: '2027-01-06',
  availability: [{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }],
  accessibility: ['step_free_access'],
  safety_assertions: [
    {
      kind: 'fire_exit_inspection',
      evidence_ref: 'c-17',
      expires_on: '2027-01-31',
    },
  ],
  evidence_provenance: 'Site walk',
};
const row = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  resource_key: KEY,
  version_no: 1,
  name: 'Lab 2',
  resource_kind: 'laboratory',
  capacity: 32,
  effective_from: new Date('2027-01-06T00:00:00Z'),
  availability: dto.availability,
  accessibility: dto.accessibility,
  safety_assertions: dto.safety_assertions,
  evidence_provenance: 'Site walk',
  status: 'published',
  published_at: new Date('2027-01-06T00:00:00Z'),
  intent_id: INTENT,
  intent_digest: academicIntentDigest(dto),
  ...over,
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const m = (p: unknown, model: string): any => (p as any)[model];
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 't',
  });

describe('AcademicResourceVersionService.publish replay and races', () => {
  it('replays a stored intent without writing and flags an expired safety claim', async () => {
    const prisma = prismaDouble({
      academic_resource_versions: {
        findFirst: jest.fn().mockResolvedValue(row()),
      },
    });
    const view = await new AcademicResourceVersionService(prisma).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      dto,
    );
    expect(view.safety_assertions[0]).toMatchObject({ label: 'EXPIRED' });
    expect(m(prisma, '$transaction')).not.toHaveBeenCalled();
    expect(
      m(prisma, 'academic_resource_versions').findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          intent_id: INTENT,
        },
      }),
    );
  });

  it('refuses a reused intent key with a different effect', async () => {
    const prisma = prismaDouble({
      academic_resource_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue(row({ intent_digest: 'different' })),
      },
    });
    await expect(
      new AcademicResourceVersionService(prisma).publish(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        dto,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_VERSION_INTENT_REUSED',
      }),
    });
  });

  it('converges on the committed version after a lost response', async () => {
    const prisma = prismaDouble({
      academic_resource_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(row({ id: 'winner' })),
        create: jest.fn().mockRejectedValue(unique()),
      },
    });
    const view = await new AcademicResourceVersionService(prisma).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      dto,
    );
    expect(view.id).toBe('winner');
  });

  it('answers stale for an unexplained unique violation', async () => {
    const prisma = prismaDouble({
      academic_resource_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockRejectedValue(unique()),
      },
    });
    await expect(
      new AcademicResourceVersionService(prisma).publish(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        dto,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_STALE' }),
    });
  });
});

describe('AcademicResourceVersionService.supersede', () => {
  const sup = { ...dto, base_version_no: 1 };
  const build = (current: unknown) =>
    prismaDouble({
      academic_resource_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(current),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue(row({ id: 'r2', version_no: 2 })),
      },
    });

  it('appends version n+1 under the same key and marks the previous superseded', async () => {
    const prisma = build({ id: 'r1', version_no: 1 });
    const view = await new AcademicResourceVersionService(prisma).supersede(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      KEY,
      sup,
    );
    const v = m(prisma, 'academic_resource_versions');
    expect(v.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'r1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'published',
      },
      data: { status: 'superseded' },
    });
    expect(v.create.mock.calls[0][0].data).toMatchObject({
      resource_key: KEY,
      version_no: 2,
    });
    expect(view.version_no).toBe(2);
    expect(v.findFirst).toHaveBeenLastCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        resource_key: KEY,
        status: 'published',
      },
      select: { id: true, version_no: true },
    });
  });

  it('answers not found when no published version exists at this school', async () => {
    const prisma = build(null);
    await expect(
      new AcademicResourceVersionService(prisma).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        sup,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
  });

  it('is stale when the reviewed base version is no longer current', async () => {
    const prisma = build({ id: 'r1', version_no: 3 });
    await expect(
      new AcademicResourceVersionService(prisma).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        sup,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_STALE' }),
    });
    expect(
      m(prisma, 'academic_resource_versions').create,
    ).not.toHaveBeenCalled();
  });
});

describe('AcademicResourceVersionService reads', () => {
  it('lists published resources of the school with a next cursor', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([row({ id: 'r1' }), row({ id: 'r2' })]);
    const prisma = prismaDouble({ academic_resource_versions: { findMany } });
    const out = await new AcademicResourceVersionService(prisma).list(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      {
        limit: 1,
        cursor: 'r0',
      },
    );
    expect(out.meta).toEqual({ limit: 1, hasMore: true, nextCursor: 'r1' });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'published',
          id: { gt: 'r0' },
        },
        take: 2,
      }),
    );
  });

  it('lists the last page without a cursor', async () => {
    const prisma = prismaDouble({
      academic_resource_versions: {
        findMany: jest.fn().mockResolvedValue([row()]),
      },
    });
    const out = await new AcademicResourceVersionService(prisma).list(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      {},
    );
    expect(out.meta).toEqual({ limit: 50, hasMore: false, nextCursor: null });
  });

  it('returns the history newest first and not found for an unknown key', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([row({ version_no: 2 }), row()]);
    const prisma = prismaDouble({ academic_resource_versions: { findMany } });
    const svc = new AcademicResourceVersionService(prisma);
    expect(
      (await svc.history(ACTOR, TENANT, SCHOOL_SCOPE, KEY)).map(
        (v) => v.version_no,
      ),
    ).toEqual([2, 1]);
    findMany.mockResolvedValue([]);
    await expect(
      svc.history(ACTOR, TENANT, SCHOOL_SCOPE, KEY),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
  });
});
