/** Feature 52 FR-020: no browser export is offered while no published operation serves it. */
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const effects = vi.hoisted(() => ({
  toast: vi.fn(),
  download: vi.fn(),
  pdf: vi.fn(),
  enrollments: vi.fn(),
  classes: vi.fn(),
  terms: vi.fn(),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: effects.toast }) }));
vi.mock('@/lib/utils/download', () => ({ downloadFile: effects.download }));
vi.mock('@/lib/pdf/pdf-generator', () => ({
  pdfGenerator: {
    generateReportCard: effects.pdf,
    generateInvoice: effects.pdf,
    generateTimetable: effects.pdf,
    generateTranscript: effects.pdf,
  },
}));
vi.mock('@/lib/api/lms', () => ({ fetchClassEnrollmentsForReports: effects.enrollments }));
vi.mock('@/hooks/useAcademicData', () => ({ useClassSections: effects.classes, useTerms: effects.terms }));
vi.mock('@/components/ui/FeatureGate', () => ({
  FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { BulkReportGenerator } from '@/components/reports/BulkReportGenerator';
import { usePDFGeneration } from '@/hooks/usePDFGeneration';

type Exports = ReturnType<typeof usePDFGeneration>;
const SECTIONS = { grades: true, attendance: true, comments: true };
const CASES: Array<[string, (api: Exports) => Promise<void>]> = [
  ['report card', (api) => api.generateReportCard('s1', 't1')],
  ['invoice', (api) => api.generateInvoice('i1')],
  ['timetable', (api) => api.generateTimetable('c1')],
  ['attendance report', (api) => api.generateAttendanceReport('2026-01-01', '2026-01-31')],
  ['transcript', (api) => api.generateTranscript('s1')],
  ['bulk report card', (api) => api.generateBulkReportCards('c1', 't1', SECTIONS)],
];

beforeEach(() => {
  vi.resetAllMocks();
  effects.pdf.mockResolvedValue(new Blob(['x']));
  effects.enrollments.mockResolvedValue([{ student_id: 's1', student_name: 'A' }]);
  const listed = { data: [{ id: 'x', name: 'X' }], isLoading: false, isSuccess: true, error: null };
  effects.classes.mockReturnValue(listed);
  effects.terms.mockReturnValue(listed);
});
afterEach(cleanup);

describe('AC4 browser exports are not available', () => {
  it.each(CASES)('AC4 %s export says not available and reads, builds and downloads nothing', async (name, run) => {
    const { result } = renderHook(() => usePDFGeneration());
    await act(() => run(result.current));
    expect(effects.toast).toHaveBeenCalledExactlyOnceWith({
      title: 'Export not available',
      description: expect.stringMatching(new RegExp(`^${name} export is not available here\\. It waits for approval`, 'i')),
      variant: 'destructive',
    });
    expect(JSON.stringify(effects.toast.mock.calls)).not.toMatch(/published operation/i);
    expect(effects.pdf).not.toHaveBeenCalled();
    expect(effects.enrollments).not.toHaveBeenCalled();
    expect(effects.download).not.toHaveBeenCalled();
  });

  it('AC4 the bulk generator offers no export, reads no selector and traps no keyboard', async () => {
    const user = userEvent.setup();
    const { container } = render(<><BulkReportGenerator /><button>After generator</button></>);
    expect(screen.getByText(/bulk report card export is not available here\. it waits for approval/i)).toBeVisible();
    expect(screen.queryByText(/published operation/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /generate/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(effects.classes).not.toHaveBeenCalled();
    expect(effects.terms).not.toHaveBeenCalled();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After generator' })).toHaveFocus();
    expect((await axe(container)).violations).toEqual([]);
  });
});
