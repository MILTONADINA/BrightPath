/**
 * Analytics chart-data fetchers that back the portal Analytics dashboard
 * recharts components. Each maps to a /analytics/charts/* backend endpoint
 * whose tenant is resolved from the caller's JWT (never the client).
 */
import { backendApi } from '../backendApi';

export interface GradeDistributionPoint {
  grade: string;
  count: number;
}

/**
 * Letter-grade distribution for the tenant, shaped for the bar chart.
 * Returns [] when the tenant has no grades recorded.
 */
export async function fetchGradeDistributionChartData(params?: {
  classId?: string;
  subjectId?: string;
}): Promise<GradeDistributionPoint[]> {
  const { data } = await backendApi.get('/analytics/charts/grade-distribution', {
    params,
  });
  return (data ?? []) as GradeDistributionPoint[];
}

export interface CoursePerformanceItem {
  name: string;
  average: number;
  trend: 'up' | 'down' | 'stable';
}

/**
 * Per-subject average plus a period-over-period trend for the tenant, shaped
 * for the Course Performance card. Returns [] when no grades are recorded.
 */
export async function fetchCoursePerformanceData(params?: {
  classId?: string;
  subjectId?: string;
}): Promise<CoursePerformanceItem[]> {
  const { data } = await backendApi.get('/analytics/charts/course-performance', {
    params,
  });
  return Array.isArray(data) ? (data as CoursePerformanceItem[]) : [];
}

export interface AttendanceBreakdownSlice {
  status: string;
  label: string;
  count: number;
  /** Share of all recorded attendance entries, 0–100. */
  percentage: number;
}

export interface AttendanceBreakdown {
  total: number;
  slices: AttendanceBreakdownSlice[];
}

/**
 * Present/absent/late attendance breakdown for the tenant, shaped for the
 * Attendance Breakdown card. Returns an empty breakdown when no attendance
 * has been recorded.
 */
export async function fetchAttendanceBreakdown(): Promise<AttendanceBreakdown> {
  const { data } = await backendApi.get('/analytics/charts/attendance-breakdown');
  return (data ?? { total: 0, slices: [] }) as AttendanceBreakdown;
}
