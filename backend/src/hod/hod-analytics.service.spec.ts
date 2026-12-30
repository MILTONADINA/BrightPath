import { Test, TestingModule } from '@nestjs/testing';
import { HodAnalyticsService } from './hod-analytics.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';
const DEPT = '11111111-1111-1111-1111-111111111111';
const ADMIN = ['admin'];
const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];

describe('HodAnalyticsService', () => {
  let service: HodAnalyticsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    departments: { findFirst: jest.Mock };
    subjects: { findMany: jest.Mock };
    assessments: { groupBy: jest.Mock };
    terms: { findFirst: jest.Mock };
    tenants: { findUnique: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      departments: {
        findFirst: jest.fn().mockResolvedValue({
          name: 'Science',
          organization_id: 'school-1',
          head_of_department_id: null,
        }),
      },
      subjects: { findMany: jest.fn().mockResolvedValue([]) },
      assessments: { groupBy: jest.fn().mockResolvedValue([]) },
      terms: { findFirst: jest.fn().mockResolvedValue(null) },
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HodAnalyticsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(HodAnalyticsService);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- tenant / headship resolution ------------------------------------
  it('coursesDetailed returns [] when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.coursesDetailed(U, DEPT, ADMIN, ADMIN_ROWS)).toEqual(
      [],
    );
    expect(prisma.subjects.findMany).not.toHaveBeenCalled();
  });

  it('coursesDetailed returns [] when the department does not exist', async () => {
    prisma.departments.findFirst.mockResolvedValueOnce(null);
    expect(await service.coursesDetailed(U, DEPT, ADMIN, ADMIN_ROWS)).toEqual(
      [],
    );
    expect(prisma.subjects.findMany).not.toHaveBeenCalled();
  });

  // ---- coursesDetailed --------------------------------------------------
  it('coursesDetailed maps a non-empty department-linked subject list', async () => {
    prisma.subjects.findMany.mockResolvedValueOnce([
      {
        id: 's1',
        code: 'PHY',
        name: 'Physics',
        description: 'desc',
        is_active: true,
      },
      {
        id: 's2',
        code: 'CHM',
        name: 'Chemistry',
        description: null,
        is_active: false,
      },
    ]);
    const res = await service.coursesDetailed(U, DEPT, ADMIN, ADMIN_ROWS);
    expect(prisma.subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, department_id: DEPT },
      }),
    );
    expect(res).toEqual([
      {
        id: 's1',
        code: 'PHY',
        name: 'Physics',
        description: 'desc',
        status: 'active',
      },
      {
        id: 's2',
        code: 'CHM',
        name: 'Chemistry',
        description: undefined,
        status: 'inactive',
      },
    ]);
  });

  // ---- coursesList ------------------------------------------------------
  it('coursesList returns the minimal id/name/code shape', async () => {
    prisma.subjects.findMany.mockResolvedValueOnce([
      { id: 's1', name: 'Physics', code: 'PHY' },
    ]);
    expect(await service.coursesList(U, DEPT, ADMIN, ADMIN_ROWS)).toEqual([
      { id: 's1', name: 'Physics', code: 'PHY' },
    ]);
  });

  it('coursesList returns [] when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.coursesList(U, DEPT, ADMIN, ADMIN_ROWS)).toEqual([]);
  });

  // ---- coverage ---------------------------------------------------------
  it('coverage returns [] when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.coverage(U, DEPT, ADMIN, ADMIN_ROWS)).toEqual([]);
    expect(prisma.subjects.findMany).not.toHaveBeenCalled();
  });

  it('coverage returns [] when the department has no subjects', async () => {
    prisma.subjects.findMany.mockResolvedValueOnce([]);
    expect(await service.coverage(U, DEPT, ADMIN, ADMIN_ROWS)).toEqual([]);
    expect(prisma.assessments.groupBy).not.toHaveBeenCalled();
  });

  it('coverage computes percentages and attaches the current term', async () => {
    prisma.subjects.findMany.mockResolvedValueOnce([
      { id: 's1', code: 'PHY' },
      { id: 's2', code: 'CHM' },
    ]);
    prisma.assessments.groupBy
      .mockResolvedValueOnce([
        { subject_id: 's1', _count: { _all: 4 } },
        { subject_id: 's2', _count: { _all: 3 } },
      ])
      .mockResolvedValueOnce([{ subject_id: 's1', _count: { _all: 3 } }]);
    prisma.terms.findFirst.mockResolvedValueOnce({ name: 'Term 2' });
    const res = await service.coverage(U, DEPT, ADMIN, ADMIN_ROWS);
    expect(res).toEqual([
      {
        subject_code: 'PHY',
        planned_assessments: 4,
        completed_assessments: 3,
        coverage_percentage: 75,
        term_name: 'Term 2',
        terms: { name: 'Term 2' },
      },
      {
        subject_code: 'CHM',
        planned_assessments: 3,
        completed_assessments: 0,
        coverage_percentage: 0,
        term_name: 'Term 2',
        terms: { name: 'Term 2' },
      },
    ]);
  });

  it('INV-CONTRACT-031 qualifies subjects only by live assessments', async () => {
    prisma.subjects.findMany.mockResolvedValueOnce([]);
    await service.coverage(U, DEPT, ADMIN, ADMIN_ROWS);
    const args = prisma.subjects.findMany.mock.calls.at(-1)[0];
    expect(args.where.assessments).toEqual({
      some: {
        tenant_id: expect.any(String),
        deleted_at: null,
        OR: [
          {
            organization_id: 'school-1',
            OR: [
              { class_section_id: null },
              { classes: { organization_id: 'school-1' } },
            ],
          },
          {
            organization_id: null,
            classes: { organization_id: { in: ['school-1'] } },
          },
        ],
      },
    });
  });

  it('INV-TRUTH-004 qualifies planned subjects before the coverage cap', async () => {
    prisma.subjects.findMany.mockImplementationOnce(async (args) =>
      args.where.assessments?.some
        ? [{ id: 'planned-after-cap', code: 'LATE' }]
        : Array.from({ length: 500 }, (_, index) => ({
            id: `unplanned-${index}`,
            code: `U${index}`,
          })),
    );
    prisma.assessments.groupBy
      .mockResolvedValueOnce([
        { subject_id: 'planned-after-cap', _count: { _all: 2 } },
      ])
      .mockResolvedValueOnce([
        { subject_id: 'planned-after-cap', _count: { _all: 1 } },
      ]);

    const result = await service.coverage(U, DEPT, ADMIN, ADMIN_ROWS);

    expect(result).toEqual([
      expect.objectContaining({
        subject_code: 'LATE',
        planned_assessments: 2,
        completed_assessments: 1,
      }),
    ]);
  });

  it('coverage omits the term object when there is no current term', async () => {
    prisma.subjects.findMany.mockResolvedValueOnce([{ id: 's1', code: 'PHY' }]);
    prisma.assessments.groupBy
      .mockResolvedValueOnce([{ subject_id: 's1', _count: { _all: 2 } }])
      .mockResolvedValueOnce([{ subject_id: 's1', _count: { _all: 1 } }]);
    const res = await service.coverage(U, DEPT, ADMIN, ADMIN_ROWS);
    expect(res[0]).toEqual({
      subject_code: 'PHY',
      planned_assessments: 2,
      completed_assessments: 1,
      coverage_percentage: 50,
      term_name: undefined,
      terms: undefined,
    });
  });
});
