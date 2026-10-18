import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('@/lib/excel-utils', () => ({
  createWorkbook: vi.fn(() => ({
    addWorksheet: vi.fn(() => ({
      columns: [],
      addRow: vi.fn(),
    })),
  })),
  downloadWorkbook: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: vi.fn((val: number) => `KES ${val}`),
}));

vi.mock('date-fns', () => ({
  format: vi.fn(() => '2026-01-01_120000'),
}));

vi.mock('@/hooks/useNetworkAnalyticsPage', () => ({}));

import { exportNetworkData } from '@/components/owner/ExcelExportButton';
import { toast } from 'sonner';
import { createWorkbook, downloadWorkbook } from '@/lib/excel-utils';

const mockSchoolComparison = [
  {
    school_id: 'sch-a',
    currency: 'KES',
    school_name: 'Test School A',
    student_count: 500,
    staff_count: 40,
    total_revenue: '100000.00',
    collection_rate: 85.5,
    attendance_rate: 92.3,
    avg_gpa: 3.2,
    active_plan: 'Professional',
  },
  {
    school_id: 'sch-b',
    currency: 'KES',
    school_name: 'Test School B',
    student_count: 300,
    staff_count: 25,
    total_revenue: '60000.00',
    collection_rate: 78.0,
    attendance_rate: 88.1,
    avg_gpa: 2.9,
    active_plan: null,
  },
];

const mockAggregatedReport = {
  total_schools: 5,
  total_students: 2000,
  total_staff: 150,
  total_revenue: '500000.00',
  avg_collection_rate: 82,
  avg_attendance_rate: 90,
  avg_gpa: 3.1,
  enrollment_trend: [
    { month: 'Jan 2026', count: 120 },
    { month: 'Feb 2026', count: 95 },
  ],
  revenue_trend: [
    { month: 'Jan 2026', amount: '80000.00' },
    { month: 'Feb 2026', amount: '75000.00' },
  ],
};

describe('ExcelExportButton (exportNetworkData)', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('is an async function', () => {
    expect(typeof exportNetworkData).toBe('function');
  });

  it('calls createWorkbook for comparison export', async () => {
    await exportNetworkData({ type: 'comparison', schoolComparison: mockSchoolComparison });
    expect(createWorkbook).toHaveBeenCalled();
  });

  it('calls downloadWorkbook for comparison export', async () => {
    await exportNetworkData({ type: 'comparison', schoolComparison: mockSchoolComparison });
    expect(downloadWorkbook).toHaveBeenCalled();
  });

  it('shows success toast for comparison export', async () => {
    await exportNetworkData({ type: 'comparison', schoolComparison: mockSchoolComparison });
    expect(toast.success).toHaveBeenCalledWith('School comparison exported successfully');
  });

  it('calls createWorkbook for report export', async () => {
    await exportNetworkData({ type: 'report', aggregatedReport: mockAggregatedReport });
    expect(createWorkbook).toHaveBeenCalled();
  });

  it('calls downloadWorkbook for report export', async () => {
    await exportNetworkData({ type: 'report', aggregatedReport: mockAggregatedReport });
    expect(downloadWorkbook).toHaveBeenCalled();
  });

  it('shows success toast for report export', async () => {
    await exportNetworkData({ type: 'report', aggregatedReport: mockAggregatedReport });
    expect(toast.success).toHaveBeenCalledWith('Aggregated report exported successfully');
  });

  it('shows error toast when no data available', async () => {
    await exportNetworkData({ type: 'comparison' });
    expect(toast.error).toHaveBeenCalledWith('No data available to export');
  });

  it('shows error toast when report type has no data', async () => {
    await exportNetworkData({ type: 'report' });
    expect(toast.error).toHaveBeenCalledWith('No data available to export');
  });

  it('handles download error gracefully', async () => {
    vi.mocked(downloadWorkbook).mockRejectedValueOnce(new Error('Download failed'));
    await exportNetworkData({ type: 'comparison', schoolComparison: mockSchoolComparison });
    expect(toast.error).toHaveBeenCalledWith('Failed to export data. Please try again.');
  });

  it('uses school comparison data to build workbook rows', async () => {
    const mockWorksheet = { columns: [], addRow: vi.fn() };
    const mockWorkbook = {
      addWorksheet: vi.fn(() => mockWorksheet),
    };
    vi.mocked(createWorkbook).mockReturnValueOnce(mockWorkbook as any);

    await exportNetworkData({ type: 'comparison', schoolComparison: mockSchoolComparison });

    expect(mockWorksheet.addRow).toHaveBeenCalled();
  });
});
