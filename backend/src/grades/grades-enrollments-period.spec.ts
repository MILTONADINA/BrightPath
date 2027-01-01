import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { GradesEnrollmentsService } from './grades-enrollments.service';

const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OLD = '33333333-3333-4333-8333-333333333331';
const CURRENT = '33333333-3333-4333-8333-333333333332';
const FUTURE = '33333333-3333-4333-8333-333333333333';
const LEGACY = '44444444-4444-4444-8444-444444444444';

type Row = Record<string, unknown>;

const matches = (row: Row, where: Row) =>
  Object.entries(where).every(([key, want]) => {
    if (want && typeof want === 'object' && 'lte' in want) {
      return (row[key] as Date) <= (want.lte as Date);
    }
    if (want && typeof want === 'object' && 'in' in want) {
      return (want.in as unknown[]).includes(row[key]);
    }
    return row[key] === want;
  });

const period = (id: string, from: string, over: Row = {}): Row => ({
  id,
  tenant_id: T1,
  organization_id: SCHOOL_A,
  period_key: '2026-S1',
  timezone: 'Africa/Nairobi',
  effective_from: new Date(`${from}T00:00:00.000Z`),
  ...over,
});

function setup(
  seed: { periods?: Row[]; enrolments?: Row[]; school?: string } = {},
) {
  const periods = seed.periods ?? [
    period(OLD, '2020-01-01'),
    period(CURRENT, '2021-01-01'),
    period(FUTURE, '2999-01-01'),
  ];
  const enrolments = seed.enrolments ?? [];
  const course = { course_code: 'C1', course_name: 'C', credit_hours: 3 };
  const find = (rows: Row[], where: Row) =>
    rows.filter((row) => matches(row, where));
  const prisma = {
    profiles: { findUnique: async () => ({ tenant_id: T1 }) },
    students: {
      // A same-id learner row of another tenant sits first, in another school.
      findFirst: async ({ where }: { where: Row }) =>
        find(
          [
            {
              id: 's1',
              tenant_id: T2,
              deleted_at: null,
              organization_id: SCHOOL_B,
            },
            {
              id: 's1',
              tenant_id: T1,
              deleted_at: null,
              organization_id: SCHOOL_A,
            },
          ],
          where,
        )[0] ?? null,
      findMany: async () => [{ id: 's1', organization_id: SCHOOL_A }],
    },
    courses: { findFirst: async () => ({ id: 'c1' }) },
    tertiary_semester_links: {
      findFirst: async ({ where }: { where: Row }) =>
        find(
          [
            {
              semester_id: LEGACY,
              tenant_id: T1,
              organization_id: seed.school ?? SCHOOL_A,
            },
          ],
          where,
        )[0] ?? null,
    },
    semesters: {
      findFirst: async ({ where }: { where: Row }) =>
        where.id === LEGACY && where.tenant_id === T1 ? { id: LEGACY } : null,
    },
    grading_systems: { findFirst: async () => null, findMany: async () => [] },
    tertiary_academic_period_versions: {
      findFirst: async ({
        where,
        orderBy,
      }: {
        where: Row;
        orderBy?: { effective_from: 'desc' };
      }) => {
        const found = find(periods, where);
        if (orderBy) {
          found.sort(
            (a, b) =>
              (b.effective_from as Date).getTime() -
              (a.effective_from as Date).getTime(),
          );
        }
        return found[0] ?? null;
      },
    },
    student_course_enrollments: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) => find(enrolments, where)[0] ?? null,
      ),
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        find(enrolments, where),
      ),
      count: jest.fn(
        async ({ where }: { where: Row }) => find(enrolments, where).length,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = {
          id: `e${enrolments.length + 1}`,
          courses: course,
          enrollment_date: new Date(0),
          grade: null,
          academic_period_version_id: null,
          ...data,
        };
        enrolments.push(row);
        return row;
      }),
      update: jest.fn(),
    },
  };
  return {
    prisma,
    enrolments,
    service: new GradesEnrollmentsService(asPrisma(prisma)),
  };
}

const enrol = (service: GradesEnrollmentsService, termId: string) =>
  service.createEnrollment('u1', 's1', { courseId: 'c1', termId });

const row = (over: Row): Row => ({
  id: 'e-old',
  tenant_id: T1,
  student_id: 's1',
  course_id: 'c1',
  semester_id: null,
  academic_period_version_id: null,
  status: 'enrolled',
  grade: null,
  enrollment_date: new Date(0),
  courses: { course_code: 'C1', course_name: 'C', credit_hours: 3 },
  ...over,
});

describe('STRUCT-TERM-001 the period version in force', () => {
  it('binds the version in force to the enrolment', async () => {
    const { service, enrolments } = setup();
    await enrol(service, CURRENT);
    expect(enrolments[0]).toMatchObject({
      semester_id: null,
      academic_period_version_id: CURRENT,
    });
  });

  it.each([
    ['superseded', OLD],
    ['future', FUTURE],
  ])('binds nothing for a %s version', async (_label, termId) => {
    const { service, enrolments } = setup();
    await enrol(service, termId);
    expect(enrolments[0].academic_period_version_id).toBeNull();
  });

  it.each([
    ['another school', { organization_id: SCHOOL_B }],
    ['another tenant', { tenant_id: T2 }],
  ])('binds nothing for a version of %s', async (_label, over) => {
    const { service, enrolments } = setup({
      periods: [period(CURRENT, '2021-01-01', over)],
    });
    await enrol(service, CURRENT);
    expect(enrolments[0].academic_period_version_id).toBeNull();
  });

  it.each([
    ['another school', { organization_id: SCHOOL_B }],
    ['another tenant', { tenant_id: T2 }],
  ])('is not superseded by a newer version of %s', async (_label, over) => {
    const { service, enrolments } = setup({
      periods: [period(CURRENT, '2021-01-01'), period(OLD, '2022-01-01', over)],
    });
    await enrol(service, CURRENT);
    expect(enrolments[0].academic_period_version_id).toBe(CURRENT);
  });

  it.each([
    ['tenant', { tenant_id: T2 }],
    ['learner', { student_id: 's2' }],
    ['course', { course_id: 'c2' }],
  ])(
    'is not blocked by an active enrolment of another %s',
    async (_label, over) => {
      const { service, enrolments } = setup({ enrolments: [row(over)] });
      await enrol(service, CURRENT);
      expect(enrolments).toHaveLength(2);
      expect(enrolments[1].academic_period_version_id).toBe(CURRENT);
    },
  );

  it('J094-AC2 treats another school semester as absent', async () => {
    const { service, enrolments } = setup({ school: SCHOOL_B });
    await enrol(service, LEGACY);
    expect(enrolments[0].semester_id).toBeNull();
    const other = setup({
      school: SCHOOL_B,
      enrolments: [row({ semester_id: LEGACY })],
    });
    expect(
      (await other.service.listEnrollments('u1', 's1', LEGACY)).data,
    ).toEqual([]);
  });

  it('keeps binding a legacy semester exactly as before', async () => {
    const { service, enrolments } = setup();
    await enrol(service, LEGACY);
    expect(enrolments[0]).toMatchObject({ semester_id: LEGACY });
    expect(enrolments[0].academic_period_version_id).toBeNull();
  });

  it('lists by a period version, including a superseded one, and by a legacy term', async () => {
    const { service } = setup({
      enrolments: [
        row({ id: 'under-old', academic_period_version_id: OLD }),
        row({ id: 'under-current', academic_period_version_id: CURRENT }),
        row({ id: 'legacy', semester_id: LEGACY }),
      ],
    });
    const ids = async (termId: string) =>
      (await service.listEnrollments('u1', 's1', termId)).data.map((r) => r.id);
    expect(await ids(OLD)).toEqual(['under-old']);
    expect(await ids(LEGACY)).toEqual(['legacy']);
  });
});

describe('STRUCT-TERM-001 listing by another scope', () => {
  it.each([
    ['another school', { organization_id: SCHOOL_B }],
    ['another tenant', { tenant_id: T2 }],
  ])('lists nothing by a period version of %s', async (_label, over) => {
    const { service } = setup({
      periods: [period(CURRENT, '2021-01-01', over)],
      enrolments: [row({ academic_period_version_id: CURRENT })],
    });
    const page = await service.listEnrollments('u1', 's1', CURRENT);
    expect(page.data).toEqual([]);
  });
});

describe('STRUCT-TERM-001 a learner with no school', () => {
  it('binds nothing', async () => {
    const { service, enrolments, prisma } = setup();
    jest
      .spyOn(prisma.students, 'findFirst')
      .mockResolvedValue({ id: 's1', organization_id: '' });
    await service.createEnrollment('u1', 's1', {
      courseId: 'c1',
      termId: CURRENT,
    });
    expect(enrolments[0].academic_period_version_id).toBeNull();
  });
});

describe('STRUCT-TERM-002 the binding is permanent', () => {
  it('returns the same row for a replay under the same version', async () => {
    const { service, enrolments } = setup();
    const first = await enrol(service, CURRENT);
    const again = await enrol(service, CURRENT);
    expect(again.id).toBe(first.id);
    expect(enrolments).toHaveLength(1);
  });

  it('refuses while an active enrolment is bound to another version', async () => {
    const { service, enrolments, prisma } = setup({
      enrolments: [row({ academic_period_version_id: OLD })],
    });
    await expect(enrol(service, CURRENT)).rejects.toMatchObject({
      status: 409,
      response: { code: 'ENROLMENT_ALREADY_ACTIVE' },
    });
    expect(enrolments).toHaveLength(1);
    expect(prisma.student_course_enrollments.create).not.toHaveBeenCalled();
    expect(prisma.student_course_enrollments.update).not.toHaveBeenCalled();
  });

  it('keeps the existing unbound enrolment as the answer, writing no binding', async () => {
    const { service, enrolments, prisma } = setup({
      enrolments: [row({})],
    });
    expect((await enrol(service, CURRENT)).id).toBe('e-old');
    expect(enrolments).toEqual([
      expect.objectContaining({ academic_period_version_id: null }),
    ]);
    expect(prisma.student_course_enrollments.create).not.toHaveBeenCalled();
    expect(prisma.student_course_enrollments.update).not.toHaveBeenCalled();
  });

  it('reactivates a withdrawn unbound enrolment as before, not a second row', async () => {
    const withdrawn = row({ status: 'withdrawn' });
    const { service, prisma } = setup({ enrolments: [withdrawn] });
    prisma.student_course_enrollments.update.mockResolvedValue(
      row({ status: 'enrolled' }),
    );
    await enrol(service, CURRENT);
    expect(prisma.student_course_enrollments.create).not.toHaveBeenCalled();
    expect(prisma.student_course_enrollments.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'e-old', tenant_id: T1 },
        data: { status: 'enrolled', updated_at: expect.any(Date) as Date },
      }),
    );
  });

  it('does not move a withdrawn row from its version to a new one', async () => {
    const { service, enrolments, prisma } = setup({
      enrolments: [
        row({ status: 'withdrawn', academic_period_version_id: OLD }),
      ],
    });
    await enrol(service, CURRENT);
    expect(prisma.student_course_enrollments.update).not.toHaveBeenCalled();
    expect(enrolments.map((r) => r.academic_period_version_id)).toEqual([
      OLD,
      CURRENT,
    ]);
  });
});
