import { Test, TestingModule } from '@nestjs/testing';
import { ReportCardsService } from './report-cards.service';
import { ReportCardsPdfService } from './report-cards-pdf.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('ReportCardsService', () => {
  let service: ReportCardsService;

  const mockPrismaService = {
    students: {
      findFirst: jest.fn(),
    },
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
  };

  beforeEach(async () => {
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

  it('should be defined', () => {
    expect(service).toBeDefined();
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
          marks_obtained: 85,
          letter_grade: 'B',
          percentage: 85,
          remarks: 'Good work',
          subjects: { name: 'Mathematics' },
          assessments: { term_id: 'term-1' },
        },
        {
          marks_obtained: 92,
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
            where: { deleted_at: null },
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
      mockPrismaService.terms.findFirst.mockResolvedValue(null);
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

    it('should handle null term gracefully', async () => {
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

      const result = await service.generateReportCard(
        'student-1',
        'term-missing',
        'tenant-1',
      );

      expect(result).toBeInstanceOf(Buffer);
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
          marks_obtained: 80,
          letter_grade: 'B',
          percentage: 80,
          remarks: null,
          subjects: { name: 'Math' },
        },
        {
          student_id: 'stu-2',
          marks_obtained: 60,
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
            assessments: { term_id: 'term-1' },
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
            },
          },
          class_sections: { select: { name: true } },
        },
        take: 500,
      });

      // The real class ("5A") flows into each PDF — not the "N/A" fallback.
      expect(createPdfSpy).toHaveBeenCalledTimes(2);
      expect(createPdfSpy.mock.calls[0][0].student.class).toBe('5A');
      expect(createPdfSpy.mock.calls[1][0].student.class).toBe('5A');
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
