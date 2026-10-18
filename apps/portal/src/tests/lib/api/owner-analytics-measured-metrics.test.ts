/**
 * INV-TRUTH-002 — the owner analytics endpoints emit literal placeholders for
 * metrics nothing computes. They must reach the UI as "not measured" (null),
 * never as a legitimate-looking zero.
 *
 * The payloads below are the REAL wire shapes:
 *   - school-comparison: backend/src/owner/owner-analytics.service.ts emits
 *     total_revenue: 0, collection_rate: 0, attendance_rate: 0, avg_gpa: 0 for
 *     every school, beside genuinely counted student_count/staff_count.
 *   - aggregated-report: backend/src/owner/owner-aggregated-report.service.ts
 *     emits avg_attendance_rate: 0 and avg_gpa: 0 the same way.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  normalizeAggregatedReport,
  normalizeSchoolComparison,
} from '@/lib/api/owner/analytics-measured-metrics';
import {
  fetchSchoolComparison,
  fetchAggregatedReport,
} from '@/lib/api/owner/analytics-and-principals';
import { fetchNetworkDashboardStats } from '@/lib/api/owner/management';

const mockGet = vi.mocked(backendApi.get);

/** Exactly what the live endpoint returns for a healthy, populated network. */
const LIVE_COMPARISON_ROW = {
  school_id: 'sch-1',
  school_name: 'Sunrise Academy',
  student_count: 412,
  staff_count: 37,
  total_revenue: 0,
  collection_rate: 0,
  attendance_rate: 0,
  avg_gpa: 0,
  active_plan: null,
};

describe('school comparison — placeholders are not measurements', () => {
  beforeEach(() => vi.clearAllMocks());

  it('maps every uncomputed metric to null while keeping the real counts', () => {
    const [row] = normalizeSchoolComparison([LIVE_COMPARISON_ROW]);

    expect(row.student_count).toBe(412);
    expect(row.staff_count).toBe(37);
    expect(row.total_revenue).toBeNull();
    expect(row.collection_rate).toBeNull();
    expect(row.attendance_rate).toBeNull();
    expect(row.avg_gpa).toBeNull();
    // The zeros must not survive anywhere on the row.
    expect(row.total_revenue).not.toBe(0);
    expect(row.collection_rate).not.toBe(0);
  });

  it('publishes a metric the server declares measured', () => {
    const [row] = normalizeSchoolComparison([
      {
        ...LIVE_COMPARISON_ROW,
        total_revenue: '1250000.00',
        collection_rate: 88,
        attendance_rate: 94,
        avg_gpa: 3.4,
        currency: 'ngn',
        measured_metrics: [
          'total_revenue',
          'collection_rate',
          'attendance_rate',
          'avg_gpa',
        ],
      },
    ]);

    expect(row.total_revenue).toBe('1250000.00');
    expect(row.collection_rate).toBe(88);
    expect(row.attendance_rate).toBe(94);
    expect(row.avg_gpa).toBe(3.4);
    // Never a hardcoded "KES" for a 54-country product.
    expect(row.currency).toBe('NGN');
  });

  it('keeps money unmeasured when the server states no denomination', () => {
    const [row] = normalizeSchoolComparison([
      {
        ...LIVE_COMPARISON_ROW,
        total_revenue: '900000.00',
        measured_metrics: ['total_revenue'],
      },
    ]);

    expect(row.total_revenue).toBeNull();
    expect(row.currency).toBeNull();
  });

  it('fetchSchoolComparison normalizes the live payload', async () => {
    mockGet.mockResolvedValue({ data: [LIVE_COMPARISON_ROW] });

    const rows = await fetchSchoolComparison({
      start: '2026-01-01',
      end: '2026-03-31',
    });

    expect(mockGet).toHaveBeenCalledWith('/owner/analytics/school-comparison', {
      params: { start: '2026-01-01', end: '2026-03-31' },
    });
    expect(rows[0].student_count).toBe(412);
    expect(rows[0].collection_rate).toBeNull();
    expect(rows[0].attendance_rate).toBeNull();
    expect(rows[0].total_revenue).toBeNull();
    expect(rows[0].avg_gpa).toBeNull();
  });
});

describe('aggregated report — placeholders are not measurements', () => {
  beforeEach(() => vi.clearAllMocks());

  const LIVE_REPORT = {
    total_schools: 4,
    total_students: 1600,
    total_staff: 120,
    total_revenue: '8400000.00',
    avg_collection_rate: 71.5,
    avg_attendance_rate: 0,
    avg_gpa: 0,
    enrollment_trend: [{ month: '2026-01', count: 40 }],
    revenue_trend: [{ month: '2026-01', amount: '900000.00' }],
  };

  it('nulls the hardcoded averages and preserves the aggregated ones', () => {
    const report = normalizeAggregatedReport(LIVE_REPORT);

    expect(report.total_revenue).toBe('8400000.00');
    expect(report.avg_collection_rate).toBe(71.5);
    expect(report.avg_attendance_rate).toBeNull();
    expect(report.avg_gpa).toBeNull();
    expect(report.enrollment_trend).toEqual([{ month: '2026-01', count: 40 }]);
  });

  it('fetchAggregatedReport normalizes the live payload', async () => {
    mockGet.mockResolvedValue({ data: LIVE_REPORT });

    const report = await fetchAggregatedReport({
      start: '2026-01-01',
      end: '2026-03-31',
    });

    expect(report.total_students).toBe(1600);
    expect(report.avg_attendance_rate).toBeNull();
    expect(report.avg_gpa).toBeNull();
  });

  it('never invents a GPA on the composed fallback path', async () => {
    mockGet
      .mockRejectedValueOnce(new Error('aggregated-report down'))
      .mockResolvedValueOnce({
        data: {
          attendance_rate: 91,
          collection_rate: 64,
          total_revenue: '500000.00',
          total_invoiced: '780000.00',
          currency: 'TZS',
        },
      })
      .mockResolvedValueOnce({
        data: { totalSchools: 3, totalStudents: 300, totalStaff: 30 },
      });

    const report = await fetchAggregatedReport({
      start: '2026-01-01',
      end: '2026-03-31',
    });

    expect(report.total_schools).toBe(3);
    expect(report.avg_attendance_rate).toBe(91);
    expect(report.avg_gpa).toBeNull();
    expect(report.currency).toBe('TZS');
  });
});

describe('composed network dashboard stats — no stand-in constants', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reports the measured figures and marks the rest not measured', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: { totalSchools: 5, totalStudents: 500, totalStaff: 50 },
      })
      .mockResolvedValueOnce({
        data: {
          attendance_rate: 95,
          collection_rate: 80,
          total_revenue: '100000.00',
          total_invoiced: '120000.00',
          currency: 'KES',
        },
      });

    const stats = await fetchNetworkDashboardStats();

    expect(stats.total_schools).toBe(5);
    expect(stats.collection_rate).toBe(80);
    // The school count is not a subscription count, and "0 enrolments" was
    // never observed — neither may be handed on as a measurement.
    expect(stats.active_subscriptions).toBeNull();
    expect(stats.schools_by_status).toBeNull();
    expect(stats.recent_enrollments).toBeNull();
    expect(stats.monthly_revenue_trend).toBeNull();
  });
});
