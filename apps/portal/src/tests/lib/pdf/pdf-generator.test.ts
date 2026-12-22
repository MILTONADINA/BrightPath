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

    it('refuses without reads or rendering: configured legacy payload', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockReportData });
      await expect(new PDFGenerator().generateReportCard('stu-001', 'term-001')).rejects.toThrow('Report card PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: null legacy payload', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: null });
      await expect(new PDFGenerator().generateReportCard('stu-002', 'term-001')).rejects.toThrow('Report card PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: empty grades', async () => {
      mockBackendApi.get.mockResolvedValueOnce({
        data: { ...mockReportData, grades: [] },
      });
      await expect(new PDFGenerator().generateReportCard('stu-003', 'term-001')).rejects.toThrow('Report card PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: null scores', async () => {
      mockBackendApi.get.mockResolvedValueOnce({
        data: {
          ...mockReportData,
          grades: [
            { subject_name: 'Physics', assessment_name: 'Test', score: null, letter_grade: null, points: null, remarks: null },
          ],
        },
      });
      await expect(new PDFGenerator().generateReportCard('stu-004', 'term-001')).rejects.toThrow('Report card PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: all sections deselected', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockReportData });

      await expect(new PDFGenerator().generateReportCard('stu-sections-off', 'term-001', {
        grades: false,
        attendance: false,
        comments: false,
      })).rejects.toThrow('Report card PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: all sections selected', async () => {
      mockBackendApi.get.mockImplementation((url: string) => Promise.resolve({
        data: url.startsWith('/attendance/')
          ? { present: 47, absent: 2, late: 1, total: 50, attendanceRate: 94 }
          : mockReportData,
      }));

      await expect(new PDFGenerator().generateReportCard('stu-all-sections', 'term-001', {
        grades: true,
        attendance: true,
        comments: true,
      })).rejects.toThrow('Report card PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: midnight term bounds', async () => {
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

      await expect(new PDFGenerator().generateReportCard('stu-term-days', 'term-001', {
        grades: false,
        attendance: true,
        comments: false,
      })).rejects.toThrow('Report card PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: mixed section selection', async () => {
      mockBackendApi.get.mockImplementation((url: string) => Promise.resolve({
        data: url.startsWith('/attendance/')
          ? { present: 8, absent: 1, late: 1, total: 10, attendanceRate: 80 }
          : mockReportData,
      }));

      await expect(new PDFGenerator().generateReportCard('stu-attendance-only', 'term-001', {
        grades: false,
        attendance: true,
        comments: false,
      })).rejects.toThrow('Report card PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: missing term bounds with attendance selected', async () => {
      mockBackendApi.get.mockResolvedValueOnce({
        data: {
          ...mockReportData,
          term: { name: 'Term 1', academic_year_name: '2024/2025' },
        },
      });

      await expect(new PDFGenerator().generateReportCard('stu-no-bounds', 'term-001', {
          grades: false,
          attendance: true,
          comments: false,
        })).rejects.toThrow('Report card PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: non-midnight term bounds', async () => {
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

      await expect(new PDFGenerator().generateReportCard('stu-instant-bound', 'term-001', {
          grades: false,
          attendance: true,
          comments: false,
        })).rejects.toThrow('Report card PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: grades selected without attendance', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockReportData });

      await expect(new PDFGenerator().generateReportCard('stu-grades-only', 'term-001', {
        grades: true,
        attendance: false,
        comments: false,
      })).rejects.toThrow('Report card PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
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

    it('fetches data from backend and returns a Blob', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockInvoiceData });
      const generator = new PDFGenerator();
      const result = await generator.generateInvoice('inv-001');
      expect(mockBackendApi.get).toHaveBeenCalledWith(
        expect.stringContaining('/reports/invoice-data/inv-001')
      );
      expect(result).toBeInstanceOf(Blob);
    });

    it('throws when invoice is not found', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: null });
      const generator = new PDFGenerator();
      await expect(generator.generateInvoice('inv-bad')).rejects.toThrow('Invoice not found');
    });

    it('handles zero discount amount', async () => {
      mockBackendApi.get.mockResolvedValueOnce({
        data: { ...mockInvoiceData, invoice: { ...mockInvoiceData.invoice, discount_amount: 0 } },
      });
      const generator = new PDFGenerator();
      const result = await generator.generateInvoice('inv-002');
      expect(result).toBeInstanceOf(Blob);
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

    it('refuses without reads or rendering: configured legacy payload', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockTimetableData });
      await expect(new PDFGenerator().generateTimetable('class-001')).rejects.toThrow('Timetable PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: null timetable payload', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: null });
      await expect(new PDFGenerator().generateTimetable('class-bad')).rejects.toThrow('Timetable PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: landscape orientation', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockTimetableData });
      await expect(new PDFGenerator().generateTimetable('class-002', 'landscape')).rejects.toThrow('Timetable PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: portrait orientation', async () => {
      mockBackendApi.get.mockResolvedValueOnce({ data: mockTimetableData });
      await expect(new PDFGenerator().generateTimetable('class-003', 'portrait')).rejects.toThrow('Timetable PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
    });

    it('refuses without reads or rendering: empty timetable entries', async () => {
      mockBackendApi.get.mockResolvedValueOnce({
        data: { ...mockTimetableData, entries: [] },
      });
      await expect(new PDFGenerator().generateTimetable('class-004')).rejects.toThrow('Timetable PDF export is not available');
      expect(mockBackendApi.get).not.toHaveBeenCalled();
      expect(mockAutoTable).not.toHaveBeenCalled();
      expect(mockPdfText).not.toHaveBeenCalled();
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
