/**
 * INV-TRUTH-002 — the exported workbook outlives the screen: it gets mailed to
 * boards and funders. An unmeasured metric must reach the cell as
 * "Not measured", and must never be folded into a summary average as a zero.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

const sheets: Record<string, Record<string, unknown>[]> = {};

vi.mock('@/lib/excel-utils', () => ({
  createWorkbook: vi.fn(() => ({
    addWorksheet: (name: string) => {
      sheets[name] = [];
      return {
        columns: [],
        addRow: (row: Record<string, unknown>) => sheets[name].push(row),
      };
    },
  })),
  downloadWorkbook: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (value: unknown, currency = 'KES') =>
    `${currency} ${String(value).replace(/\.00$/, '')}`,
}));

vi.mock('date-fns', () => ({ format: vi.fn(() => '2026-01-01_120000') }));
vi.mock('@/hooks/useNetworkAnalyticsPage', () => ({}));

import { exportNetworkData } from '@/components/owner/ExcelExportButton';

/** What the API layer yields from the live school-comparison endpoint. */
const unmeasuredRows = [
  {
    school_id: 's1',
    school_name: 'Sunrise Academy',
    student_count: 412,
    staff_count: 37,
    total_revenue: null,
    currency: null,
    collection_rate: null,
    attendance_rate: null,
    avg_gpa: null,
    active_plan: 'Pro',
  },
  {
    school_id: 's2',
    school_name: 'Lakeview High',
    student_count: 268,
    staff_count: 22,
    total_revenue: null,
    currency: null,
    collection_rate: null,
    attendance_rate: null,
    avg_gpa: null,
    active_plan: null,
  },
];

describe('network comparison export — unmeasured metrics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(sheets)) delete sheets[key];
  });

  it('writes "Not measured" rather than a fabricated zero in every cell', async () => {
    await exportNetworkData({ type: 'comparison', schoolComparison: unmeasuredRows });

    const rows = sheets['School Comparison'];
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row['Total Revenue']).toBe('Not measured');
      expect(row['Collection Rate (%)']).toBe('Not measured');
      expect(row['Attendance Rate (%)']).toBe('Not measured');
      expect(row['Average GPA']).toBe('Not measured');
    }
    // The genuinely counted columns are untouched.
    expect(rows[0].Students).toBe(412);
    expect(rows[1].Staff).toBe(22);
  });

  it('does not average unmeasured metrics into the summary sheet', async () => {
    await exportNetworkData({ type: 'comparison', schoolComparison: unmeasuredRows });

    const summary = Object.fromEntries(
      sheets.Summary.map((r) => [r.Metric as string, r.Value])
    );
    expect(summary['Total Revenue']).toBe('Not measured');
    expect(summary['Average Collection Rate']).toBe('Not measured');
    expect(summary['Average Attendance Rate']).toBe('Not measured');
    expect(summary['Average GPA']).toBe('Not measured');
    // Counts are real measurements and must still be totalled.
    expect(summary['Total Students']).toBe('680');
  });

  it('exports the figures the server did measure, in their own currency', async () => {
    await exportNetworkData({
      type: 'comparison',
      schoolComparison: [
        { ...unmeasuredRows[0], total_revenue: '1000000.00', currency: 'NGN', collection_rate: 90, attendance_rate: 95, avg_gpa: 3.2 },
        { ...unmeasuredRows[1], total_revenue: '500000.00', currency: 'NGN', collection_rate: 70, attendance_rate: 85, avg_gpa: 2.8 },
      ],
    });

    const summary = Object.fromEntries(
      sheets.Summary.map((r) => [r.Metric as string, r.Value])
    );
    expect(summary['Total Revenue']).toBe('NGN 1500000');
    expect(summary['Average Collection Rate']).toBe('80.0%');
    expect(sheets['School Comparison'][0]['Average GPA']).toBe('3.20');
  });

  it('marks an aggregated report average that was never computed', async () => {
    await exportNetworkData({
      type: 'report',
      aggregatedReport: {
        total_schools: 4,
        total_students: 1600,
        total_staff: 120,
        total_revenue: '8400000.00',
        avg_collection_rate: 71.5,
        currency: 'TZS',
        avg_attendance_rate: null,
        avg_gpa: null,
        enrollment_trend: [],
        revenue_trend: [],
      },
    });

    const summary = Object.fromEntries(
      sheets.Summary.map((r) => [r.Metric as string, r.Value])
    );
    expect(summary['Average Attendance Rate']).toBe('Not measured');
    expect(summary['Average GPA']).toBe('Not measured');
    expect(summary['Total Revenue']).toBe('TZS 8400000');
  });
});
