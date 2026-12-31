import { Prisma } from '@prisma/client';
import { deriveCohortClass } from './academic-cohort-class-derive.helper';
import { AcademicCohortVersionService } from './academic-cohort-version.service';
import { academicIntentDigest } from './academic-version-common.helper';
import {
  ACTOR,
  INTENT,
  SCHOOL,
  SCHOOL_SCOPE,
  TENANT,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

// FR-005.b has its own real-database proof; here only the call is in scope.
jest.mock('./academic-cohort-class-derive.helper', () => ({
  deriveCohortClass: jest.fn(),
}));

const PERIOD = '99999999-9999-4999-8999-999999999999';
const KEY = '88888888-8888-4888-8888-888888888888';
const dto = {
  intent_id: INTENT,
  calendar_version_id: PERIOD,
  name: 'Form 1 East',
  level_code: 'F1',
  capacity: 40,
};
const row = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  cohort_key: KEY,
  version_no: 1,
  calendar_version_id: PERIOD,
  name: 'Form 1 East',
  level_code: 'F1',
  capacity: 40,
  status: 'published',
  published_at: new Date('2027-01-01T00:00:00Z'),
  intent_id: INTENT,
  intent_digest: academicIntentDigest(dto),
  ...over,
});
const valid = {
  academic_calendar_versions: {
    findFirst: jest.fn().mockResolvedValue({ status: 'published' }),
  },
  grade_levels: { findFirst: jest.fn().mockResolvedValue({ id: 'g1' }) },
};
const m = (p: unknown, model: string): any => (p as any)[model];
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 't',
  });

describe('AcademicCohortVersionService.publish', () => {
  it('creates version 1 under a fresh cohort key, scoped to tenant and school, hiding intent fields', async () => {
    const create = jest.fn().mockResolvedValue(row());
    const prisma = prismaDouble({
      ...valid,
      academic_cohort_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create,
      },
    });
    const out = await new AcademicCohortVersionService(prisma).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      dto,
    );
    const data = create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version_no: 1,
      status: 'published',
      published_by: ACTOR,
      capacity: 40,
      intent_digest: academicIntentDigest(dto),
    });
    expect(data.cohort_key).toMatch(/^[0-9a-f-]{36}$/);
    // FR-005.b: the class is derived in the publishing transaction.
    expect(deriveCohortClass).toHaveBeenLastCalledWith(
      expect.anything(),
      TENANT,
      SCHOOL,
      expect.objectContaining({ cohort_key: KEY, name: 'Form 1 East' }),
    );
    expect(out).not.toHaveProperty('intent_digest');
    expect(out.published_at).toBe('2027-01-01T00:00:00.000Z');
  });

  it('refuses a level that is not an active grade level of the school', async () => {
    const prisma = prismaDouble({
      ...valid,
      grade_levels: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      new AcademicCohortVersionService(prisma).publish(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        dto,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_COHORT_LEVEL_INVALID',
      }),
    });
    expect(m(prisma, 'grade_levels').findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          code: 'F1',
          is_active: true,
        },
      }),
    );
  });

  it('replays a stored intent and refuses a reused key with a different effect', async () => {
    const same = prismaDouble({
      academic_cohort_versions: {
        findFirst: jest.fn().mockResolvedValue(row()),
      },
    });
    const out = await new AcademicCohortVersionService(same).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      dto,
    );
    expect(out.id).toBe('c1');
    expect(m(same, '$transaction')).not.toHaveBeenCalled();
    const other = prismaDouble({
      academic_cohort_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue(row({ intent_digest: 'different' })),
      },
    });
    await expect(
      new AcademicCohortVersionService(other).publish(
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

  it('converges on the winner of a lost race', async () => {
    const prisma = prismaDouble({
      ...valid,
      academic_cohort_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(row({ id: 'winner' })),
        create: jest.fn().mockRejectedValue(unique()),
      },
    });
    const out = await new AcademicCohortVersionService(prisma).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      dto,
    );
    expect(out.id).toBe('winner');
  });

  it('answers stale for an unexplained unique violation', async () => {
    const prisma = prismaDouble({
      ...valid,
      academic_cohort_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockRejectedValue(unique()),
      },
    });
    await expect(
      new AcademicCohortVersionService(prisma).publish(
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

describe('AcademicCohortVersionService.supersede', () => {
  const sup = { ...dto, base_version_no: 1, capacity: 45 };
  const build = (over: Record<string, Record<string, jest.Mock>> = {}) => {
    const versions = {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(null) // byIntent
        .mockResolvedValueOnce({ id: 'c1', version_no: 1 }), // current published
      findMany: jest.fn().mockResolvedValue([{ id: 'c1' }]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest
        .fn()
        .mockResolvedValue(row({ id: 'c2', version_no: 2, capacity: 45 })),
    };
    return prismaDouble({
      ...valid,
      academic_cohort_versions: versions,
      enrolment_memberships: { count: jest.fn().mockResolvedValue(30) },
      ...over,
    });
  };

  it('appends the next version, marks the previous superseded and keeps the cohort key', async () => {
    const prisma = build();
    const out = await new AcademicCohortVersionService(prisma).supersede(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      KEY,
      sup,
    );
    const versions = m(prisma, 'academic_cohort_versions');
    expect(versions.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'c1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'published',
      },
      data: { status: 'superseded' },
    });
    const data = versions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      cohort_key: KEY,
      version_no: 2,
      capacity: 45,
    });
    expect(data).not.toHaveProperty('base_version_no');
    expect(out.version_no).toBe(2);
    expect(m(prisma, 'enrolment_memberships').count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        cohort_version_id: { in: ['c1'] },
        status: 'active',
      }),
    });
  });

  it('answers not found when the cohort has no published version at this school', async () => {
    const prisma = build({
      academic_cohort_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    });
    await expect(
      new AcademicCohortVersionService(prisma).supersede(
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
    const prisma = build();
    await expect(
      new AcademicCohortVersionService(prisma).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        {
          ...sup,
          base_version_no: 0,
        },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_STALE' }),
    });
    expect(m(prisma, 'academic_cohort_versions').create).not.toHaveBeenCalled();
  });

  it('refuses a capacity below the learners already enrolled', async () => {
    const prisma = build({
      enrolment_memberships: { count: jest.fn().mockResolvedValue(50) },
    });
    await expect(
      new AcademicCohortVersionService(prisma).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        sup,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_COHORT_CAPACITY_BELOW_MEMBERS',
        details: { capacity: 45, active_members: 50 },
      }),
    });
    expect(
      m(prisma, 'academic_cohort_versions').updateMany,
    ).not.toHaveBeenCalled();
  });
});

describe('AcademicCohortVersionService reads', () => {
  it('lists published cohorts of the school with a cursor and next cursor', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([row({ id: 'c1' }), row({ id: 'c2' })]);
    const prisma = prismaDouble({ academic_cohort_versions: { findMany } });
    const out = await new AcademicCohortVersionService(prisma).list(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      {
        limit: 1,
        cursor: 'c0',
        calendar_version_id: PERIOD,
      },
    );
    expect(out.meta).toEqual({ limit: 1, hasMore: true, nextCursor: 'c1' });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'published',
          calendar_version_id: PERIOD,
          id: { gt: 'c0' },
        },
        take: 2,
      }),
    );
  });

  it('lists the last page without a next cursor', async () => {
    const prisma = prismaDouble({
      academic_cohort_versions: {
        findMany: jest.fn().mockResolvedValue([row()]),
      },
    });
    const out = await new AcademicCohortVersionService(prisma).list(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      {},
    );
    expect(out.meta).toEqual({ limit: 50, hasMore: false, nextCursor: null });
  });

  it('returns the full history newest first, and not found for an unknown key', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([row({ version_no: 2 }), row()]);
    const prisma = prismaDouble({ academic_cohort_versions: { findMany } });
    const svc = new AcademicCohortVersionService(prisma);
    expect(
      (await svc.history(ACTOR, TENANT, SCHOOL_SCOPE, KEY)).map(
        (v) => v.version_no,
      ),
    ).toEqual([2, 1]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: SCHOOL, cohort_key: KEY },
      }),
    );
    findMany.mockResolvedValue([]);
    await expect(
      svc.history(ACTOR, TENANT, SCHOOL_SCOPE, KEY),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
  });
});
