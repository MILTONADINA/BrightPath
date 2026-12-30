import { withGradingSystemsFindMany } from '../../grades/grading-systems-findmany.spec-helper';
import { ReportCardsService } from './report-cards.service';

const TENANT_ID = 'tenant-1';
const TERM_ID = 'term-1';

function grade(id: string, studentId: string, subjectId = 'base') {
  return {
    id,
    student_id: studentId,
    subject_id: subjectId,
    marks_obtained: '80.00',
    max_marks: 100,
    percentage: '80.00',
    letter_grade: 'B',
    remarks: null,
    subjects: { name: subjectId },
    assessments: { weight: '1.00' },
  };
}

function attendance(id: string, studentId: string, status = 'present') {
  return { id, student_id: studentId, status };
}

function enrollment(index: number) {
  const studentId = `student-${index}`;
  return {
    id: `enrollment-${index}`,
    student_id: studentId,
    students: {
      id: studentId,
      first_name: 'Student',
      last_name: String(index),
      admission_number: `ADM-${index}`,
    },
    class_sections: { name: 'Class A' },
  };
}

function arrange() {
  const prisma = {
    students: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'student-0',
        first_name: 'Student',
        last_name: '0',
        admission_number: 'ADM-0',
        student_enrollments: [{ class_sections: { name: 'Class A' } }],
      }),
    },
    terms: {
      findFirst: jest.fn().mockResolvedValue({
        id: TERM_ID,
        name: 'Term 1',
        start_date: null,
        end_date: null,
        academic_years: { name: '2026' },
      }),
    },
    student_enrollments: { findMany: jest.fn() },
    grades: { findMany: jest.fn() },
    attendance_entries: { findMany: jest.fn() },
    grading_systems: withGradingSystemsFindMany({
      findFirst: jest.fn().mockResolvedValue(null),
    }),
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
  };
  const pdf = {
    createPdf: jest.fn().mockResolvedValue(Buffer.from('pdf')),
    calculateLetterGrade: jest.fn().mockReturnValue('B'),
  };
  return {
    prisma,
    pdf,
    service: new ReportCardsService(prisma as never, pdf as never),
  };
}

describe('ReportCardsService INV-TRUTH-004 completeness', () => {
  it('exhausts single-card grade and attendance pages before reducing them', async () => {
    const { prisma, pdf, service } = arrange();
    prisma.grades.findMany
      .mockResolvedValueOnce(
        Array.from({ length: 500 }, (_, index) =>
          grade(`grade-${index}`, 'student-0'),
        ),
      )
      .mockResolvedValueOnce([
        grade('grade-tail', 'student-0', 'tail-subject'),
      ]);
    prisma.attendance_entries.findMany
      .mockResolvedValueOnce(
        Array.from({ length: 1000 }, (_, index) =>
          attendance(`attendance-${index}`, 'student-0'),
        ),
      )
      .mockResolvedValueOnce([
        attendance('attendance-tail', 'student-0', 'absent'),
      ]);

    await service.generateReportCard('student-0', TERM_ID, TENANT_ID);

    const card = pdf.createPdf.mock.calls[0][0];
    expect(card.grades).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ subject: 'tail-subject' }),
      ]),
    );
    expect(card.attendance).toEqual({ present: 1000, absent: 1, total: 1001 });
    expect(prisma.grades.findMany).toHaveBeenCalledTimes(2);
    expect(prisma.grades.findMany.mock.calls[1][0]).toMatchObject({
      cursor: { id: 'grade-499' },
      skip: 1,
    });
    expect(prisma.attendance_entries.findMany).toHaveBeenCalledTimes(2);
    expect(prisma.attendance_entries.findMany.mock.calls[1][0]).toMatchObject({
      cursor: { id: 'attendance-999' },
      skip: 1,
    });
  });

  it('exhausts the bulk roster and each batch history before rendering', async () => {
    const { prisma, pdf, service } = arrange();
    prisma.student_enrollments.findMany
      .mockResolvedValueOnce(
        Array.from({ length: 500 }, (_, index) => enrollment(index)),
      )
      .mockResolvedValueOnce([enrollment(500)]);
    prisma.grades.findMany
      .mockResolvedValueOnce(
        Array.from({ length: 500 }, (_, index) =>
          grade(`grade-${index}`, 'student-0'),
        ),
      )
      .mockResolvedValueOnce([grade('grade-tail', 'student-0', 'tail-subject')])
      .mockResolvedValueOnce([]);
    prisma.attendance_entries.findMany
      .mockResolvedValueOnce(
        Array.from({ length: 1000 }, (_, index) =>
          attendance(`attendance-${index}`, 'student-0'),
        ),
      )
      .mockResolvedValueOnce([
        attendance('attendance-tail', 'student-0', 'absent'),
      ])
      .mockResolvedValueOnce([]);

    const results = await service.generateBulkReportCards(
      'class-1',
      TERM_ID,
      TENANT_ID,
    );

    expect(results).toHaveLength(501);
    expect(results[500].studentId).toBe('student-500');
    const firstCard = pdf.createPdf.mock.calls[0][0];
    expect(firstCard.grades).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ subject: 'tail-subject' }),
      ]),
    );
    expect(firstCard.attendance).toEqual({
      present: 1000,
      absent: 1,
      total: 1001,
    });
    expect(prisma.student_enrollments.findMany.mock.calls[1][0]).toMatchObject({
      cursor: { id: 'enrollment-499' },
      skip: 1,
    });
  });
});
