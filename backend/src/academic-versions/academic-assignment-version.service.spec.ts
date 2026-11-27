import { AcademicAssignmentVersionService } from './academic-assignment-version.service';
import { academicIntentDigest } from './academic-version-common.helper';
import {
  ACTOR,
  INTENT,
  SCHOOL,
  SCHOOL_SCOPE,
  TENANT,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

const KEY = '66666666-6666-4666-8666-666666666666';
const STAFF = 'staff-1';
const COHORT = 'cohort-v1';
const day = (s: string) => new Date(`${s}T00:00:00Z`);
const base = {
  intent_id: INTENT,
  staff_id: STAFF,
  cohort_version_id: COHORT,
  subject_code: 'MATH',
  effective_from: '2027-01-06',
};
const row = (over: Record<string, unknown> = {}) => ({
  id: 'a1',
  assignment_key: KEY,
  version_no: 1,
  staff_id: STAFF,
  cohort_version_id: COHORT,
  subject_code: 'MATH',
  effective_from: day('2027-01-06'),
  effective_to: null,
  status: 'published',
  published_at: day('2027-01-06'),
  intent_id: INTENT,
  intent_digest: academicIntentDigest(base),
  ...over,
});
const staffRow = (over: Record<string, unknown> = {}) => ({
  hire_date: day('2020-01-01'),
  termination_date: null,
  resignation_date: null,
  contract_end_date: null,
  ...over,
});
const valid = (over: Record<string, Record<string, jest.Mock>> = {}) =>
  prismaDouble({
    academic_cohort_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ status: 'published', cohort_key: 'ck' }),
    },
    staff: { findFirst: jest.fn().mockResolvedValue(staffRow()) },
    ...over,
  });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const m = (p: unknown, model: string): any => (p as any)[model];
const svc = (p: unknown) => new AcademicAssignmentVersionService(p as never);

describe('AcademicAssignmentVersionService.publish', () => {
  const assignments = (create = jest.fn().mockResolvedValue(row())) => ({
    academic_assignment_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create,
    },
  });

  it('writes version 1 for a staff member employed in this school, scoped by tenant and school', async () => {
    const prisma = valid(assignments());
    const out = await svc(prisma).publish(ACTOR, TENANT, SCHOOL_SCOPE, base);
    const data = m(prisma, 'academic_assignment_versions').create.mock
      .calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version_no: 1,
      effective_to: null,
      status: 'published',
      published_by: ACTOR,
    });
    expect(m(prisma, 'staff').findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: STAFF, tenant_id: TENANT, organization_id: SCHOOL },
      }),
    );
    expect(out).not.toHaveProperty('intent_digest');
    expect(out.effective_to).toBeNull();
  });

  it('refuses an assignment that ends before it starts', async () => {
    const prisma = valid(assignments());
    await expect(
      svc(prisma).publish(ACTOR, TENANT, SCHOOL_SCOPE, {
        ...base,
        effective_to: '2027-01-01',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_ASSIGNMENT_RANGE_INVALID',
      }),
    });
    expect(
      m(prisma, 'academic_assignment_versions').create,
    ).not.toHaveBeenCalled();
  });

  it('answers not found for a cohort version of another school', async () => {
    const prisma = valid({
      ...assignments(),
      academic_cohort_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    });
    await expect(
      svc(prisma).publish(ACTOR, TENANT, SCHOOL_SCOPE, base),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
    expect(
      m(prisma, 'academic_cohort_versions').findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: COHORT, tenant_id: TENANT, organization_id: SCHOOL },
      }),
    );
  });

  it('is stale when the cohort version is no longer published', async () => {
    const prisma = valid({
      ...assignments(),
      academic_cohort_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ status: 'superseded', cohort_key: 'ck' }),
      },
    });
    await expect(
      svc(prisma).publish(ACTOR, TENANT, SCHOOL_SCOPE, base),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_STALE' }),
    });
  });

  it('answers not found for a staff member of another school', async () => {
    const prisma = valid({
      ...assignments(),
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      svc(prisma).publish(ACTOR, TENANT, SCHOOL_SCOPE, base),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
  });

  it('refuses a start before the hire date', async () => {
    const prisma = valid({
      ...assignments(),
      staff: {
        findFirst: jest
          .fn()
          .mockResolvedValue(staffRow({ hire_date: day('2027-03-01') })),
      },
    });
    await expect(
      svc(prisma).publish(ACTOR, TENANT, SCHOOL_SCOPE, base),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_ASSIGNMENT_EMPLOYMENT_STALE',
      }),
    });
  });

  it('refuses an open-ended assignment past the earliest recorded employment end', async () => {
    const prisma = valid({
      ...assignments(),
      staff: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            staffRow({
              resignation_date: day('2027-06-30'),
              contract_end_date: day('2027-12-31'),
            }),
          ),
      },
    });
    await expect(
      svc(prisma).publish(ACTOR, TENANT, SCHOOL_SCOPE, base),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_ASSIGNMENT_EMPLOYMENT_STALE',
      }),
    });
    const bounded = valid({
      ...assignments(),
      staff: {
        findFirst: jest
          .fn()
          .mockResolvedValue(staffRow({ resignation_date: day('2027-06-30') })),
      },
    });
    await expect(
      svc(bounded).publish(ACTOR, TENANT, SCHOOL_SCOPE, {
        ...base,
        effective_to: '2027-06-30',
      }),
    ).resolves.toBeDefined();
  });

  it('replays a stored intent and refuses a reused key', async () => {
    const same = prismaDouble({
      academic_assignment_versions: {
        findFirst: jest.fn().mockResolvedValue(row()),
      },
    });
    expect(
      (await svc(same).publish(ACTOR, TENANT, SCHOOL_SCOPE, base)).id,
    ).toBe('a1');
    expect(m(same, '$transaction')).not.toHaveBeenCalled();
    const other = prismaDouble({
      academic_assignment_versions: {
        findFirst: jest.fn().mockResolvedValue(row({ intent_digest: 'x' })),
      },
    });
    await expect(
      svc(other).publish(ACTOR, TENANT, SCHOOL_SCOPE, base),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_VERSION_INTENT_REUSED',
      }),
    });
  });

  it('converges on the winner after a database failure and rethrows when none exists', async () => {
    const boom = new Error('connection lost');
    const winnerDb = valid({
      academic_assignment_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(row({ id: 'winner' })),
        create: jest.fn().mockRejectedValue(boom),
      },
    });
    expect(
      (await svc(winnerDb).publish(ACTOR, TENANT, SCHOOL_SCOPE, base)).id,
    ).toBe('winner');
    const none = valid({
      academic_assignment_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockRejectedValue(boom),
      },
    });
    await expect(
      svc(none).publish(ACTOR, TENANT, SCHOOL_SCOPE, base),
    ).rejects.toBe(boom);
  });
});

describe('AcademicAssignmentVersionService.supersede and end', () => {
  const build = (current: unknown) =>
    valid({
      academic_assignment_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(current),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue(row({ id: 'a2', version_no: 2 })),
      },
    });
  const sup = {
    intent_id: INTENT,
    cohort_version_id: 'cohort-v2',
    subject_code: 'PHYS',
    effective_from: '2027-02-01',
    base_version_no: 1,
  };

  it('keeps the staff member of the current version and supersedes it', async () => {
    const prisma = build(row());
    const out = await svc(prisma).supersede(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      KEY,
      sup,
    );
    const v = m(prisma, 'academic_assignment_versions');
    expect(v.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'a1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'published',
      },
      data: { status: 'superseded' },
    });
    expect(v.create.mock.calls[0][0].data).toMatchObject({
      assignment_key: KEY,
      version_no: 2,
      staff_id: STAFF,
      cohort_version_id: 'cohort-v2',
      subject_code: 'PHYS',
    });
    expect(out.version_no).toBe(2);
  });

  it('refuses supersede for an unknown or stale base version', async () => {
    await expect(
      svc(build(null)).supersede(ACTOR, TENANT, SCHOOL_SCOPE, KEY, sup),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
    const stale = build(row({ version_no: 4 }));
    await expect(
      svc(stale).supersede(ACTOR, TENANT, SCHOOL_SCOPE, KEY, sup),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_STALE' }),
    });
    expect(
      m(stale, 'academic_assignment_versions').create,
    ).not.toHaveBeenCalled();
  });

  it('ends an assignment by appending a version with an end day and the same fields', async () => {
    const prisma = build(row());
    await svc(prisma).end(ACTOR, TENANT, SCHOOL_SCOPE, KEY, {
      intent_id: INTENT,
      base_version_no: 1,
      effective_to: '2027-05-01',
    });
    expect(
      m(prisma, 'academic_assignment_versions').create.mock.calls[0][0].data,
    ).toMatchObject({
      staff_id: STAFF,
      cohort_version_id: COHORT,
      subject_code: 'MATH',
      version_no: 2,
    });
    expect(
      m(prisma, 'academic_assignment_versions').create.mock.calls[0][0].data
        .effective_to,
    ).toEqual(day('2027-05-01'));
  });

  it('refuses an end day before the assignment began', async () => {
    const prisma = build(row());
    await expect(
      svc(prisma).end(ACTOR, TENANT, SCHOOL_SCOPE, KEY, {
        intent_id: INTENT,
        base_version_no: 1,
        effective_to: '2026-12-31',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_ASSIGNMENT_RANGE_INVALID',
      }),
    });
  });
});

describe('AcademicAssignmentVersionService reads', () => {
  it('lists published assignments of the school filtered by staff with a next cursor', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([row({ id: 'a1' }), row({ id: 'a2' })]);
    const prisma = prismaDouble({ academic_assignment_versions: { findMany } });
    const out = await svc(prisma).list(ACTOR, TENANT, SCHOOL_SCOPE, {
      limit: 1,
      staff_id: STAFF,
      cursor: 'a0',
    });
    expect(out.meta).toEqual({ limit: 1, hasMore: true, nextCursor: 'a1' });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'published',
          staff_id: STAFF,
          id: { gt: 'a0' },
        },
      }),
    );
  });

  it('returns the history newest first and not found for an unknown key', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([row({ version_no: 2 }), row()]);
    const prisma = prismaDouble({ academic_assignment_versions: { findMany } });
    expect(
      (await svc(prisma).history(ACTOR, TENANT, SCHOOL_SCOPE, KEY)).map(
        (v) => v.version_no,
      ),
    ).toEqual([2, 1]);
    findMany.mockResolvedValue([]);
    await expect(
      svc(prisma).history(ACTOR, TENANT, SCHOOL_SCOPE, KEY),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
  });
});
