/**
 * Tests for usePDFGeneration hook (Feature 52 FR-020): no browser-built
 * document is offered. Each call says so and reads, builds and downloads
 * nothing.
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

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

import { usePDFGeneration } from '@/hooks/usePDFGeneration';
import { downloadFile } from '@/lib/utils/download';

type Hook = ReturnType<typeof usePDFGeneration>;

async function call(run: (hook: Hook) => Promise<unknown>) {
  const { result } = renderHook(() => usePDFGeneration());
  await act(async () => {
    await run(result.current);
  });
}

function expectRefusal(name: string) {
  for (const mock of [mockPdfGeneratorGenerateReportCard, mockPdfGeneratorGenerateInvoice,
    mockPdfGeneratorGenerateTimetable, mockPdfGeneratorGenerateTranscript,
    mockFetchClassEnrollmentsForReports, downloadFile]) {
    expect(mock).not.toHaveBeenCalled();
  }
  expect(mockToast).toHaveBeenCalledTimes(1);
  expect(mockToast).toHaveBeenCalledWith({
    title: 'Export not available',
    description: `${name} export is not available here. It waits for approval of what may be issued and exported.`,
    variant: 'destructive',
  });
}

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

  it.each<[string, string, (hook: Hook) => Promise<unknown>]>([
    ['generateReportCard', 'Report card', (h) => h.generateReportCard('student-1', 'term-1')],
    ['generateInvoice', 'Invoice', (h) => h.generateInvoice('inv-1')],
    ['generateTimetable', 'Timetable', (h) => h.generateTimetable('class-1')],
    ['generateTimetable (landscape)', 'Timetable', (h) => h.generateTimetable('class-1', { orientation: 'landscape' })],
    ['generateTranscript', 'Transcript', (h) => h.generateTranscript('student-1')],
    ['generateAttendanceReport', 'Attendance report', (h) => h.generateAttendanceReport('2024-01-01', '2024-01-31')],
    ['generateBulkReportCards', 'Bulk report card', (h) => h.generateBulkReportCards(
      'class-tagged', 'term-tagged', { grades: false, attendance: true, comments: false })],
  ])('%s says not available and builds, reads and downloads nothing', async (_method, name, run) => {
    await call(run);
    expectRefusal(name);
  });
});
