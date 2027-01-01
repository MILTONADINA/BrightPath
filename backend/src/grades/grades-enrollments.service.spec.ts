import { withGradingSystemsFindMany } from './grading-systems-findmany.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { GradesEnrollmentsService } from './grades-enrollments.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';
const SEM = '5e000000-0000-4000-8000-000000000001';

// Test fixture only (never a runtime default): a tenant scale for the fixture letters.
const TEST_SCALE_FIXTURE = [
  { letter: 'A', points: 4 },
  { letter: 'B+', points: 3.3 },
];

describe('GradesEnrollmentsService', () => {
  let service: GradesEnrollmentsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    student_course_enrollments: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    students: { findFirst: jest.Mock; findMany: jest.Mock };
    courses: { findFirst: jest.Mock };
    semesters: { findFirst: jest.Mock };
    tertiary_semester_links: { findFirst: jest.Mock };
    tertiary_academic_period_versions: { findFirst: jest.Mock };
    grading_systems: { findFirst: jest.Mock };
    user_roles: { findMany: jest.Mock };
  };

  const courseRel = {
    course_code: 'CS101',
    course_name: 'Intro CS',
    credit_hours: 3,
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      student_course_enrollments: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(),
        update: jest.fn(),
      },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'stu-1', organization_id: 'school-a' }),
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'stu-1', organization_id: 'school-a' }]),
      },
      courses: { findFirst: jest.fn().mockResolvedValue({ id: 'c1' }) },
      semesters: { findFirst: jest.fn().mockResolvedValue(null) },
      // The learner's school publishes the semester the tests name.
      tertiary_semester_links: {
        findFirst: jest.fn().mockResolvedValue({ semester_id: 'sem-1' }),
      },
      tertiary_academic_period_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      grading_systems: withGradingSystemsFindMany({
        findFirst: jest
          .fn()
          .mockResolvedValue({ grade_ranges: TEST_SCALE_FIXTURE }),
      }),
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesEnrollmentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(GradesEnrollmentsService);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- listEnrollments -------------------------------------------------
  it('listEnrollments refuses a caller without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.listEnrollments(U, 'stu-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.student_course_enrollments.findMany).not.toHaveBeenCalled();
  });

  it('listEnrollments tenant-scopes and filters by term', async () => {
    prisma.semesters.findFirst.mockResolvedValueOnce({ id: SEM });
    await service.listEnrollments(U, 'stu-1', SEM);
    expect(prisma.student_course_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: 'stu-1', semester_id: SEM },
        take: 101,
      }),
    );
  });

  it('FR-002 leaves grade_points unset when the tenant has no grading scale', async () => {
    prisma.grading_systems.findFirst.mockResolvedValue(null);
    prisma.student_course_enrollments.findMany.mockResolvedValueOnce([
      {
        id: 'e1',
        student_id: 'stu-1',
        course_id: 'c1',
        status: 'completed',
        grade: 'A',
        enrollment_date: null,
        courses: courseRel,
      },
    ]);
    const page = await service.listEnrollments(U, 'stu-1');
    expect(page.data[0].grade_points).toBeUndefined();
  });

  it('listEnrollments maps course fields and derives grade_points', async () => {
    prisma.student_course_enrollments.findMany.mockResolvedValueOnce([
      {
        id: 'e1',
        student_id: 'stu-1',
        course_id: 'c1',
        status: 'completed',
        grade: 'A',
        enrollment_date: new Date('2026-01-01T00:00:00.000Z'),
        courses: courseRel,
      },
      {
        id: 'e2',
        student_id: 'stu-1',
        course_id: 'c2',
        status: null,
        grade: null,
        enrollment_date: null,
        courses: null,
      },
    ]);
    const page = await service.listEnrollments(U, 'stu-1');
    const res = page.data;
    expect(res[0]).toEqual({
      id: 'e1',
      student_id: 'stu-1',
      course_id: 'c1',
      course_name: 'Intro CS',
      course_code: 'CS101',
      credit_hours: 3,
      grade: 'A',
      grade_points: 4,
      status: 'completed',
      enrolled_at: '2026-01-01T00:00:00.000Z',
    });
    expect(res[1]).toMatchObject({
      credit_hours: 0,
      grade: undefined,
      grade_points: undefined,
      status: 'enrolled',
      course_name: undefined,
    });
    expect(typeof res[1].enrolled_at).toBe('string');
  });

  it('denies a school-A leader reading a school-B student enrollment list', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: 'student-b',
      organization_id: 'school-b',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'director_of_studies', organization_id: 'school-a' },
    ]);

    await expect(
      service.listEnrollments(U, 'student-b', undefined, [
        'director_of_studies',
      ]),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.student_course_enrollments.findMany).not.toHaveBeenCalled();
  });

  it('preserves tenant-wide Director of Studies enrollment reads', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'director_of_studies', organization_id: null },
    ]);

    await expect(
      service.listEnrollments(U, 'stu-1', undefined, ['director_of_studies']),
    ).resolves.toMatchObject({ data: [] });
    expect(prisma.student_course_enrollments.findMany).toHaveBeenCalled();
  });

  // ---- createEnrollment ------------------------------------------------
  it('createEnrollment throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.createEnrollment(U, 'stu-1', { courseId: 'c1' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('createEnrollment throws NotFound when the student is not in the tenant', async () => {
    prisma.students.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.createEnrollment(U, 'stu-1', { courseId: 'c1' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('createEnrollment throws NotFound when the course is not in the tenant', async () => {
    prisma.courses.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.createEnrollment(U, 'stu-1', { courseId: 'c1' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('createEnrollment binds a real semester and maps the result', async () => {
    prisma.semesters.findFirst.mockResolvedValueOnce({ id: 'sem-1' });
    prisma.student_course_enrollments.create.mockResolvedValueOnce({
      id: 'e9',
      student_id: 'stu-1',
      course_id: 'c1',
      status: 'enrolled',
      grade: null,
      enrollment_date: new Date('2026-02-02T00:00:00.000Z'),
      courses: courseRel,
    });
    const res = await service.createEnrollment(U, 'stu-1', {
      courseId: 'c1',
      termId: 'sem-1',
    });
    expect(prisma.student_course_enrollments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: T,
          student_id: 'stu-1',
          course_id: 'c1',
          semester_id: 'sem-1',
          status: 'enrolled',
        }),
      }),
    );
    expect(res).toMatchObject({
      id: 'e9',
      credit_hours: 3,
      status: 'enrolled',
    });
  });

  it('createEnrollment nulls the semester when termId is not a tenant semester', async () => {
    prisma.semesters.findFirst.mockResolvedValueOnce(null);
    prisma.student_course_enrollments.create.mockResolvedValueOnce({
      id: 'e9',
      student_id: 'stu-1',
      course_id: 'c1',
      status: 'enrolled',
      grade: null,
      enrollment_date: new Date('2026-02-02T00:00:00.000Z'),
      courses: courseRel,
    });
    await service.createEnrollment(U, 'stu-1', { courseId: 'c1', termId: 'x' });
    expect(prisma.student_course_enrollments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ semester_id: null }),
      }),
    );
  });

  it('createEnrollment nulls the semester when no termId is supplied', async () => {
    prisma.student_course_enrollments.create.mockResolvedValueOnce({
      id: 'e9',
      student_id: 'stu-1',
      course_id: 'c1',
      status: 'enrolled',
      grade: null,
      enrollment_date: new Date('2026-02-02T00:00:00.000Z'),
      courses: courseRel,
    });
    await service.createEnrollment(U, 'stu-1', { courseId: 'c1' });
    expect(prisma.semesters.findFirst).not.toHaveBeenCalled();
    expect(prisma.student_course_enrollments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ semester_id: null }),
      }),
    );
  });

  // R17: idempotent enrol — a double-submit / offline replay must not insert a
  // duplicate (student, course, term) row (would double-count GPA credit hours).
  it('createEnrollment returns the existing row when already enrolled (no duplicate insert)', async () => {
    prisma.student_course_enrollments.findFirst.mockResolvedValueOnce({
      id: 'e-existing',
      student_id: 'stu-1',
      course_id: 'c1',
      status: 'enrolled',
      grade: null,
      enrollment_date: new Date('2026-01-01T00:00:00.000Z'),
      courses: courseRel,
    });
    const res = await service.createEnrollment(U, 'stu-1', { courseId: 'c1' });
    expect(prisma.student_course_enrollments.create).not.toHaveBeenCalled();
    expect(prisma.student_course_enrollments.update).not.toHaveBeenCalled();
    expect(res).toMatchObject({ id: 'e-existing', status: 'enrolled' });
  });

  it('createEnrollment reactivates a withdrawn row instead of inserting a duplicate', async () => {
    prisma.student_course_enrollments.findFirst.mockResolvedValueOnce({
      id: 'e-old',
      student_id: 'stu-1',
      course_id: 'c1',
      status: 'withdrawn',
      grade: null,
      enrollment_date: new Date('2026-01-01T00:00:00.000Z'),
      courses: courseRel,
    });
    prisma.student_course_enrollments.update.mockResolvedValueOnce({
      id: 'e-old',
      student_id: 'stu-1',
      course_id: 'c1',
      status: 'enrolled',
      grade: null,
      enrollment_date: new Date('2026-01-01T00:00:00.000Z'),
      courses: courseRel,
    });
    const res = await service.createEnrollment(U, 'stu-1', { courseId: 'c1' });
    expect(prisma.student_course_enrollments.create).not.toHaveBeenCalled();
    expect(prisma.student_course_enrollments.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'e-old', tenant_id: T },
        data: expect.objectContaining({ status: 'enrolled' }),
      }),
    );
    expect(res).toMatchObject({ id: 'e-old', status: 'enrolled' });
  });

  // ---- updateEnrollment ------------------------------------------------
  it('updateEnrollment throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.updateEnrollment(U, 'e1', { grade: 'A' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('updateEnrollment throws NotFound when the enrollment is not in the tenant', async () => {
    prisma.student_course_enrollments.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.updateEnrollment(U, 'e1', { grade: 'A' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('updateEnrollment persists the grade and maps the result', async () => {
    prisma.student_course_enrollments.findFirst.mockResolvedValueOnce({
      id: 'e1',
    });
    prisma.student_course_enrollments.update.mockResolvedValueOnce({
      id: 'e1',
      student_id: 'stu-1',
      course_id: 'c1',
      status: 'completed',
      grade: 'B+',
      enrollment_date: new Date('2026-01-01T00:00:00.000Z'),
      courses: courseRel,
    });
    const res = await service.updateEnrollment(U, 'e1', {
      grade: 'B+',
      gradePoints: 3.3,
    });
    expect(prisma.student_course_enrollments.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'e1', tenant_id: T },
        data: expect.objectContaining({ grade: 'B+' }),
      }),
    );
    expect(res).toMatchObject({ grade: 'B+', grade_points: 3.3 });
  });

  it('updateEnrollment omits grade from the write when not provided', async () => {
    prisma.student_course_enrollments.findFirst.mockResolvedValueOnce({
      id: 'e1',
    });
    prisma.student_course_enrollments.update.mockResolvedValueOnce({
      id: 'e1',
      student_id: 'stu-1',
      course_id: 'c1',
      status: 'enrolled',
      grade: null,
      enrollment_date: new Date('2026-01-01T00:00:00.000Z'),
      courses: courseRel,
    });
    await service.updateEnrollment(U, 'e1', {});
    const data = prisma.student_course_enrollments.update.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('grade');
    expect(data).toHaveProperty('updated_at');
  });
});
