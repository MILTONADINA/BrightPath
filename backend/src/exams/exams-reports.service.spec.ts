import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ExamsReportsService } from './exams-reports.service';
import { ExamsPdfService } from './exams-pdf.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('ExamsReportsService (direct)', () => {
  let service: ExamsReportsService;
  let prisma: {
    terms: { findMany: jest.Mock; findFirst: jest.Mock };
    classes: { findMany: jest.Mock; findFirst: jest.Mock };
    subjects: { findMany: jest.Mock; findFirst: jest.Mock };
    class_sections: { findMany: jest.Mock };
    assessments: { findMany: jest.Mock };
    grades: { findMany: jest.Mock };
    $queryRaw: jest.Mock;
    tenants: { findUnique: jest.Mock };
  };
  let pdf: { createExamPdf: jest.Mock };

  beforeEach(async () => {
    prisma = {
      terms: {
        findMany: jest.fn(),
        findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }),
      },
      classes: {
        findMany: jest.fn(),
        findFirst: jest.fn().mockResolvedValue({ id: 'c-1' }),
      },
      subjects: {
        findMany: jest.fn(),
        findFirst: jest.fn().mockResolvedValue({ id: 'co-1' }),
      },
      class_sections: { findMany: jest.fn() },
      assessments: { findMany: jest.fn() },
      grades: { findMany: jest.fn() },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      $queryRaw: jest.fn(),
    };
    pdf = { createExamPdf: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExamsReportsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ExamsPdfService, useValue: pdf },
      ],
    }).compile();
    service = module.get(ExamsReportsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined (constructor wiring)', () => {
    expect(service).toBeDefined();
  });

  describe('lookup helpers', () => {
    it('getTerms scopes by tenant and orders by number', async () => {
      prisma.terms.findMany.mockResolvedValue([{ id: 't-1' }]);
      const res = await service.getTerms('tenant-1');
      expect(res).toEqual([{ id: 't-1' }]);
      expect(prisma.terms.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-1' } }),
      );
    });

    it('getClasses filters to active classes', async () => {
      prisma.classes.findMany.mockResolvedValue([{ id: 'c-1' }]);
      const res = await service.getClasses('tenant-1', TENANT_WIDE);
      expect(res).toEqual([{ id: 'c-1' }]);
      expect(prisma.classes.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', is_active: true },
        }),
      );
    });

    it('getSubjects scopes by tenant', async () => {
      prisma.subjects.findMany.mockResolvedValue([{ id: 's-1' }]);
      await expect(service.getSubjects('tenant-1')).resolves.toEqual([
        { id: 's-1' },
      ]);
    });

    it('getClassSections scopes by tenant', async () => {
      prisma.class_sections.findMany.mockResolvedValue([{ id: 'cs-1' }]);
      await expect(
        service.getClassSections('tenant-1', TENANT_WIDE),
      ).resolves.toEqual([{ id: 'cs-1' }]);
    });
  });

  describe('getExamReportStats', () => {
    it('returns null when the aggregate finds no grades (total_students = 0)', async () => {
      prisma.$queryRaw.mockResolvedValue([
        {
          total_students: 0,
          average_score: null,
          highest_score: null,
          lowest_score: null,
          passed: 0,
        },
      ]);
      const res = await service.getExamReportStats(
        'tenant-1',
        TENANT_WIDE,
        'term-1',
      );
      expect(res).toBeNull();
      // Stats no longer fetch-and-slice rows — aggregation happens in SQL.
      expect(prisma.assessments.findMany).not.toHaveBeenCalled();
      expect(prisma.grades.findMany).not.toHaveBeenCalled();
    });

    it('returns null when the aggregate yields no rows at all', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      const res = await service.getExamReportStats(
        'tenant-1',
        TENANT_WIDE,
        'term-1',
      );
      expect(res).toBeNull();
    });

    it('passes class and subject filters into the SQL aggregate (interpolated, not truncated)', async () => {
      prisma.$queryRaw.mockResolvedValue([
        {
          total_students: 2,
          average_score: 55,
          highest_score: 60,
          lowest_score: 50,
          passed: 2,
        },
      ]);
      await service.getExamReportStats(
        'tenant-1',
        TENANT_WIDE,
        'term-1',
        'class-1',
        'sub-1',
      );
      // The tagged-template call binds the filter UUIDs as Prisma.Sql values;
      // assert they reached the query (tenant/term + both filters).
      const sql = prisma.$queryRaw.mock.calls[0][1] as { values: unknown[] };
      expect(sql.values).toContain('tenant-1');
      expect(sql.values).toContain('term-1');
      expect(sql.values).toContain('class-1');
      expect(sql.values).toContain('sub-1');
    });

    it('rolls up per student so Total Students is a DISTINCT headcount, not grade rows', async () => {
      prisma.$queryRaw.mockResolvedValue([
        {
          total_students: 40,
          average_score: 65,
          highest_score: 90,
          lowest_score: 20,
          passed: 32,
        },
      ]);
      const res = await service.getExamReportStats(
        'tenant-1',
        TENANT_WIDE,
        'term-1',
      );
      expect(res!.totalStudents).toBe(40);
      expect(res!.passed).toBe(32);
      expect(res!.failed).toBe(8); // 40 - 32 — passed + failed == total (consistent)
      // A term has many assessments per student, so COUNT(*) over the
      // grade⋈assessment join would inflate the headcount. The SQL must roll up
      // to one row per student first.
      const strings = (prisma.$queryRaw.mock.calls[0][0] as string[]).join(' ');
      expect(strings).toContain('per_student');
      expect(strings).toContain('GROUP BY student_id');
    });

    it('weights each assessment before classifying the per-student average', async () => {
      // Quiz 100% at weight 1 + final 0% at weight 3 = 25%, not plain AVG 50%.
      prisma.$queryRaw.mockResolvedValue([
        {
          total_students: 1,
          average_score: 25,
          highest_score: 25,
          lowest_score: 25,
          passed: 0,
        },
      ]);

      const res = await service.getExamReportStats(
        'tenant-1',
        TENANT_WIDE,
        'term-1',
      );

      expect(res).toMatchObject({
        averageScore: 25,
        passed: 0,
        failed: 1,
        passRate: 0,
      });
      const sql = (prisma.$queryRaw.mock.calls[0][0] as string[]).join(' ');
      expect(sql).toContain('COALESCE(a.weight, 1)');
      expect(sql).toContain('SUM(pct * assessment_weight)');
      expect(sql).toContain('SUM(assessment_weight)');
      expect(sql).not.toContain('SELECT student_id, AVG(pct)');
    });

    it('computes pass-rate/avg/high/low from the full SQL aggregate (no 100-row cap)', async () => {
      // A realistic term that would have been silently truncated under the old
      // take:100 path. The aggregate returns the true full-set numbers.
      prisma.$queryRaw.mockResolvedValue([
        {
          total_students: 160,
          average_score: 64.27,
          highest_score: 98,
          lowest_score: 12,
          passed: 120,
        },
      ]);
      const res = await service.getExamReportStats(
        'tenant-1',
        TENANT_WIDE,
        'term-1',
      );
      expect(res).not.toBeNull();
      expect(res!.totalStudents).toBe(160);
      expect(res!.averageScore).toBe(64.3);
      expect(res!.highestScore).toBe(98);
      expect(res!.lowestScore).toBe(12);
      expect(res!.passed).toBe(120);
      expect(res!.failed).toBe(40);
      expect(res!.passRate).toBe(75);
    });

    it('coerces bigint/string aggregate columns and defaults nulls to 0', async () => {
      prisma.$queryRaw.mockResolvedValue([
        {
          total_students: BigInt(3),
          average_score: '33.333',
          highest_score: '40',
          lowest_score: null,
          passed: BigInt(1),
        },
      ]);
      const res = await service.getExamReportStats(
        'tenant-1',
        TENANT_WIDE,
        'term-1',
      );
      expect(res).not.toBeNull();
      expect(res!.totalStudents).toBe(3);
      expect(res!.averageScore).toBe(33.3);
      expect(res!.lowestScore).toBe(0);
      expect(res!.passed).toBe(1);
      expect(res!.failed).toBe(2);
    });
  });

  describe('generatePdfReport', () => {
    it('returns a no-data message when there are no assessments', async () => {
      prisma.terms.findFirst.mockResolvedValue({ id: 'term-1', name: 'T1' });
      prisma.assessments.findMany.mockResolvedValue([]);
      const res = await service.generatePdfReport(
        'tenant-1',
        TENANT_WIDE,
        'term-1',
      );
      expect(res).toEqual({
        data: null,
        message: 'No assessments found for the given filters',
      });
      expect(pdf.createExamPdf).not.toHaveBeenCalled();
      // No assessments -> short-circuit before any stats aggregation.
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('applies class and course filters and scopes the term lookup by tenant', async () => {
      prisma.terms.findFirst.mockResolvedValue({ id: 'term-1', name: 'Term' });
      prisma.assessments.findMany.mockResolvedValue([]);
      await service.generatePdfReport(
        'tenant-1',
        TENANT_WIDE,
        'foreign-term',
        'c-1',
        'co-1',
      );
      expect(prisma.terms.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-term', tenant_id: 'tenant-1' },
        select: { id: true, name: true },
      });
      expect(prisma.assessments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            class_section_id: 'c-1',
            subject_id: 'co-1',
          }),
        }),
      );
    });

    it('builds stats from the SQL aggregate and a base64 PDF, bounding the printed rows', async () => {
      prisma.terms.findFirst.mockResolvedValue({
        id: 'term-1',
        name: 'Term 1',
      });
      prisma.assessments.findMany.mockResolvedValue([
        { id: 'a-1', name: 'Final', type: 'exam', max_marks: 100 },
      ]);
      prisma.$queryRaw.mockResolvedValue([
        {
          total_students: 150,
          average_score: 70,
          highest_score: 95,
          lowest_score: 30,
          passed: 130,
        },
      ]);
      prisma.grades.findMany.mockResolvedValue([
        {
          marks_obtained: 80,
          assessment_id: 'a-1',
          students: {
            id: 'st-1',
            admission_number: 'ADM1',
            profiles: { full_name: 'Alice' },
          },
          subjects: { id: 's-1', name: 'Math' },
          assessments: { id: 'a-1', name: 'Final', max_marks: 100 },
        },
      ]);
      pdf.createExamPdf.mockResolvedValue(Buffer.from('PDFBYTES'));
      const res = await service.generatePdfReport(
        'tenant-1',
        TENANT_WIDE,
        'term-1',
      );
      expect(res.contentType).toBe('application/pdf');
      expect(res.pdf).toBe(Buffer.from('PDFBYTES').toString('base64'));
      expect(res.filename).toContain('exam-report-Term 1');
      expect(res.statistics).not.toBeNull();
      // Full-set total (150), NOT the single printed grade row.
      expect(res.statistics!.totalStudents).toBe(150);
      // The PDF body rows are bounded (cap 1000), not the legacy 100.
      expect(prisma.grades.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 1000 }),
      );
      // The stats forwarded to the PDF builder carry the trimmed (5-field)
      // shape with the full-set totals.
      const pdfArg = pdf.createExamPdf.mock.calls[0][0];
      expect(pdfArg.stats.totalStudents).toBe(150);
      expect(pdfArg.stats.passRate).toBe(res.statistics!.passRate);
    });

    it('refuses a missing term before generating stats or a PDF', async () => {
      prisma.terms.findFirst.mockResolvedValue(null);
      prisma.assessments.findMany.mockResolvedValue([
        { id: 'a-1', name: 'Final', type: 'exam', max_marks: 100 },
      ]);
      prisma.$queryRaw.mockResolvedValue([
        {
          total_students: 0,
          average_score: null,
          highest_score: null,
          lowest_score: null,
          passed: 0,
        },
      ]);
      prisma.grades.findMany.mockResolvedValue([]);
      pdf.createExamPdf.mockResolvedValue(Buffer.from('x'));
      const res = service.generatePdfReport('tenant-1', TENANT_WIDE, 'term-1');
      await expect(res).rejects.toThrow(NotFoundException);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
      expect(pdf.createExamPdf).not.toHaveBeenCalled();
    });
  });
});
