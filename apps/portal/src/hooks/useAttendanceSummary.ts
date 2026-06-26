import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";
import { prodConsole } from "@/lib/production-logger";
import type { AttendanceSummary } from "@/types/analytics";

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

  return useQuery<AttendanceSummary>({
    queryKey: ["attendance-summary", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return EMPTY_ATTENDANCE_SUMMARY;
      try {
        const response = await backendApi.get("/analytics/attendance/summary");
        return (response.data as AttendanceSummary) ?? EMPTY_ATTENDANCE_SUMMARY;
      } catch (error) {
        prodConsole.error("Failed to fetch attendance summary:", error);
        return EMPTY_ATTENDANCE_SUMMARY;
      }
    },
    enabled: !!profile?.tenant_id,
  });
}
