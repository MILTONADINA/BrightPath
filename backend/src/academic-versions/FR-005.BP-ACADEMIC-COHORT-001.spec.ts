import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AcademicCohortVersionService } from './academic-cohort-version.service';
import { academicIntentDigest } from './academic-version-common.helper';
import { RecordBoundaryCohortPublishDto } from './dto/record-boundary-cohort.dto';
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
const body = {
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
const validInputs = () => ({
  academic_calendar_versions: {
    findFirst: jest.fn().mockResolvedValue({ status: 'published' }),
  },
  grade_levels: { findFirst: jest.fn().mockResolvedValue({ id: 'g1' }) },
});

describe('BP-ACADEMIC-COHORT-001 FR-005 a cohort lives in exactly one period with a valid level and capacity', () => {
  it.each([0, -1, 5001, 1.5, '40'])(
    'BP-ACADEMIC-COHORT-001 FR-005: capacity %p is refused at the DTO boundary',
    async (capacity) => {
      const errors = await validate(
        plainToInstance(RecordBoundaryCohortPublishDto, { ...body, capacity }),
      );
      expect(errors.map((e) => e.property)).toEqual(['capacity']);
    },
  );

  it.each(['', 'F 1', 'F1/../x', 'x'.repeat(33)])(
    'BP-ACADEMIC-COHORT-001 FR-005: the level code %p is refused at the DTO boundary',
    async (level_code) => {
      const errors = await validate(
        plainToInstance(RecordBoundaryCohortPublishDto, {
          ...body,
          level_code,
        }),
      );
      expect(errors.map((e) => e.property)).toEqual(['level_code']);
    },
  );

  it('BP-ACADEMIC-COHORT-001 FR-005: a new cohort is created once, as version 1 of a fresh identity bound to the one period and its school', async () => {
    const create = jest.fn().mockResolvedValue(published());
    const prisma = prismaDouble({
      ...validInputs(),
      academic_cohort_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create,
      },
    });
    const view = await new AcademicCohortVersionService(prisma).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      body,
    );
    expect(create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      calendar_version_id: PERIOD,
      level_code: 'F1',
      capacity: 40,
      version_no: 1,
      status: 'published',
      published_by: ACTOR,
    });
    expect(create.mock.calls[0][0].data.cohort_key).toMatch(/^[0-9a-f-]{36}$/);
    expect(view).toMatchObject({ version_no: 1, calendar_version_id: PERIOD });
    expect(
      (prisma as any).grade_levels.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      code: 'F1',
      is_active: true,
    });
    expect((prisma as any).$transaction.mock.calls[0][1]).toEqual({
      isolationLevel: 'Serializable',
    });
  });

  it('BP-ACADEMIC-COHORT-001 FR-005: a concurrent publish of the same intent returns the one cohort, never a second', async () => {
    const winner = published({
      id: 'winner',
      intent_id: INTENT,
      intent_digest: academicIntentDigest(body),
    });
    const create = jest
      .fn()
      .mockRejectedValue(new Error('could not serialize access'));
    const prisma = prismaDouble({
      ...validInputs(),
      academic_cohort_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(winner),
        create,
      },
    });
    const view = await new AcademicCohortVersionService(prisma).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      body,
    );
    expect(view.id).toBe('winner');
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('BP-ACADEMIC-COHORT-001 FR-005: a database guard that finds the period unpublished surfaces as a typed refusal', async () => {
    const create = jest
      .fn()
      .mockRejectedValue(
        new Error('ERROR: academic.cohort_period_not_published'),
      );
    const prisma = prismaDouble({
      ...validInputs(),
      academic_cohort_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create,
      },
    });
    await expect(
      new AcademicCohortVersionService(prisma).publish(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        body,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_PERIOD_NOT_PUBLISHED',
      }),
    });
  });

  it('BP-ACADEMIC-COHORT-001 FR-005: capacity may equal the enrolled count, and the change takes the cohort lock before counting', async () => {
    const order: string[] = [];
    const create = jest.fn().mockImplementation(async () => {
      order.push('create');
      return published({ id: 'c2', version_no: 2, capacity: 41 });
    });
    const prisma = prismaDouble({
      ...validInputs(),
      academic_cohort_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(published()),
        findMany: jest.fn().mockImplementation(async () => {
          order.push('count-versions');
          return [{ id: 'c1' }];
        }),
        create,
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      enrolment_memberships: { count: jest.fn().mockResolvedValue(41) },
    });
    (prisma as any).$executeRaw = jest.fn().mockImplementation(async () => {
      order.push('lock');
      return 1;
    });
    const view = await new AcademicCohortVersionService(prisma).supersede(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      KEY,
      { ...body, capacity: 41, base_version_no: 1 },
    );
    expect(view.version_no).toBe(2);
    expect(order).toEqual(['lock', 'count-versions', 'create']);
    expect(
      (prisma as any).enrolment_memberships.count.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      status: 'active',
    });
  });

  it('BP-ACADEMIC-COHORT-001 FR-005: a capacity below the learners already enrolled is refused with the counts and appends nothing', async () => {
    const create = jest.fn();
    const prisma = prismaDouble({
      ...validInputs(),
      academic_cohort_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(published()),
        findMany: jest.fn().mockResolvedValue([{ id: 'c1' }]),
        create,
      },
      enrolment_memberships: { count: jest.fn().mockResolvedValue(41) },
    });
    await expect(
      new AcademicCohortVersionService(prisma).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        { ...body, capacity: 40, base_version_no: 1 },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_COHORT_CAPACITY_BELOW_MEMBERS',
        details: { capacity: 40, active_members: 41 },
      }),
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('BP-ACADEMIC-COHORT-001 FR-005: superseding a cohort identity of a sibling school is not found and appends nothing', async () => {
    const create = jest.fn();
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = prismaDouble({
      ...validInputs(),
      academic_cohort_versions: { findFirst, create },
    });
    await expect(
      new AcademicCohortVersionService(prisma).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        KEY,
        { ...body, base_version_no: 1 },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
    expect(findFirst.mock.calls.at(-1)?.[0].where).toEqual({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      cohort_key: KEY,
      status: 'published',
    });
    expect(create).not.toHaveBeenCalled();
  });
});
