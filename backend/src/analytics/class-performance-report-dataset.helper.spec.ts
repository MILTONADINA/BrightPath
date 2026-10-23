import { NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import * as materialization from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { buildClassPerformanceReportDataset } from './class-performance-report-dataset.helper';

const TENANT = '00000000-0000-4000-8000-000000000001';
const SCHOOL = '00000000-0000-4000-8000-000000000002';
const YEAR = '00000000-0000-4000-8000-000000000003';
const SECTION = '00000000-0000-4000-8000-000000000004';
const TERM = '00000000-0000-4000-8000-000000000005';
const context: AnalyticsAccessContext = {
  tenantId: TENANT,
  userId: 'user-1',
  authorizedRoleRows: [{ role: 'hod', organization_id: SCHOOL }],
  organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
};
const query = { classSectionId: SECTION, academicYearId: YEAR };
const QUERY_SENTINEL_ROWS = 200_001;

function section() {
  return {
    class_id: '00000000-0000-4000-8000-000000000006',
    program_id: null,
    classes: { tenant_id: TENANT, organization_id: SCHOOL },
    programs: null,
  };
}

function enrollment(
  id: string,
  studentId: string,
  profile?: { id: string; tenant_id: string; full_name: string | null } | null,
) {
  return {
    id,
    student_id: studentId,
    students: {
      id: studentId,
      tenant_id: TENANT,
      profile_id: profile?.id ?? null,
      profiles: profile ?? null,
    },
  };
}

function grade(options: {
  id: string;
  studentId: string;
  percentage: string | null;
  marks: string;
  maximum: number;
  assessmentMaximum?: number;
  assessmentTerm?: string;
}) {
  return {
    id: options.id,
    percentage: options.percentage,
    marks_obtained: options.marks,
    max_marks: options.maximum,
    student_id: options.studentId,
    assessment_id: `assessment-${options.id}`,
    term_id: TERM,
    assessments: {
      id: `assessment-${options.id}`,
      tenant_id: TENANT,
      name: `Assessment ${options.id}`,
      term_id: options.assessmentTerm ?? TERM,
      max_marks: options.assessmentMaximum ?? options.maximum,
    },
  };
}

function prismaWith(enrollments: unknown[] = [], grades: unknown[] = []) {
  return {
    class_sections: { findFirst: jest.fn().mockResolvedValue(section()) },
    academic_years: { findFirst: jest.fn().mockResolvedValue({ id: YEAR }) },
    student_enrollments: { findMany: jest.fn().mockResolvedValue(enrollments) },
    grades: { findMany: jest.fn().mockResolvedValue(grades) },
  };
}

describe('class performance report dataset', () => {
  afterEach(() => jest.restoreAllMocks());

  it('returns the exact class/year cohort, stable enrichment, and statistics', async () => {
    const studentA = '00000000-0000-4000-8000-00000000000a';
    const studentB = '00000000-0000-4000-8000-00000000000b';
    const studentC = '00000000-0000-4000-8000-00000000000c';
    const profileA = '00000000-0000-4000-8000-00000000000d';
    const profileB = '00000000-0000-4000-8000-00000000000e';
    const rows = [
      enrollment('enrollment-a', studentA, {
        id: profileA,
        tenant_id: TENANT,
        full_name: 'Amina Tagged',
      }),
      enrollment('enrollment-a-duplicate', studentA, {
        id: profileA,
        tenant_id: TENANT,
        full_name: 'Amina Tagged',
      }),
      enrollment('enrollment-b', studentB, {
        id: profileB,
        tenant_id: 'other-tenant',
        full_name: 'Must Not Leak',
      }),
      enrollment('enrollment-c', studentC, null),
    ];
    const gradeRows = [
      grade({
        id: 'pass',
        studentId: studentA,
        percentage: '87.5',
        marks: '35',
        maximum: 40,
      }),
      grade({
        id: 'fail',
        studentId: studentB,
        percentage: '42',
        marks: '8',
        maximum: 20,
      }),
      grade({
        id: 'missing-score',
        studentId: studentC,
        percentage: null,
        marks: '9',
        maximum: 10,
      }),
      grade({
        id: 'mismatched-enrichment',
        studentId: studentC,
        percentage: '60',
        marks: '6',
        maximum: 10,
        assessmentMaximum: 100,
        assessmentTerm: 'other-term',
      }),
    ];
    const prisma = prismaWith(rows, gradeRows);

    const result = await buildClassPerformanceReportDataset(
      prisma as unknown as PrismaService,
      context,
      query,
    );

    expect(result.totalStudents).toBe(3);
    expect(result.avgScore).toBe('63.2');
    expect(result.passRate).toBe('66.7');
    expect(result.highestScore).toBe(87.5);
    expect(result.lowestScore).toBe(42);
    expect(result.students.map((row) => row.student_id)).toEqual([
      studentA,
      studentB,
      studentC,
    ]);
    expect(result.profileMap).toEqual({ [profileA]: 'Amina Tagged' });
    expect(result.grades[0]).toEqual(
      expect.objectContaining({
        percentage: '87.5',
        marks_obtained: '35',
        score: 87.5,
        assessments: expect.objectContaining({ name: 'Assessment pass' }),
      }),
    );
    expect(result.grades[2].score).toBeNull();
    expect(result.grades[3].assessments).toBeNull();

    expect(prisma.student_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          class_section_id: SECTION,
          academic_year_id: YEAR,
          students: { tenant_id: TENANT, organization_id: SCHOOL },
        }),
        take: QUERY_SENTINEL_ROWS,
      }),
    );
    expect(prisma.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          class_section_id: SECTION,
          deleted_at: null,
          terms: { tenant_id: TENANT, academic_year_id: YEAR },
          assessments: { tenant_id: TENANT, deleted_at: null },
          students: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: SCHOOL,
          }),
        }),
        take: QUERY_SENTINEL_ROWS,
      }),
    );
  });

  it('preserves a verified-empty historical class as an exact zero report', async () => {
    const prisma = prismaWith();
    await expect(
      buildClassPerformanceReportDataset(
        prisma as unknown as PrismaService,
        context,
        query,
      ),
    ).resolves.toEqual({
      totalStudents: 0,
      avgScore: '0.0',
      passRate: '0.0',
      highestScore: null,
      lowestScore: null,
      grades: [],
      students: [],
      profileMap: {},
    });
  });

  it('rejects an unknown/cross-tenant academic year before cohort reads', async () => {
    const prisma = prismaWith();
    prisma.academic_years.findFirst.mockResolvedValue(null);
    await expect(
      buildClassPerformanceReportDataset(
        prisma as unknown as PrismaService,
        context,
        query,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('propagates the shared materialization refusal before reading grades', async () => {
    const prisma = prismaWith([enrollment('enrollment-a', 'student-a', null)]);
    jest
      .spyOn(materialization, 'assertMaterializationWithinLimit')
      .mockImplementationOnce(() => {
        throw new PayloadTooLargeException('tagged materialization refusal');
      });
    await expect(
      buildClassPerformanceReportDataset(
        prisma as unknown as PrismaService,
        context,
        query,
      ),
    ).rejects.toThrow('tagged materialization refusal');
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('refuses a roster query that reaches its sentinel row', async () => {
    const prisma = prismaWith();
    prisma.student_enrollments.findMany.mockResolvedValue({
      length: QUERY_SENTINEL_ROWS,
    } as never);
    await expect(
      buildClassPerformanceReportDataset(
        prisma as unknown as PrismaService,
        context,
        query,
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('refuses a grade query that reaches its sentinel row', async () => {
    const prisma = prismaWith();
    prisma.grades.findMany.mockResolvedValue({
      length: QUERY_SENTINEL_ROWS,
    } as never);
    await expect(
      buildClassPerformanceReportDataset(
        prisma as unknown as PrismaService,
        context,
        query,
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
  });
});
