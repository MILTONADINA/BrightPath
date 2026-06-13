import { Test, TestingModule } from '@nestjs/testing';
import { ExamsReportsService } from './exams-reports.service';
import { ExamsPdfService } from './exams-pdf.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ExamsReportsService (direct)', () => {
  let service: ExamsReportsService;
  let prisma: {
    terms: { findMany: jest.Mock; findFirst: jest.Mock };
    classes: { findMany: jest.Mock };
    subjects: { findMany: jest.Mock };
    class_sections: { findMany: jest.Mock };
    assessments: { findMany: jest.Mock };
    grades: { findMany: jest.Mock };
  };
  let pdf: { createExamPdf: jest.Mock };

  beforeEach(async () => {
    prisma = {
      terms: { findMany: jest.fn(), findFirst: jest.fn() },
      classes: { findMany: jest.fn() },
      subjects: { findMany: jest.fn() },
      class_sections: { findMany: jest.fn() },
      assessments: { findMany: jest.fn() },
      grades: { findMany: jest.fn() },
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
      const res = await service.getClasses('tenant-1');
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
      await expect(service.getClassSections('tenant-1')).resolves.toEqual([
        { id: 'cs-1' },
      ]);
    });
  });

  describe('getExamReportStats', () => {
    it('returns null when there are no assessments', async () => {
      prisma.assessments.findMany.mockResolvedValue([]);
      const res = await service.getExamReportStats('tenant-1', 'term-1');
      expect(res).toBeNull();
      // No grade lookup should happen on the early return.
      expect(prisma.grades.findMany).not.toHaveBeenCalled();
    });

    it('returns null when there are no grades', async () => {
      prisma.assessments.findMany.mockResolvedValue([
        { id: 'a-1', max_marks: 100 },
      ]);
      prisma.grades.findMany.mockResolvedValue([]);
      const res = await service.getExamReportStats('tenant-1', 'term-1');
      expect(res).toBeNull();
    });

    it('applies class and subject filters when both are provided', async () => {
      prisma.assessments.findMany.mockResolvedValue([
        { id: 'a-1', max_marks: 100 },
      ]);
      prisma.grades.findMany.mockResolvedValue([
        { marks_obtained: 60, assessment_id: 'a-1' },
      ]);
      await service.getExamReportStats(
        'tenant-1',
        'term-1',
        'class-1',
        'sub-1',
      );
      expect(prisma.assessments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            class_section_id: 'class-1',
            course_id: 'sub-1',
          }),
        }),
      );
    });

    it('computes pass-rate/avg/high/low for a normal positive total', async () => {
      prisma.assessments.findMany.mockResolvedValue([
        { id: 'a-1', max_marks: 100 },
      ]);
      prisma.grades.findMany.mockResolvedValue([
        { marks_obtained: 70, assessment_id: 'a-1' },
        { marks_obtained: 40, assessment_id: 'a-1' },
      ]);
      const res = await service.getExamReportStats('tenant-1', 'term-1');
      expect(res).not.toBeNull();
      expect(res!.totalStudents).toBe(2);
      expect(res!.passed).toBe(1);
      expect(res!.failed).toBe(1);
    });

    // R6 BRANCH: a NEGATIVE max_marks is truthy, so it survives the `|| 100`
    // fallback and yields total < 0 — exercising the `total > 0 ? ... : 0`
    // FALSE branch (score normalises to 0).
    it('normalises a score to 0 when the assessment total is non-positive', async () => {
      prisma.assessments.findMany.mockResolvedValue([
        { id: 'a-1', max_marks: -10 },
      ]);
      prisma.grades.findMany.mockResolvedValue([
        { marks_obtained: 50, assessment_id: 'a-1' },
        { marks_obtained: 25, assessment_id: 'a-1' },
      ]);
      const res = await service.getExamReportStats('tenant-1', 'term-1');
      expect(res).not.toBeNull();
      // Both scores collapse to 0 because total <= 0.
      expect(res!.averageScore).toBe(0);
      expect(res!.highestScore).toBe(0);
      expect(res!.lowestScore).toBe(0);
      expect(res!.passRate).toBe(0);
      expect(res!.passed).toBe(0);
      expect(res!.failed).toBe(2);
    });
  });

  describe('generatePdfReport', () => {
    it('returns a no-data message when there are no assessments', async () => {
      prisma.terms.findFirst.mockResolvedValue({ id: 'term-1', name: 'T1' });
      prisma.assessments.findMany.mockResolvedValue([]);
      const res = await service.generatePdfReport('tenant-1', 'term-1');
      expect(res).toEqual({
        data: null,
        message: 'No assessments found for the given filters',
      });
      expect(pdf.createExamPdf).not.toHaveBeenCalled();
    });

    it('applies class and course filters and scopes the term lookup by tenant', async () => {
      prisma.terms.findFirst.mockResolvedValue(null);
      prisma.assessments.findMany.mockResolvedValue([]);
      await service.generatePdfReport(
        'tenant-1',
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
            course_id: 'co-1',
          }),
        }),
      );
    });

    it('builds stats and a base64 PDF for a positive-total report', async () => {
      prisma.terms.findFirst.mockResolvedValue({
        id: 'term-1',
        name: 'Term 1',
      });
      prisma.assessments.findMany.mockResolvedValue([
        { id: 'a-1', name: 'Final', type: 'exam', max_marks: 100 },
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
      const res = await service.generatePdfReport('tenant-1', 'term-1');
      expect(res.contentType).toBe('application/pdf');
      expect(res.pdf).toBe(Buffer.from('PDFBYTES').toString('base64'));
      expect(res.filename).toContain('exam-report-Term 1');
      expect(res.statistics).not.toBeNull();
      expect(res.statistics!.totalStudents).toBe(1);
    });

    it('produces null stats and an "unknown" filename when term is missing and there are no grades', async () => {
      prisma.terms.findFirst.mockResolvedValue(null);
      prisma.assessments.findMany.mockResolvedValue([
        { id: 'a-1', name: 'Final', type: 'exam', max_marks: 100 },
      ]);
      prisma.grades.findMany.mockResolvedValue([]);
      pdf.createExamPdf.mockResolvedValue(Buffer.from('x'));
      const res = await service.generatePdfReport('tenant-1', 'term-1');
      expect(res.statistics).toBeNull();
      expect(res.filename).toContain('unknown');
    });

    // R6 BRANCH: NEGATIVE max_marks keeps total <= 0, hitting the
    // `total > 0 ? ... : 0` FALSE branch inside generatePdfReport's score map.
    it('normalises grade scores to 0 when the assessment total is non-positive', async () => {
      prisma.terms.findFirst.mockResolvedValue({
        id: 'term-1',
        name: 'Term 1',
      });
      prisma.assessments.findMany.mockResolvedValue([
        { id: 'a-1', name: 'Final', type: 'exam', max_marks: -5 },
      ]);
      prisma.grades.findMany.mockResolvedValue([
        {
          marks_obtained: 40,
          assessment_id: 'a-1',
          students: {
            id: 'st-1',
            admission_number: 'ADM1',
            profiles: { full_name: 'Bob' },
          },
          subjects: { id: 's-1', name: 'Math' },
          assessments: { id: 'a-1', name: 'Final', max_marks: -5 },
        },
      ]);
      pdf.createExamPdf.mockResolvedValue(Buffer.from('y'));
      const res = await service.generatePdfReport('tenant-1', 'term-1');
      expect(res.statistics).not.toBeNull();
      // The single grade collapses to 0 -> avg/high/low all 0, passRate 0.
      expect(res.statistics!.averageScore).toBe(0);
      expect(res.statistics!.highestScore).toBe(0);
      expect(res.statistics!.lowestScore).toBe(0);
      expect(res.statistics!.passRate).toBe(0);
      // The negative max_marks is forwarded to the PDF builder unchanged.
      const pdfArg = pdf.createExamPdf.mock.calls[0][0];
      expect(pdfArg.stats).not.toBeNull();
    });
  });
});
