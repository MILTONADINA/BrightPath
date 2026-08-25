import { backendApi } from '../backendApi';

export interface AdvancedAnalyticsData {
  enrollment_trends: Array<{ month: string; count: number }>;
  revenue_trends: Array<{ month: string; revenue: number }>;
  performance_metrics: {
    avg_attendance: number;
    avg_grade: number;
    collection_rate: number;
  };
  top_performers: Array<{ id: string; name: string; score: number }>;
}

export async function fetchAdvancedAnalytics(): Promise<AdvancedAnalyticsData> {
  const { data } = await backendApi.get<AdvancedAnalyticsData>('/analytics/advanced/overview');
  return data;
}

export interface DashboardOverview {
  total_students: number;
  total_staff: number;
  total_classes: number;
  attendance_rate: number;
  collection_rate: number;
  pending_enrollments: number;
  recent_activity: Array<{ type: string; description: string; timestamp: string }>;
}

export interface AlertItem {
  id: string;
  type: 'warning' | 'error' | 'info';
  title: string;
  message: string;
  priority: 'low' | 'medium' | 'high';
  created_at: string;
  dismissed: boolean;
}

export interface PolicyTemplate {
  id: string;
  name: string;
  description?: string;
  category: string;
  content: Record<string, unknown>;
  is_default: boolean;
}

export async function fetchDashboardOverview(): Promise<DashboardOverview> {
  const { data } = await backendApi.get<Record<string, unknown>>('/analytics/dashboard/stats');
  const dashboard = (data ?? {}) as Record<string, unknown>;
  const numberOrZero = (value: unknown): number => Number(value) || 0;
  return {
    total_students: numberOrZero(dashboard.totalStudents),
    total_staff: numberOrZero(dashboard.totalStaff),
    total_classes: numberOrZero(dashboard.totalClasses),
    attendance_rate: numberOrZero(dashboard.attendanceRate),
    collection_rate: numberOrZero(dashboard.collectionRate),
    pending_enrollments: numberOrZero(dashboard.pendingInvites),
    recent_activity: Array.isArray(dashboard.recent_activity)
      ? (dashboard.recent_activity as DashboardOverview['recent_activity'])
      : [],
  };
}

export async function fetchRecentAlerts(limit = 10): Promise<AlertItem[]> {
  const { data } = await backendApi.get<AlertItem[]>('/analytics/alerts/recent', {
    params: { limit },
  });
  return data;
}

export async function fetchPolicyTemplates(category?: string): Promise<PolicyTemplate[]> {
  const { data } = await backendApi.get<PolicyTemplate[]>('/analytics/policy-templates', {
    params: category ? { category } : undefined,
  });
  return data;
}

export interface AnalyticsOverviewData {
  totalStudents: number;
  attendanceRate: number;
  averageGPA: number;
  collectionRate: number;
  changeStudents: string;
  changeAttendance: string;
  changeGPA: string;
  changeCollection: string;
}

export async function fetchAnalyticsOverview(): Promise<AnalyticsOverviewData> {
  const { data } = await backendApi.get<{
    overview: {
      totalStudents: number;
      attendanceRate: number;
      averageGPA: number;
      collectionRate: number;
    };
  }>('/analytics/advanced/overview');
  const overview = data.overview;
  return {
    totalStudents: overview.totalStudents,
    attendanceRate: overview.attendanceRate,
    averageGPA: overview.averageGPA,
    collectionRate: overview.collectionRate,
    changeStudents: '—',
    changeAttendance: '—',
    changeGPA: '—',
    changeCollection: '—',
  };
}

export async function fetchStudentPerformanceChartData(params?: {
  classId?: string;
  subjectId?: string;
}): Promise<unknown[]> {
  const { data } = await backendApi.get('/analytics/charts/student-performance', { params });
  return data;
}

export async function fetchFinancialChartData(): Promise<unknown[]> {
  const { data } = await backendApi.get('/analytics/finance/trends');
  return data;
}

export async function fetchAttendanceChartData(): Promise<unknown[]> {
  const { data } = await backendApi.get('/analytics/attendance/by-class');
  return data;
}

export async function fetchEnrollmentChartData(): Promise<unknown[]> {
  const { data } = await backendApi.get('/analytics/charts/enrollment');
  return data;
}
