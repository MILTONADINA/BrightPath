import { AcademicCohortVersionService } from './academic-cohort-version.service';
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

/**
 * FR-005 (BP-ACADEMIC-COHORT-001, BP-ACADEMIC-COHORT-AC-001, BP-BLUEPRINT-0050-R02):
 * a cohort lives in exactly one published period with a valid level and capacity;
 * period, level, capacity, sibling-school and concurrent cases create nothing invalid.
 */
describe('FR-005 cohort versions', () => {
  const PERIOD = '99999999-9999-4999-8999-999999999999';
  const KEY = '88888888-8888-4888-8888-888888888888';
  const dto = {
    intent_id: INTENT,
    calendar_version_id: PERIOD,
    name: 'Form 1 East',
    level_code: 'F1',
    capacity: 40,
  };
  const published = (over: Record<string, unknown> = {}) => ({
    id: 'c1',
    cohort_key: KEY,
    version_no: 1,
    calendar_version_id: PERIOD,
    name: 'Form 1 East',
    level_code: 'F1',
    capacity: 40,
    status: 'published',
    published_at: new Date(),
    intent_id: null,
    intent_digest: null,
    ...over,
  });

  it('a period of a sibling school is not found here', async () => {
    const prisma = prismaDouble();
    await expect(
      new AcademicCohortVersionService(prisma).publish(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        dto,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
    expect(
      (prisma as any).academic_calendar_versions.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      }),
    );
  });

  it('a draft (unpublished) period is refused', async () => {
    const prisma = prismaDouble({
      academic_calendar_versions: {
        findFirst: jest.fn().mockResolvedValue({ status: 'draft' }),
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
      response: expect.objectContaining({
        code: 'ACADEMIC_PERIOD_NOT_PUBLISHED',
      }),
    });
  });

  it('a level that is not an active grade level of this school is refused', async () => {
    const prisma = prismaDouble({
      academic_calendar_versions: {
        findFirst: jest.fn().mockResolvedValue({ status: 'published' }),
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
      response: expect.objectContaining({
        code: 'ACADEMIC_COHORT_LEVEL_INVALID',
      }),
    });
  });

  it('a stale base version resolves to one versioned outcome: refusal, no write', async () => {
    const prisma = prismaDouble({
      academic_calendar_versions: {
        findFirst: jest.fn().mockResolvedValue({ status: 'published' }),
      },
      grade_levels: { findFirst: jest.fn().mockResolvedValue({ id: 'g1' }) },
      academic_cohort_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(published({ version_no: 3 })),
      },
    });
    await expect(
      new AcademicCohortVersionService(prisma).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        { ...dto, base_version_no: 2 },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_STALE' }),
    });
    expect(
      (prisma as any).academic_cohort_versions.create,
    ).not.toHaveBeenCalled();
  });

  it('capacity cannot drop below the learners already enrolled across versions', async () => {
    const prisma = prismaDouble({
      academic_calendar_versions: {
        findFirst: jest.fn().mockResolvedValue({ status: 'published' }),
      },
      grade_levels: { findFirst: jest.fn().mockResolvedValue({ id: 'g1' }) },
      academic_cohort_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(published()),
        findMany: jest.fn().mockResolvedValue([{ id: 'c0' }, { id: 'c1' }]),
      },
      enrolment_memberships: { count: jest.fn().mockResolvedValue(41) },
    });
    await expect(
      new AcademicCohortVersionService(prisma).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        { ...dto, capacity: 40, base_version_no: 1 },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_COHORT_CAPACITY_BELOW_MEMBERS',
      }),
    });
  });

  it('superseding marks the old version superseded and appends the next version', async () => {
    const create = jest
      .fn()
      .mockResolvedValue(published({ id: 'c2', version_no: 2, capacity: 45 }));
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = prismaDouble({
      academic_calendar_versions: {
        findFirst: jest.fn().mockResolvedValue({ status: 'published' }),
      },
      grade_levels: { findFirst: jest.fn().mockResolvedValue({ id: 'g1' }) },
      academic_cohort_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(published()),
        findMany: jest.fn().mockResolvedValue([{ id: 'c1' }]),
        create,
        updateMany,
      },
    });
    const view = await new AcademicCohortVersionService(prisma).supersede(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      KEY,
      {
        ...dto,
        capacity: 45,
        base_version_no: 1,
      },
    );
    expect(view.version_no).toBe(2);
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'c1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'published',
      },
      data: { status: 'superseded' },
    });
    expect(create.mock.calls[0][0].data).toMatchObject({
      cohort_key: KEY,
      version_no: 2,
      status: 'published',
    });
  });
});
