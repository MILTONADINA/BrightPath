import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { useHasSchoolWideAttendanceRole } from '@/hooks/useSchoolWideAttendanceAccess';
import type { AttendanceSummary } from '@/types/analytics';

export const EMPTY_ATTENDANCE_SUMMARY: AttendanceSummary = {
  totalStudents: 0,
  overallAttendanceRate: 0,
  attendanceRateDelta: 0,
  absentToday: 0,
  lateArrivals: 0,
  lateArrivalsDelta: 0,
  chronicAbsence: 0,
  weeklyTrend: [],
};

/**
 * Real tenant attendance summary (overall rate, absent-today, late arrivals,
 * chronic absence, weekly trend) for the Attendance Analytics surface.
 * Backed by GET /analytics/attendance/summary (tenant resolved from JWT).
 */
export function useAttendanceSummary() {
  const { profile } = useAuth();
  // School-wide figures: other roles never issue the request (INV-TENANCY-020).
  const hasSchoolWideRole = useHasSchoolWideAttendanceRole();

  return useQuery<AttendanceSummary>({
    queryKey: ['attendance-summary', profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return EMPTY_ATTENDANCE_SUMMARY;
      const response = await backendApi.get('/analytics/attendance/summary');
      return response.data as AttendanceSummary;
    },
    enabled: !!profile?.tenant_id && hasSchoolWideRole,
  });
}
