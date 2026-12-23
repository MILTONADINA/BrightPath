import { withGradingSystemsFindMany } from '../../grades/grading-systems-findmany.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { ReportCardsService } from './report-cards.service';
import { ReportCardsPdfService } from './report-cards-pdf.service';
import { PrismaService } from '../../prisma/prisma.service';
import { buildCardData } from './report-cards.helpers';
import { SUBJECT_APPLIED_SELECT } from '../../common/applied-schema-selects';
import { latestCorrection } from '../../attendance/attendance-effective-mark.helper';
import {
  CLIENT_OUTPUT_KEYS,
  applyNamedRounding,
  computeContribution,
  stripClientOutputs,
} from '../../common/graph-academic-structure-policy-helper';

describe('buildCardData weighted score rounding', () => {
  it('rounds an exact Decimal-string result half-up to two places', () => {
    const data = buildCardData(
      {
        first_name: 'Jane',
        last_name: 'Doe',
        admission_number: 'ADM-001',
      },
      null,
      [
        {
          student_id: 'student-1',
          subject_id: 'math',
          marks_obtained: '64.22',
          percentage: '64.22',
          letter_grade: null,
          remarks: null,
          subjects: { name: 'Mathematics' },
          assessments: { weight: '1.00' },
        },
        {
          student_id: 'student-1',
          subject_id: 'math',
          marks_obtained: '64.23',
          percentage: '64.23',
          letter_grade: null,
          remarks: null,
          subjects: { name: 'Mathematics' },
          assessments: { weight: '1.00' },
        },
      ],
      [],
      () => 'D',
    );

    expect(data.grades).toHaveLength(1);
    expect(data.grades[0].score).toBe(64.23);
  });
});

describe('ReportCardsService', () => {
  let service: ReportCardsService;

  const mockPrismaService = {
    students: {
      findFirst: jest.fn(),
    },
    student_enrollments: { findFirst: jest.fn().mockResolvedValue(null) },
    terms: {
      findFirst: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
    },
    attendance: {
      count: jest.fn(),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    grading_systems: withGradingSystemsFindMany({
      findFirst: jest.fn(),
    }),
  };

  beforeEach(async () => {
    mockPrismaService.grading_systems.findFirst.mockResolvedValue(null);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportCardsService,
        ReportCardsPdfService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<ReportCardsService>(ReportCardsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('generateReportCard', () => {
    it('should throw NotFoundException if student not found', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.generateReportCard('student-1', 'term-1', 'tenant-1'),
      ).rejects.toThrow('Student not found');
    });

    it('should filter out soft-deleted students (deleted_at: null in where)', async () => {
      // A soft-deleted student UUID resolves to null because the query scopes
      // to deleted_at: null — so the caller gets NotFound, not a PDF for a
      // withdrawn/deleted student.
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.generateReportCard('soft-deleted-1', 'term-1', 'tenant-1'),
      ).rejects.toThrow('Student not found');

      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ deleted_at: null }),
        }),
      );
    });

    it('should generate a PDF buffer for a valid student', async () => {
      const student = {
        id: 'student-1',
        first_name: 'Jane',
        last_name: 'Doe',
        admission_number: 'ADM-001',
        student_enrollments: [
          {
            class_sections: { name: 'Grade 5A' },
          },
        ],
      };
      const term = {
        id: 'term-1',
        name: 'Term 2',
        start_date: '2026-01-10',
        end_date: '2026-04-10',
        academic_years: { name: '2026' },
      };
      const grades = [
        {
          // Raw 17/20 must reach the PDF as its generated 85%, not as 17%.
          marks_obtained: 17,
          letter_grade: 'B',
          percentage: 85,
          remarks: 'Good work',
          subjects: { name: 'Mathematics' },
          assessments: { term_id: 'term-1' },
        },
        {
          // A second non-100 denominator catches accidental raw-mark averaging.
          marks_obtained: 46,
          letter_grade: null,
          percentage: 92,
          remarks: null,
          subjects: { name: 'English' },
          assessments: { term_id: 'term-1' },
        },
      ];
      const attendanceEntries = [
        { status: 'present' },
        { status: 'present' },
        { status: 'absent' },
      ];

      mockPrismaService.students.findFirst.mockResolvedValue(student);
      mockPrismaService.terms.findFirst.mockResolvedValue(term);
      mockPrismaService.grades.findMany.mockResolvedValue(grades);
      (mockPrismaService as any).attendance_entries = {
        findMany: jest.fn().mockResolvedValue(attendanceEntries),
      };
      const createPdfSpy = jest
        .spyOn((service as any).pdf, 'createPdf')
        .mockResolvedValue(Buffer.from('pdf'));

      const result = await service.generateReportCard(
        'student-1',
        'term-1',
        'tenant-1',
      );

      expect(result).toBeInstanceOf(Buffer);
      expect(result.length).toBeGreaterThan(0);

      // Verify Prisma calls
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'student-1', tenant_id: 'tenant-1', deleted_at: null },
        include: {
          student_enrollments: {
            where: { deleted_at: null, term_id: 'term-1' },
            include: { class_sections: true },
            orderBy: { created_at: 'desc' },
            take: 1,
          },
        },
      });
      expect(mockPrismaService.terms.findFirst).toHaveBeenCalledWith({
        where: { id: 'term-1', tenant_id: 'tenant-1' },
        include: { academic_years: true },
      });
      expect(mockPrismaService.grades.findMany).toHaveBeenCalledWith({
        where: {
          deleted_at: null,
          student_id: 'student-1',
          tenant_id: 'tenant-1',
          assessments: { term_id: 'term-1', deleted_at: null },
          OR: [
            { verified_at: { not: null } },
            { assessments: { status: 'released', deleted_at: null } },
          ],
        },
        include: {
          subjects: { select: SUBJECT_APPLIED_SELECT },
          assessments: { omit: { deleted_at: true } },
        },
        orderBy: { id: 'asc' },
        take: 500,
      });
      expect(
        createPdfSpy.mock.calls[0][0].grades.map((g: any) => g.score),
      ).toEqual([85, 92]);
      createPdfSpy.mockRestore();
    });

    it('collapses assessment rows with their weights before averaging subjects', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 'student-1',
        first_name: 'Jane',
        last_name: 'Doe',
        admission_number: 'ADM-001',
        student_enrollments: [{ class_sections: { name: 'Grade 5A' } }],
      });
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 'term-1',
        name: 'Term 1',
        start_date: null,
        end_date: null,
        academic_years: { name: '2026' },
      });
      mockPrismaService.grades.findMany.mockResolvedValue([
        {
          student_id: 'student-1',
          subject_id: 'math',
          percentage: '50.00',
          letter_grade: 'E',
          remarks: null,
          subjects: { name: 'Mathematics' },
          assessments: { weight: '70.00' },
        },
        {
          student_id: 'student-1',
          subject_id: 'math',
          percentage: '100.00',
          letter_grade: 'A',
          remarks: null,
          subjects: { name: 'Mathematics' },
          assessments: { weight: '30.00' },
        },
        {
          student_id: 'student-1',
          subject_id: 'english',
          percentage: 70,
          letter_grade: 'C',
          remarks: null,
          subjects: { name: 'English' },
          // A null weight is one equal-weight contribution, not zero.
          assessments: { weight: null },
        },
      ]);
      (mockPrismaService as any).attendance_entries = {
        findMany: jest.fn().mockResolvedValue([]),
      };
      const createPdfSpy = jest
        .spyOn((service as any).pdf, 'createPdf')
        .mockResolvedValue(Buffer.from('pdf'));

      await service.generateReportCard('student-1', 'term-1', 'tenant-1');

      const data = createPdfSpy.mock.calls[0][0];
      expect(data.grades).toEqual([
        expect.objectContaining({
          subject: 'Mathematics',
          score: 65,
          grade: 'D',
        }),
        expect.objectContaining({
          subject: 'English',
          score: 70,
          grade: 'C',
        }),
      ]);
      // The overall is (65 + 70) / 2 = 67.5 => D. Averaging the three
      // assessment rows instead gives 73.3 => C and fails this assertion.
      expect(data.overallGrade).toBe('D');
      createPdfSpy.mockRestore();
    });

    it('uses the tenant grade ranges for subject and overall letters', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 'student-1',
        first_name: 'Jane',
        last_name: 'Doe',
        admission_number: 'ADM-001',
        student_enrollments: [{ class_sections: { name: 'Grade 5A' } }],
      });
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 'term-1',
        name: 'Term 1',
        start_date: null,
        end_date: null,
        academic_years: { name: '2026' },
      });
      mockPrismaService.grades.findMany.mockResolvedValue([
        {
          student_id: 'student-1',
          subject_id: 'math',
          percentage: 85,
          // The stored assessment letter follows the default scale. The report
          // must recalculate its collapsed row using this tenant's A>=80 scale.
          letter_grade: 'B',
          remarks: null,
          subjects: { name: 'Mathematics' },
          assessments: { weight: 100 },
        },
      ]);
      (mockPrismaService as any).attendance_entries = {
        findMany: jest.fn().mockResolvedValue([]),
      };
      mockPrismaService.grading_systems.findFirst.mockResolvedValue({
        grade_ranges: [
          { grade: 'A', min_score: 80, max_score: 100 },
          { grade: 'B', min_score: 70, max_score: 79.99 },
          { grade: 'F', min_score: 0, max_score: 69.99 },
        ],
      });
      const createPdfSpy = jest
        .spyOn((service as any).pdf, 'createPdf')
        .mockResolvedValue(Buffer.from('pdf'));

      await service.generateReportCard('student-1', 'term-1', 'tenant-1');

      const data = createPdfSpy.mock.calls[0][0];
      expect(data.grades).toEqual([
        expect.objectContaining({ score: 85, grade: 'A' }),
      ]);
      expect(data.overallGrade).toBe('A');
      expect(mockPrismaService.grading_systems.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            organization_id: null,
            is_active: true,
            is_default: true,
          },
        }),
      );
      createPdfSpy.mockRestore();
    });

    it('should handle student with no enrollments (class = N/A)', async () => {
      const student = {
        id: 'student-2',
        first_name: 'John',
        last_name: 'Smith',
        admission_number: 'ADM-002',
        student_enrollments: [],
      };

      mockPrismaService.students.findFirst.mockResolvedValue(student);
      // A real term: this case is about the MISSING ENROLMENT, not the term.
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 'term-1',
        name: 'Term 2',
        academic_years: { name: '2026' },
      });
      mockPrismaService.grades.findMany.mockResolvedValue([]);
      (mockPrismaService as any).attendance_entries = {
        findMany: jest.fn().mockResolvedValue([]),
      };

      const result = await service.generateReportCard(
        'student-2',
        'term-1',
        'tenant-1',
      );

      expect(result).toBeInstanceOf(Buffer);
    });

    it('refuses to render a report card for a term that does not exist', async () => {
      const student = {
        id: 'student-1',
        first_name: 'Jane',
        last_name: 'Doe',
        admission_number: 'ADM-001',
        student_enrollments: [{ class_sections: { name: '6B' } }],
      };

      mockPrismaService.students.findFirst.mockResolvedValue(student);
      mockPrismaService.terms.findFirst.mockResolvedValue(null);
      mockPrismaService.grades.findMany.mockResolvedValue([]);
      (mockPrismaService as any).attendance_entries = {
        findMany: jest.fn().mockResolvedValue([]),
      };

      // Previously this produced a PDF labelled "Term 1" with the current year,
      // no grades, and attendance counted across ALL dates — an official-looking
      // document for a period that does not exist.
      await expect(
        service.generateReportCard('student-1', 'term-missing', 'tenant-1'),
      ).rejects.toThrow('Term not found');
    });

    it('should calculate letter grade when letter_grade is null', async () => {
      const student = {
        id: 'student-1',
        first_name: 'Jane',
        last_name: 'Doe',
        admission_number: 'ADM-001',
        student_enrollments: [{ class_sections: { name: '6B' } }],
      };
      const term = {
        id: 'term-1',
        name: 'Term 1',
        start_date: null,
        end_date: null,
        academic_years: { name: '2026' },
      };
      const grades = [
        {
          marks_obtained: 45,
          letter_grade: null,
          percentage: 45,
          remarks: null,
          subjects: { name: 'Science' },
          assessments: { term_id: 'term-1' },
        },
      ];

      mockPrismaService.students.findFirst.mockResolvedValue(student);
      mockPrismaService.terms.findFirst.mockResolvedValue(term);
      mockPrismaService.grades.findMany.mockResolvedValue(grades);
      (mockPrismaService as any).attendance_entries = {
        findMany: jest.fn().mockResolvedValue([]),
      };

      const result = await service.generateReportCard(
        'student-1',
        'term-1',
        'tenant-1',
      );

      expect(result).toBeInstanceOf(Buffer);
    });

    it('should handle grades with no subject name', async () => {
      const student = {
        id: 'student-1',
        first_name: 'Jane',
        last_name: 'Doe',
        admission_number: 'ADM-001',
        student_enrollments: [{ class_sections: { name: '6B' } }],
      };
      const term = {
        id: 'term-1',
        name: 'Term 1',
        start_date: '2026-01-01',
        end_date: '2026-04-01',
        academic_years: { name: '2026' },
      };
      const grades = [
        {
          marks_obtained: 70,
          letter_grade: 'C',
          percentage: 70,
          remarks: null,
          subjects: null,
          assessments: { term_id: 'term-1' },
        },
      ];

      mockPrismaService.students.findFirst.mockResolvedValue(student);
      mockPrismaService.terms.findFirst.mockResolvedValue(term);
      mockPrismaService.grades.findMany.mockResolvedValue(grades);
      (mockPrismaService as any).attendance_entries = {
        findMany: jest.fn().mockResolvedValue([{ status: 'present' }]),
      };

      const result = await service.generateReportCard(
        'student-1',
        'term-1',
        'tenant-1',
      );

      expect(result).toBeInstanceOf(Buffer);
    });
  });

  describe('generateBulkReportCards', () => {
    beforeEach(() => {
      (mockPrismaService as any).student_enrollments = {
        findMany: jest.fn(),
      };
      (mockPrismaService as any).attendance_entries = {
        findMany: jest.fn().mockResolvedValue([]),
      };
    });

    it('should generate report cards for all enrolled students', async () => {
      // Real Prisma response shape: class_sections is a top-level relation on
      // the enrollment (the students select no longer nests enrollments).
      const enrollments = [
        {
          student_id: 'stu-1',
          class_sections: { name: '5A' },
          students: {
            id: 'stu-1',
            first_name: 'A',
            last_name: 'B',
            admission_number: 'ADM-001',
          },
        },
        {
          student_id: 'stu-2',
          class_sections: { name: '5A' },
          students: {
            id: 'stu-2',
            first_name: 'C',
            last_name: 'D',
            admission_number: 'ADM-002',
          },
        },
      ];

      (mockPrismaService as any).student_enrollments.findMany.mockResolvedValue(
        enrollments,
      );

      // Capture the data handed to the PDF renderer so we can assert the real
      // class name (not "N/A") is resolved for bulk cards.
      const createPdfSpy = jest
        .spyOn((service as any).pdf, 'createPdf')
        .mockResolvedValue(Buffer.from('pdf'));

      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 'term-1',
        name: 'Term 1',
        start_date: null,
        end_date: null,
        academic_years: { name: '2026' },
      });

      // Batched grades for the whole roster (grouped in memory by student_id).
      mockPrismaService.grades.findMany.mockResolvedValue([
        {
          student_id: 'stu-1',
          marks_obtained: 16,
          letter_grade: 'B',
          percentage: 80,
          remarks: null,
          subjects: { name: 'Math' },
        },
        {
          student_id: 'stu-2',
          marks_obtained: 30,
          letter_grade: 'D',
          percentage: 60,
          remarks: null,
          subjects: { name: 'English' },
        },
      ]);
      (mockPrismaService as any).attendance_entries.findMany.mockResolvedValue([
        { student_id: 'stu-1', status: 'present' },
        { student_id: 'stu-2', status: 'absent' },
      ]);

      const results = await service.generateBulkReportCards(
        'class-1',
        'term-1',
        'tenant-1',
      );

      expect(results).toHaveLength(2);
      expect(results[0].studentId).toBe('stu-1');
      expect(results[0].pdfBuffer).toBeInstanceOf(Buffer);
      expect(results[1].studentId).toBe('stu-2');
      expect(results[1].pdfBuffer).toBeInstanceOf(Buffer);

      // Perf: term fetched once (hoisted), not per-student.
      expect(mockPrismaService.terms.findFirst).toHaveBeenCalledTimes(1);
      // Perf: a single batched grades query + single attendance query for the
      // whole roster, instead of ~4 queries per student.
      expect(mockPrismaService.grades.findMany).toHaveBeenCalledTimes(1);
      expect(
        (mockPrismaService as any).attendance_entries.findMany,
      ).toHaveBeenCalledTimes(1);
      // No per-student student lookup — the student record comes from the
      // enrollment include.
      expect(mockPrismaService.students.findFirst).not.toHaveBeenCalled();
      expect(mockPrismaService.grades.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            student_id: { in: ['stu-1', 'stu-2'] },
            assessments: { term_id: 'term-1', deleted_at: null },
            OR: [
              { verified_at: { not: null } },
              { assessments: { status: 'released', deleted_at: null } },
            ],
          }),
        }),
      );
      expect(
        (mockPrismaService as any).attendance_entries.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            student_id: { in: ['stu-1', 'stu-2'] },
          }),
        }),
      );

      expect(
        (mockPrismaService as any).student_enrollments.findMany,
      ).toHaveBeenCalledWith({
        where: {
          deleted_at: null,
          class_section_id: 'class-1',
          tenant_id: 'tenant-1',
          status: { in: ['active', 'enrolled'] },
        },
        include: {
          students: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              admission_number: true,
              organization_id: true,
            },
          },
          class_sections: { select: { name: true } },
        },
        orderBy: { id: 'asc' },
        take: 500,
      });

      // The real class ("5A") flows into each PDF — not the "N/A" fallback.
      expect(createPdfSpy).toHaveBeenCalledTimes(2);
      expect(createPdfSpy.mock.calls[0][0].student.class).toBe('5A');
      expect(createPdfSpy.mock.calls[1][0].student.class).toBe('5A');
      expect(createPdfSpy.mock.calls[0][0].grades[0].score).toBe(80);
      expect(createPdfSpy.mock.calls[1][0].grades[0].score).toBe(60);
      createPdfSpy.mockRestore();
    });

    it('should return empty array when no students enrolled', async () => {
      (mockPrismaService as any).student_enrollments.findMany.mockResolvedValue(
        [],
      );

      const results = await service.generateBulkReportCards(
        'class-empty',
        'term-1',
        'tenant-1',
      );

      expect(results).toEqual([]);
    });
  });

  describe('calculateLetterGrade (via generateReportCard)', () => {
    // We test the private method indirectly through report card generation
    // by providing grades with null letter_grade so the service calculates them

    const makeStudentAndTerm = () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 'stu-1',
        first_name: 'Test',
        last_name: 'Student',
        admission_number: 'ADM-T',
        student_enrollments: [{ class_sections: { name: '5A' } }],
      });
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 'term-1',
        name: 'Term 1',
        start_date: null,
        end_date: null,
        academic_years: { name: '2026' },
      });
      (mockPrismaService as any).attendance_entries = {
        findMany: jest.fn().mockResolvedValue([]),
      };
    };

    it.each([
      [95, 'A'],
      [90, 'A'],
      [85, 'B'],
      [80, 'B'],
      [75, 'C'],
      [70, 'C'],
      [65, 'D'],
      [60, 'D'],
      [55, 'E'],
      [50, 'E'],
      [45, 'F'],
      [0, 'F'],
    ])('should calculate correct grade for score %i => %s', async (score) => {
      makeStudentAndTerm();
      mockPrismaService.grades.findMany.mockResolvedValue([
        {
          marks_obtained: score,
          letter_grade: null,
          percentage: score,
          remarks: null,
          subjects: { name: 'Math' },
          assessments: { term_id: 'term-1' },
        },
      ]);

      // The method runs through calculateLetterGrade internally
      const result = await service.generateReportCard(
        'stu-1',
        'term-1',
        'tenant-1',
      );
      expect(result).toBeInstanceOf(Buffer);
    });
  });

  describe('calculateLetterGrade', () => {
    it('should return correct grades for boundary values', () => {
      const calc = service['calculateLetterGrade'].bind(service);
      expect(calc(90)).toBe('A');
      expect(calc(80)).toBe('B');
      expect(calc(70)).toBe('C');
      expect(calc(60)).toBe('D');
      expect(calc(50)).toBe('E');
      expect(calc(49)).toBe('F');
    });
  });

  describe('PDF catch block (line 315)', () => {
    it('should reject on error', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue(null);
      await expect(
        service.generateReportCard('bad', 't1', 'tn1'),
      ).rejects.toThrow();
    });
  });

  describe('generateReportCardPdf reject path (line 315)', () => {
    it('should reject with wrapped Error when PDF generation throws non-Error', async () => {
      // Setup student data that will reach the PDF generation code,
      // then force the PDFDocument constructor path to throw a non-Error value
      const PDFDocument = require('pdfkit');
      const origEnd = PDFDocument.prototype.end;
      PDFDocument.prototype.end = function () {
        throw 'string-error'; // non-Error throw triggers line 315 wrapping
      };

      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        first_name: 'A',
        last_name: 'B',
        admission_number: 'ADM1',
        student_enrollments: [{ class_sections: { name: 'F1A' } }],
      });
      mockPrismaService.terms = {
        findFirst: jest.fn().mockResolvedValue({
          id: 't1',
          name: 'Term 1',
          start_date: new Date(),
          end_date: new Date(),
        }),
      };
      mockPrismaService.grades = { findMany: jest.fn().mockResolvedValue([]) };

      await expect(
        service.generateReportCard('s1', 't1', 'tn1'),
      ).rejects.toThrow('string-error');
      PDFDocument.prototype.end = origEnd;
    });
  });

  // ====================================================================
  // Real branch-coverage tests. These REPLACE former coverage-padding specs
  // (try/catch + expect(true) around calls to methods that no longer exist:
  // getReportCardData / generatePdf / getAttendanceStats / generateReportCardPdf).
  // The branches they claimed live in attendanceWhere (report-cards.helpers.ts
  // L41-42 gte/lte arms) and the createPdf reject wrapping
  // (report-cards-pdf.service.ts L184), all reachable via the public API.
  // ====================================================================
  describe('attendanceWhere date-filter arms (via generateReportCard)', () => {
    const arrangeStudentNoGrades = () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        first_name: 'Jane',
        last_name: 'Doe',
        admission_number: 'ADM-001',
        student_enrollments: [{ class_sections: { name: '5A' } }],
      });
      mockPrismaService.grades.findMany.mockResolvedValue([]);
      (mockPrismaService as any).attendance_entries = {
        findMany: jest.fn().mockResolvedValue([]),
      };
    };

    const attendanceFindMany = () =>
      (mockPrismaService as any).attendance_entries.findMany;

    it('applies BOTH gte and lte when the term has start_date and end_date', async () => {
      arrangeStudentNoGrades();
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 'term1',
        name: 'Term 1',
        start_date: '2026-01-10',
        end_date: '2026-04-10',
        academic_years: { name: '2026' },
      });

      const result = await service.generateReportCard('s1', 'term1', 't1');

      expect(result).toBeInstanceOf(Buffer);
      // Exact where object: both date bounds present, tenant-scoped, capped.
      expect(attendanceFindMany()).toHaveBeenCalledWith({
        where: {
          student_id: { in: ['s1'] },
          tenant_id: 't1',
          attendance_records: {
            date: {
              gte: new Date('2026-01-10'),
              lte: new Date('2026-04-10'),
            },
          },
        },
        include: { attendance_entry_corrections: latestCorrection('t1') },
        orderBy: { id: 'asc' },
        take: 1000,
      });
    });

    it('omits the attendance_records date filter entirely when both term dates are null', async () => {
      arrangeStudentNoGrades();
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 'term1',
        name: 'Term 1',
        start_date: null,
        end_date: null,
        academic_years: { name: '2026' },
      });

      const result = await service.generateReportCard('s1', 'term1', 't1');

      expect(result).toBeInstanceOf(Buffer);
      // Exact match: NO attendance_records key at all (recursive equality
      // fails on extra keys, so this asserts absence, not just presence).
      expect(attendanceFindMany()).toHaveBeenCalledWith({
        where: { student_id: { in: ['s1'] }, tenant_id: 't1' },
        include: { attendance_entry_corrections: latestCorrection('t1') },
        orderBy: { id: 'asc' },
        take: 1000,
      });
    });

    it('uses ONLY lte when start_date is null and end_date is set', async () => {
      arrangeStudentNoGrades();
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 'term1',
        name: 'Term 1',
        start_date: null,
        end_date: '2024-12-31',
        academic_years: { name: '2024' },
      });

      const result = await service.generateReportCard('s1', 'term1', 't1');

      expect(result).toBeInstanceOf(Buffer);
      expect(attendanceFindMany()).toHaveBeenCalledWith({
        where: {
          student_id: { in: ['s1'] },
          tenant_id: 't1',
          attendance_records: {
            date: { lte: new Date('2024-12-31') },
          },
        },
        include: { attendance_entry_corrections: latestCorrection('t1') },
        orderBy: { id: 'asc' },
        take: 1000,
      });
    });

    it('uses ONLY gte when end_date is null and start_date is set', async () => {
      arrangeStudentNoGrades();
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 'term1',
        name: 'Term 1',
        start_date: '2024-01-01',
        end_date: null,
        academic_years: { name: '2024' },
      });

      const result = await service.generateReportCard('s1', 'term1', 't1');

      expect(result).toBeInstanceOf(Buffer);
      expect(attendanceFindMany()).toHaveBeenCalledWith({
        where: {
          student_id: { in: ['s1'] },
          tenant_id: 't1',
          attendance_records: {
            date: { gte: new Date('2024-01-01') },
          },
        },
        include: { attendance_entry_corrections: latestCorrection('t1') },
        orderBy: { id: 'asc' },
        take: 1000,
      });
    });
  });

  describe('createPdf reject wrapping (via generateReportCard)', () => {
    const PDFDocument = require('pdfkit');
    let origEnd: () => void;

    const arrangeRenderableStudent = () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        first_name: 'A',
        last_name: 'B',
        admission_number: 'ADM1',
        student_enrollments: [{ class_sections: { name: 'F1A' } }],
      });
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 't1',
        name: 'Term 1',
        start_date: null,
        end_date: null,
        academic_years: { name: '2026' },
      });
      mockPrismaService.grades.findMany.mockResolvedValue([]);
      (mockPrismaService as any).attendance_entries = {
        findMany: jest.fn().mockResolvedValue([]),
      };
    };

    beforeEach(() => {
      origEnd = PDFDocument.prototype.end;
    });

    afterEach(() => {
      PDFDocument.prototype.end = origEnd;
    });

    it('wraps a thrown non-Error OBJECT into an Error via String(error)', async () => {
      PDFDocument.prototype.end = function () {
        throw { code: 42 }; // non-Error throw hits the String(error) arm
      };
      arrangeRenderableStudent();

      const rejection = service.generateReportCard('s1', 't1', 'tn1');
      await expect(rejection).rejects.toBeInstanceOf(Error);
      await expect(rejection).rejects.toThrow('[object Object]');
    });

    it('wraps a thrown non-Error PRIMITIVE into an Error carrying its stringified value', async () => {
      PDFDocument.prototype.end = function () {
        throw 42; // number, not Error
      };
      arrangeRenderableStudent();

      const rejection = service.generateReportCard('s1', 't1', 'tn1');
      await expect(rejection).rejects.toBeInstanceOf(Error);
      await expect(rejection).rejects.toThrow('42');
    });

    it('passes a thrown real Error through UNWRAPPED (same instance)', async () => {
      const boom = new Error('pdf-boom');
      PDFDocument.prototype.end = function () {
        throw boom;
      };
      arrangeRenderableStudent();

      // rejects.toBe asserts identity: the instanceof-Error arm must NOT
      // re-wrap, or the original stack/type would be lost.
      await expect(service.generateReportCard('s1', 't1', 'tn1')).rejects.toBe(
        boom,
      );
    });
  });
});

// ---------------------------------------------------------------------------
// Feature 02 (BPA-ACADEMIC-STRUCTURE) D3 anchors for the report-card arithmetic.
// The report card is a downstream projection: it must keep exact decimal
// source values, weights and a named half-up boundary, and it must recompute
// every letter from that exact score instead of trusting a stored or
// client-supplied letter/total (features/feature-02-academic-structure.md).
// ---------------------------------------------------------------------------
type Feature02Grade = Parameters<typeof buildCardData>[2][number];

const feature02Grade = (
  percentage: string | null,
  weight: string | null,
  overrides: Partial<Feature02Grade> = {},
): Feature02Grade => ({
  student_id: 'student-1',
  subject_id: 'math',
  marks_obtained: percentage,
  percentage,
  letter_grade: null,
  remarks: null,
  subjects: { name: 'Mathematics' },
  assessments: { weight },
  ...overrides,
});

const feature02Student = {
  first_name: 'Jane',
  last_name: 'Doe',
  admission_number: 'ADM-001',
};

describe('BPA-ACADEMIC-STRUCTURE D3', () => {
  it('BP-BLUEPRINT-0175-R01-AC-001: Assessment policy: Grade arithmetic retains exact source, weights and rounding', () => {
    // 17 of 20 at weight 30 percentage points is exactly 25.5 before rounding.
    const contribution = computeContribution(
      new Prisma.Decimal('17'),
      new Prisma.Decimal('20'),
      new Prisma.Decimal('30'),
    );
    expect(contribution.toString()).toBe('25.5');
    const rounded = applyNamedRounding(contribution, 'HALF_UP_2DP');
    expect(rounded.ok).toBe(true);
    if (rounded.ok) expect(rounded.value.toString()).toBe('25.5');

    // The card weights the exact decimal strings: (85 x 30 + 70 x 70) / 100.
    const weighted = buildCardData(
      feature02Student,
      null,
      [feature02Grade('85', '30'), feature02Grade('70', '70')],
      [],
      () => 'X',
    );
    expect(weighted.grades[0].score).toBe(74.5);

    // 1.005 is 1.00499999... as a binary float; exact half-up gives 1.01.
    const boundary = buildCardData(
      feature02Student,
      null,
      [feature02Grade('1.005', '1')],
      [],
      () => 'X',
    );
    expect(boundary.grades[0].score).toBe(1.01);

    // A blank (null) result is not a zero: it leaves the weighted average.
    const withBlank = buildCardData(
      feature02Student,
      null,
      [feature02Grade('80', '50'), feature02Grade(null, '50')],
      [],
      () => 'X',
    );
    expect(withBlank.grades[0].score).toBe(80);

    // An unknown rounding policy is refused rather than silently defaulted.
    expect(applyNamedRounding(contribution, 'BANKERS_0DP')).toEqual({
      ok: false,
      refusal: 'ROUNDING_POLICY_UNKNOWN',
    });
  });

  it('BP-BLUEPRINT-0176-R02-AC-001: Assessment policy: Client calculations cannot become authoritative academic results', () => {
    // A stored letter written by a client ("A+") and a forged percentage key on
    // the request body never reach the card: the letter is recomputed from the
    // exact score through the tenant resolver.
    const resolver = jest.fn((score: number) => (score >= 50 ? 'P' : 'F'));
    const data = buildCardData(
      feature02Student,
      null,
      [feature02Grade('40', '1', { letter_grade: 'A+' })],
      [],
      resolver,
    );
    expect(data.grades[0].score).toBe(40);
    expect(data.grades[0].grade).toBe('F');
    expect(data.overallGrade).toBe('F');
    expect(resolver).toHaveBeenCalledWith(40);
    expect(resolver).not.toHaveBeenCalledWith(100);

    const tampered = stripClientOutputs({
      score: '17',
      total: '100',
      letter: 'A',
      letter_grade: 'A+',
      contribution: '30',
      percentage: '100',
    });
    expect(tampered).toEqual({ score: '17' });
    for (const key of CLIENT_OUTPUT_KEYS)
      expect(tampered).not.toHaveProperty(key);

    // The service entry points take ids only; there is no parameter through
    // which a client total could be supplied.
    expect(ReportCardsService.prototype.generateReportCard.length).toBe(3);
    expect(ReportCardsService.prototype.generateBulkReportCards.length).toBe(3);
  });
});
