/**
 * Tests for PDFGenerator class
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockPdfText, mockAutoTable } = vi.hoisted(() => ({
  mockPdfText: vi.fn(),
  mockAutoTable: vi.fn(),
}));

// Mock jsPDF and autoTable
vi.mock('jspdf', () => {
  class MockJsPDF {
    internal = { pageSize: { width: 210, height: 297 } };
    lastAutoTable = { finalY: 150 };
    setFontSize = vi.fn();
    setFont = vi.fn();
    setLineWidth = vi.fn();
    text = mockPdfText;
    line = vi.fn();
    setPage = vi.fn();
    getNumberOfPages = vi.fn().mockReturnValue(1);
    output = vi.fn().mockReturnValue(new Blob(['%PDF-1.4']));
  }
  return { jsPDF: MockJsPDF };
});

vi.mock('jspdf-autotable', () => ({
  default: mockAutoTable,
}));

vi.mock('date-fns', () => ({
  format: vi.fn().mockReturnValue('01/01/2024'),
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
  },
}));

import { PDFGenerator, pdfGenerator, generateSeatingPdf } from '@/lib/pdf/pdf-generator';
import type { SeatingPdfEntry } from '@/lib/pdf/pdf-generator';
import { backendApi } from '@/lib/api/backendApi';

const mockBackendApi = vi.mocked(backendApi);

describe('PDFGenerator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBackendApi.get.mockReset();
    mockBackendApi.get.mockResolvedValue({
      data: { present: 0, absent: 0, late: 0, total: 0, attendanceRate: 0 },
    });
  });

  describe('constructor', () => {
    it('creates a PDFGenerator instance', () => {
      const generator = new PDFGenerator();
      expect(generator).toBeInstanceOf(PDFGenerator);
    });
  });

  describe('pdfGenerator singleton', () => {
    it('exports a singleton instance', () => {
      expect(pdfGenerator).toBeInstanceOf(PDFGenerator);
    });

    it('is the same instance when the product module is imported again', async () => {
      const secondModule = await import('@/lib/pdf/pdf-generator');
      expect(secondModule.pdfGenerator).toBe(pdfGenerator);
    });
  });

  describe('generateReportCard', () => {
    const mockReportData = {
      student: {
        full_name: 'John Doe',
        admission_number: 'ADM-001',
        current_class: 'Form 3A',
      },
      organization: { name: 'Brightpath Academy' },
      term: {
        name: 'Term 1',
        academic_year_name: '2024/2025',
        start_date: '2026-01-05T00:00:00.000Z',
        end_date: '2026-04-03T00:00:00.000Z',
      },
      grades: [
        {
          subject_name: 'Mathematics',
          assessment_name: 'Mid-term',
          score: 85,
          letter_grade: 'A',
          points: 4,
          remarks: 'Excellent',
        },
        {
          subject_name: 'English',
          assessment_name: 'Mid-term',
          score: 78,
          letter_grade: 'B+',
          points: 3.5,
          remarks: 'Good',
        },
      ],
    };

    it('fetches data from backend and returns a Blob', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockReportData });
      const generator = new PDFGenerator();
      const result = await generator.generateReportCard('stu-001', 'term-001');
      expect(mockBackendApi.get).toHaveBeenCalledWith(
        expect.stringContaining('/reports/report-card-data/stu-001/term-001')
      );
      expect(result).toBeInstanceOf(Blob);
    });

    it('throws when backend returns no data', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: null });
      const generator = new PDFGenerator();
      await expect(generator.generateReportCard('stu-002', 'term-001')).rejects.toThrow(
        'Failed to fetch report card data'
      );
    });

    it('handles empty grades array', async () => {
      mockBackendApi.get.mockResolvedValueOnce({
        data: { ...mockReportData, grades: [] },
      });
      const generator = new PDFGenerator();
      const result = await generator.generateReportCard('stu-003', 'term-001');
      expect(result).toBeInstanceOf(Blob);
    });

    it('handles grades with null scores', async () => {
      mockBackendApi.get.mockResolvedValueOnce({
        data: {
          ...mockReportData,
          grades: [
            { subject_name: 'Physics', assessment_name: 'Test', score: null, letter_grade: null, points: null, remarks: null },
          ],
        },
      });
      const generator = new PDFGenerator();
      const result = await generator.generateReportCard('stu-004', 'term-001');
      expect(result).toBeInstanceOf(Blob);
    });

    it('omits every deselected section from the generated document', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockReportData });

      await new PDFGenerator().generateReportCard('stu-sections-off', 'term-001', {
        grades: false,
        attendance: false,
        comments: false,
      });

      const renderedText = mockPdfText.mock.calls.flat().join('\n');
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(renderedText).not.toContain('Total Subjects');
      expect(renderedText).not.toContain('Attendance Records');
      expect(renderedText).not.toContain('Teacher Comments');
      expect(renderedText).not.toContain('Excellent');
      expect(mockBackendApi.get).toHaveBeenCalledTimes(1);
    });

    it('preserves grades, attendance, and tagged comments when all sections are selected', async () => {
      mockBackendApi.get.mockImplementation((url: string) => Promise.resolve({
        data: url.startsWith('/attendance/')
          ? { present: 47, absent: 2, late: 1, total: 50, attendanceRate: 94 }
          : mockReportData,
      }));

      await new PDFGenerator().generateReportCard('stu-all-sections', 'term-001', {
        grades: true,
        attendance: true,
        comments: true,
      });

      expect(mockAutoTable).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          head: [['Subject', 'Assessment', 'Score', 'Grade', 'Points']],
        })
      );
      expect(mockBackendApi.get).toHaveBeenNthCalledWith(
        2,
        '/attendance/stats/student/stu-all-sections',
        { params: { startDate: '2026-01-05', endDate: '2026-04-03' } }
      );
      const renderedText = mockPdfText.mock.calls.flat().join('\n');
      expect(renderedText).toContain('Attendance Records');
      expect(renderedText).toContain('Present: 47');
      expect(renderedText).toContain('Teacher Comments');
      expect(renderedText).toContain('Mathematics: Excellent');
      expect(renderedText).toContain('English: Good');
    });

    it('sends term bounds to the attendance stats as calendar days', async () => {
      mockBackendApi.get.mockImplementation((url: string) => Promise.resolve({
        data: url.startsWith('/attendance/')
          ? { present: 1, absent: 0, late: 0, total: 1, attendanceRate: 100 }
          : {
              ...mockReportData,
              term: {
                ...mockReportData.term,
                start_date: '2026-01-05T00:00:00.000Z',
                end_date: '2026-04-03T00:00:00.000Z',
              },
            },
      }));

      await new PDFGenerator().generateReportCard('stu-term-days', 'term-001', {
        grades: false,
        attendance: true,
        comments: false,
      });

      expect(mockBackendApi.get).toHaveBeenNthCalledWith(
        2,
        '/attendance/stats/student/stu-term-days',
        { params: { startDate: '2026-01-05', endDate: '2026-04-03' } }
      );
    });

    it('preserves only the requested content for a mixed section selection', async () => {
      mockBackendApi.get.mockImplementation((url: string) => Promise.resolve({
        data: url.startsWith('/attendance/')
          ? { present: 8, absent: 1, late: 1, total: 10, attendanceRate: 80 }
          : mockReportData,
      }));

      await new PDFGenerator().generateReportCard('stu-attendance-only', 'term-001', {
        grades: false,
        attendance: true,
        comments: false,
      });

      const renderedText = mockPdfText.mock.calls.flat().join('\n');
      expect(renderedText).toContain('Attendance Records');
      expect(renderedText).toContain('Present: 8');
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(renderedText).not.toContain('Total Subjects');
      expect(renderedText).not.toContain('Teacher Comments');
      expect(renderedText).not.toContain('Excellent');
    });

    it('fails closed when the term has no calendar bounds and attendance is requested', async () => {
      mockBackendApi.get.mockResolvedValueOnce({
        data: {
          ...mockReportData,
          term: { name: 'Term 1', academic_year_name: '2024/2025' },
        },
      });

      await expect(
        new PDFGenerator().generateReportCard('stu-no-bounds', 'term-001', {
          grades: false,
          attendance: true,
          comments: false,
        })
      ).rejects.toThrow('The term has no calendar start and end date');
      expect(mockBackendApi.get).toHaveBeenCalledTimes(1);
    });

    it('fails closed when a term bound is a non-midnight timestamp instead of all-time attendance', async () => {
      mockBackendApi.get.mockResolvedValueOnce({
        data: {
          ...mockReportData,
          term: {
            ...mockReportData.term,
            start_date: '2026-01-05T10:00:00.000Z',
            end_date: '2026-04-03T00:00:00.000Z',
          },
        },
      });

      await expect(
        new PDFGenerator().generateReportCard('stu-instant-bound', 'term-001', {
          grades: false,
          attendance: true,
          comments: false,
        })
      ).rejects.toThrow('The term has no calendar start and end date');
      expect(mockBackendApi.get).toHaveBeenCalledTimes(1);
    });

    it('does not require term bounds when attendance is not part of the report', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockReportData });

      const result = await new PDFGenerator().generateReportCard('stu-grades-only', 'term-001', {
        grades: true,
        attendance: false,
        comments: false,
      });

      expect(result).toBeInstanceOf(Blob);
      expect(mockBackendApi.get).toHaveBeenCalledTimes(1);
    });
  });

  describe('generateTranscript', () => {
    const mockTranscriptData = {
      student: { full_name: 'Jane Smith', admission_number: 'UNI-2024-001' },
      organization: { name: 'Brightpath University' },
      program_name: 'Bachelor of Science in Computer Science',
      cumulative_gpa: 3.75,
      courses: [
        { code: 'CS101', name: 'Intro to Programming', credits: 3, grade: 'A', points: 4.0 },
        { code: 'MATH201', name: 'Calculus I', credits: 4, grade: 'B+', points: 3.5 },
      ],
    };

    it('fetches data from backend and returns a Blob', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockTranscriptData });
      const generator = new PDFGenerator();
      const result = await generator.generateTranscript('stu-001');
      expect(mockBackendApi.get).toHaveBeenCalledWith(
        expect.stringContaining('/reports/transcript-data/stu-001')
      );
      expect(result).toBeInstanceOf(Blob);
    });

    it('throws when transcript data is not found', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: null });
      const generator = new PDFGenerator();
      await expect(generator.generateTranscript('stu-bad')).rejects.toThrow(
        'Transcript data not found'
      );
    });

    it('handles null cumulative GPA', async () => {
      mockBackendApi.get.mockResolvedValueOnce({
        data: { ...mockTranscriptData, cumulative_gpa: null },
      });
      const generator = new PDFGenerator();
      const result = await generator.generateTranscript('stu-002');
      expect(result).toBeInstanceOf(Blob);
    });
  });

  describe('generateInvoice', () => {
    const mockInvoiceData = {
      invoice: {
        invoice_number: 'INV-2024-001',
        issue_date: '2024-01-15',
        due_date: '2024-01-31',
        currency: 'KES',
        total_amount: 50000,
        discount_amount: 5000,
        final_amount: 45000,
      },
      student: { full_name: 'John Doe', admission_number: 'ADM-001' },
      organization: { name: 'Brightpath Academy' },
      items: [
        { description: 'Tuition Fees', quantity: 1, unit_price: 40000, total_amount: 40000 },
        { description: 'Activity Fees', unit_price: 5000, total_amount: 5000 },
        { description: 'Exam Fees', quantity: 1, unit_price: 5000, total_amount: 5000 },
      ],
    };

    it('refuses invoice PDF generation without fetching data or rendering bytes', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockInvoiceData });
      const generator = new PDFGenerator();
      await expect(generator.generateInvoice('inv-001')).rejects.toThrow('Invoice PDF is not available.');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
    });

    it('does not mislabel unavailable invoice disclosure as invoice not found', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: null });
      const generator = new PDFGenerator();
      await expect(generator.generateInvoice('inv-bad')).rejects.toThrow('Invoice PDF is not available.');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('does not render a zero-discount invoice while disclosure is unavailable', async () => {
      mockBackendApi.get.mockResolvedValueOnce({
        data: { ...mockInvoiceData, invoice: { ...mockInvoiceData.invoice, discount_amount: 0 } },
      });
      const generator = new PDFGenerator();
      await expect(generator.generateInvoice('inv-002')).rejects.toThrow('Invoice PDF is not available.');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
    });
  });

  describe('generateTimetable', () => {
    const mockTimetableData = {
      class: { name: 'Form 3A' },
      organization: { name: 'Brightpath Academy' },
      entries: [
        { day_of_week: 'monday', period_number: '1', start_time: '07:30', end_time: '08:30', subject_name: 'Mathematics', teacher_name: 'Mr. Smith' },
        { day_of_week: 'tuesday', period_number: '2', start_time: '08:30', end_time: '09:30', subject_name: 'English', teacher_name: 'Ms. Jones' },
      ],
    };

    it('fetches data from backend and returns a Blob', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockTimetableData });
      const generator = new PDFGenerator();
      const result = await generator.generateTimetable('class-001');
      expect(mockBackendApi.get).toHaveBeenCalledWith(
        expect.stringContaining('/reports/timetable-data/class-001')
      );
      expect(result).toBeInstanceOf(Blob);
    });

    it('throws when timetable data is not found', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: null });
      const generator = new PDFGenerator();
      await expect(generator.generateTimetable('class-bad')).rejects.toThrow(
        'Timetable data not found'
      );
    });

    it('generates landscape timetable by default', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockTimetableData });
      const generator = new PDFGenerator();
      const result = await generator.generateTimetable('class-002', 'landscape');
      expect(result).toBeInstanceOf(Blob);
    });

    it('generates portrait timetable when specified', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockTimetableData });
      const generator = new PDFGenerator();
      const result = await generator.generateTimetable('class-003', 'portrait');
      expect(result).toBeInstanceOf(Blob);
    });

    it('handles empty entries', async () => {
      mockBackendApi.get.mockResolvedValueOnce({
        data: { ...mockTimetableData, entries: [] },
      });
      const generator = new PDFGenerator();
      const result = await generator.generateTimetable('class-004');
      expect(result).toBeInstanceOf(Blob);
    });
  });

  describe('generateSeatingPdf', () => {
    const seating: SeatingPdfEntry[] = [
      {
        id: 's2',
        seat_number: 'A-2',
        room: 'Hall A',
        row_number: 2,
        column_number: 1,
        students: { first_name: 'Jane', last_name: 'Doe', admission_number: 'ADM-002' },
      },
      {
        id: 's1',
        seat_number: 'A-1',
        room: 'Hall A',
        row_number: 1,
        column_number: 1,
        students: { first_name: 'John', last_name: 'Smith', admission_number: 'ADM-001' },
      },
    ];

    it('returns a Blob from in-hand seating data without a backend call', () => {
      const result = generateSeatingPdf('Hall A', seating);
      expect(result).toBeInstanceOf(Blob);
      expect(mockBackendApi.get).not.toHaveBeenCalled();
    });

    it('handles entries with missing student details', () => {
      const result = generateSeatingPdf('Hall B', [
        { id: 'x', seat_number: 'B-1', room: 'Hall B' },
      ]);
      expect(result).toBeInstanceOf(Blob);
    });

    it('handles an empty seating list', () => {
      const result = generateSeatingPdf('Hall C', []);
      expect(result).toBeInstanceOf(Blob);
    });

    it('falls back to a default room label when name is empty', () => {
      const result = generateSeatingPdf('', seating);
      expect(result).toBeInstanceOf(Blob);
    });
  });
});
