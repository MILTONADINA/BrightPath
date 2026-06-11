import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { KcseAnalyticsService } from './kcse-analytics.service';
import { PrismaService } from '../prisma/prisma.service';

const dec = (n: number) => ({ toNumber: () => n });

describe('KcseAnalyticsService', () => {
  let service: KcseAnalyticsService;

  const prisma = {
    profiles: { findUnique: jest.fn() },
    kcse_results: { findMany: jest.fn() },
    subjects: { findMany: jest.fn() },
  };

  const USER = 'user-1';
  const TENANT = 'tenant-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        KcseAnalyticsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(KcseAnalyticsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('throws BadRequest when caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.getYear(USER, 2025)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('returns null when the year has no results', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.kcse_results.findMany.mockResolvedValue([]);

    const result = await service.getYear(USER, 2025);

    expect(result).toBeNull();
  });

  it('aggregates rows into the portal KCSE shape, tenant-scoped', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.kcse_results.findMany.mockImplementation(
      (args: { where: { year: number } }) => {
        if (args.where.year === 2025) {
          return Promise.resolve([
            {
              student_id: 's1',
              subject_id: 'sub1',
              mean_score: dec(80),
              grade: 'A',
              points: 12,
              stream: 'Form 4A',
            },
            {
              student_id: 's2',
              subject_id: 'sub1',
              mean_score: dec(60),
              grade: 'C+',
              points: 7,
              stream: 'Form 4A',
            },
            {
              student_id: 's3',
              subject_id: 'sub2',
              mean_score: dec(50),
              grade: 'C-',
              points: 5,
              stream: 'Form 4B',
            },
          ]);
        }
        return Promise.resolve([]);
      },
    );
    prisma.subjects.findMany.mockResolvedValue([
      { id: 'sub1', name: 'Mathematics' },
      { id: 'sub2', name: 'English' },
    ]);

    const result = await service.getYear(USER, 2025);

    expect(result).not.toBeNull();
    expect(result!.totalCandidates).toBe(3);
    // C+ (7) and above -> 2 of the 3 rows qualify for university.
    expect(result!.universityQualified).toBe(2);
    // C- (5) qualifies for college.
    expect(result!.collegeQualified).toBe(1);
    expect(result!.subjectAnalysis).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ subject: 'Mathematics' }),
        expect.objectContaining({ subject: 'English' }),
      ]),
    );
    expect(result!.gradeDistribution.find((g) => g.grade === 'A')?.count).toBe(
      1,
    );

    // tenant-scoped query
    expect(prisma.kcse_results.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: TENANT, year: 2025 }),
      }),
    );
  });

  it('uses the prior year mean for improvement and builds the yearly trend', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.kcse_results.findMany.mockImplementation(
      (args: { where: { year: number } }) => {
        if (args.where.year === 2025) {
          return Promise.resolve([
            {
              student_id: 's1',
              subject_id: 'sub1',
              mean_score: dec(70),
              grade: 'B',
              points: 9,
              stream: 'Form 4A',
            },
          ]);
        }
        if (args.where.year === 2024) {
          return Promise.resolve([
            {
              student_id: 's9',
              subject_id: 'sub1',
              mean_score: dec(60),
              grade: 'C+',
              points: 7,
              stream: 'Form 4A',
            },
          ]);
        }
        return Promise.resolve([]);
      },
    );
    prisma.subjects.findMany.mockResolvedValue([
      { id: 'sub1', name: 'Mathematics' },
    ]);

    const result = await service.getYear(USER, 2025);

    expect(result).not.toBeNull();
    // 70 (this year) - 60 (prior year) = +10.0
    expect(result!.improvement).toBe('+10.0');
    // yearlyTrend skips empty years; 2024 + 2025 populated.
    expect(result!.yearlyTrend).toEqual([
      { year: '2024', mean: 60 },
      { year: '2025', mean: 70 },
    ]);
  });

  it('falls back to grade-derived points and null-safe scores', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.kcse_results.findMany.mockImplementation(
      (args: { where: { year: number } }) => {
        if (args.where.year === 2025) {
          return Promise.resolve([
            {
              // points null -> derive from grade; mean_score null -> 0;
              // student_id / subject_id / stream null -> grouping skips.
              student_id: null,
              subject_id: null,
              mean_score: null,
              grade: 'A',
              points: null,
              stream: null,
            },
          ]);
        }
        return Promise.resolve([]);
      },
    );
    prisma.subjects.findMany.mockResolvedValue([]);

    const result = await service.getYear(USER, 2025);

    expect(result).not.toBeNull();
    // no usable student_id -> totalCandidates falls back to row count (1).
    expect(result!.totalCandidates).toBe(1);
    // grade A derives 12 points -> university qualified.
    expect(result!.universityQualified).toBe(1);
    // null stream is bucketed under 'Unassigned'.
    expect(result!.streamPerformance[0].stream).toBe('Unassigned');
    // null subject_id means no subject buckets.
    expect(result!.subjectAnalysis).toEqual([]);
  });
});
