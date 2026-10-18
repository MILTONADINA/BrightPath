/**
 * Tests for usePDFGeneration hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const mockPdfGeneratorGenerateReportCard = vi.fn();
const mockPdfGeneratorGenerateInvoice = vi.fn();
const mockPdfGeneratorGenerateTimetable = vi.fn();
const mockPdfGeneratorGenerateTranscript = vi.fn();
const mockFetchClassEnrollmentsForReports = vi.fn();

vi.mock('@/lib/pdf/pdf-generator', () => ({
  pdfGenerator: {
    generateReportCard: (...args: unknown[]) => mockPdfGeneratorGenerateReportCard(...args),
    generateInvoice: (...args: unknown[]) => mockPdfGeneratorGenerateInvoice(...args),
    generateTimetable: (...args: unknown[]) => mockPdfGeneratorGenerateTimetable(...args),
    generateTranscript: (...args: unknown[]) => mockPdfGeneratorGenerateTranscript(...args),
  },
}));

vi.mock('@/lib/utils/download', () => ({
  downloadFile: vi.fn(),
}));

vi.mock('@/lib/api/lms', () => ({
  fetchClassEnrollmentsForReports: (...args: unknown[]) =>
    mockFetchClassEnrollmentsForReports(...args),
}));

vi.mock('jszip', () => {
  class MockZip {
    file = vi.fn();
    generateAsync = vi.fn().mockResolvedValue(new Blob(['zip'], { type: 'application/zip' }));
  }
  return { default: MockZip };
});

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

// Mock browser APIs
const mockCreateObjectURL = vi.fn().mockReturnValue('blob:mock-url');
const mockRevokeObjectURL = vi.fn();
Object.defineProperty(window, 'URL', {
  value: { createObjectURL: mockCreateObjectURL, revokeObjectURL: mockRevokeObjectURL },
  writable: true,
});

import { usePDFGeneration } from '@/hooks/usePDFGeneration';
import { downloadFile } from '@/lib/utils/download';

describe('usePDFGeneration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns all generation functions', () => {
    const { result } = renderHook(() => usePDFGeneration());

    expect(typeof result.current.generateReportCard).toBe('function');
    expect(typeof result.current.generateInvoice).toBe('function');
    expect(typeof result.current.generateTimetable).toBe('function');
    expect(typeof result.current.generateAttendanceReport).toBe('function');
    expect(typeof result.current.generateTranscript).toBe('function');
    expect(typeof result.current.generateBulkReportCards).toBe('function');
  });

  describe('generateReportCard', () => {
    it('generates and downloads a report card PDF', async () => {
      const mockBlob = new Blob(['pdf'], { type: 'application/pdf' });
      mockPdfGeneratorGenerateReportCard.mockResolvedValue(mockBlob);

      const { result } = renderHook(() => usePDFGeneration());

      await act(async () => {
        await result.current.generateReportCard('student-1', 'term-1');
      });

      expect(mockPdfGeneratorGenerateReportCard).toHaveBeenCalledWith('student-1', 'term-1');
      expect(downloadFile).toHaveBeenCalledWith(
        'blob:mock-url',
        'report-card-student-1-term-1.pdf'
      );
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Report Generated' })
      );
    });

    it('shows error toast on report card failure', async () => {
      mockPdfGeneratorGenerateReportCard.mockRejectedValue(new Error('PDF error'));

      const { result } = renderHook(() => usePDFGeneration());

      await act(async () => {
        await result.current.generateReportCard('student-1', 'term-1');
      });

      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Generation Failed', variant: 'destructive' })
      );
    });
  });

  describe('generateInvoice', () => {
    it('generates and downloads an invoice PDF', async () => {
      const mockBlob = new Blob(['pdf'], { type: 'application/pdf' });
      mockPdfGeneratorGenerateInvoice.mockResolvedValue(mockBlob);

      const { result } = renderHook(() => usePDFGeneration());

      await act(async () => {
        await result.current.generateInvoice('inv-1');
      });

      expect(mockPdfGeneratorGenerateInvoice).toHaveBeenCalledWith('inv-1');
      expect(downloadFile).toHaveBeenCalledWith('blob:mock-url', 'invoice-inv-1.pdf');
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Invoice Generated' })
      );
    });

    it('shows error toast on invoice generation failure', async () => {
      mockPdfGeneratorGenerateInvoice.mockRejectedValue(new Error('Invoice error'));

      const { result } = renderHook(() => usePDFGeneration());

      await act(async () => {
        await result.current.generateInvoice('inv-1');
      });

      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Generation Failed', variant: 'destructive' })
      );
    });
  });

  describe('generateTimetable', () => {
    it('generates timetable PDF with default orientation', async () => {
      const mockBlob = new Blob(['pdf'], { type: 'application/pdf' });
      mockPdfGeneratorGenerateTimetable.mockResolvedValue(mockBlob);

      const { result } = renderHook(() => usePDFGeneration());

      await act(async () => {
        await result.current.generateTimetable('class-1');
      });

      expect(mockPdfGeneratorGenerateTimetable).toHaveBeenCalledWith('class-1', undefined);
      expect(downloadFile).toHaveBeenCalledWith('blob:mock-url', 'timetable-class-1.pdf');
    });

    it('passes landscape orientation to generator', async () => {
      const mockBlob = new Blob(['pdf'], { type: 'application/pdf' });
      mockPdfGeneratorGenerateTimetable.mockResolvedValue(mockBlob);

      const { result } = renderHook(() => usePDFGeneration());

      await act(async () => {
        await result.current.generateTimetable('class-1', { orientation: 'landscape' });
      });

      expect(mockPdfGeneratorGenerateTimetable).toHaveBeenCalledWith('class-1', 'landscape');
    });
  });

  describe('generateTranscript', () => {
    it('generates and downloads a transcript PDF', async () => {
      const mockBlob = new Blob(['pdf'], { type: 'application/pdf' });
      mockPdfGeneratorGenerateTranscript.mockResolvedValue(mockBlob);

      const { result } = renderHook(() => usePDFGeneration());

      await act(async () => {
        await result.current.generateTranscript('student-1');
      });

      expect(mockPdfGeneratorGenerateTranscript).toHaveBeenCalledWith('student-1');
      expect(downloadFile).toHaveBeenCalledWith(
        'blob:mock-url',
        'transcript-student-1.pdf'
      );
    });
  });

  describe('generateAttendanceReport', () => {
    it('shows generating and success toasts', async () => {
      const { result } = renderHook(() => usePDFGeneration());

      await act(async () => {
        await result.current.generateAttendanceReport('2024-01-01', '2024-01-31');
      });

      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Report Generated' })
      );
    });
  });

  describe('generateBulkReportCards', () => {
    it('passes the selected sections to every generated student PDF', async () => {
      mockFetchClassEnrollmentsForReports.mockResolvedValue([
        { student_id: 'student-tagged', student_name: 'Tagged Learner' },
      ]);
      mockPdfGeneratorGenerateReportCard.mockResolvedValue(
        new Blob(['tagged-pdf'], { type: 'application/pdf' })
      );
      const sections = { grades: false, attendance: true, comments: false };
      const { result } = renderHook(() => usePDFGeneration());

      await act(async () => {
        await result.current.generateBulkReportCards('class-tagged', 'term-tagged', sections);
      });

      expect(mockPdfGeneratorGenerateReportCard).toHaveBeenCalledTimes(1);
      expect(mockPdfGeneratorGenerateReportCard).toHaveBeenCalledWith(
        'student-tagged',
        'term-tagged',
        sections
      );
      expect(downloadFile).toHaveBeenCalledWith(
        'blob:mock-url',
        'report-cards-class-class-tagged.zip'
      );
    });
  });
});
