import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/api/backend-client";
import { useHasSchoolWideAttendanceRole } from "@/hooks/useSchoolWideAttendanceAccess";

export interface AttendanceStats {
    present: number;
    absent: number;
    late: number;
    excused: number;
    total: number;
    attendanceRate: number;
}

// The school-wide total answers null when no marked entries exist (INV-TENANCY-020).
export interface SchoolAttendanceStats extends Omit<AttendanceStats, 'attendanceRate'> {
    attendanceRate: number | null;
}

export interface TeacherAttendanceStats {
    totalSessions: number;
    pendingSessions: number;
    markedSessions: number;
    attendanceRate: number;
}

export function useStudentAttendanceStats(studentId: string) {
    return useQuery({
        queryKey: ["attendance_stats", "student", studentId],
        queryFn: async () => {
            if (!studentId) return null;
            const { data } = await backendApi.get<AttendanceStats>(`/attendance/stats/student/${studentId}`);
            return data;
        },
        enabled: !!studentId,
    });
}

export function useClassAttendanceStats(classId: string, date?: string) {
    return useQuery({
        queryKey: ["attendance_stats", "class", classId, date],
        queryFn: async () => {
            if (!classId) return null;
            const params = date ? { date } : {};
            const { data } = await backendApi.get<AttendanceStats>(`/attendance/stats/class/${classId}`, { params });
            return data;
        },
        enabled: !!classId,
    });
}

export function useSchoolAttendanceStats(date?: string) {
    // INV-TENANCY-020: non-leadership roles never issue the school-wide read.
    const hasSchoolWideRole = useHasSchoolWideAttendanceRole();
    return useQuery({
        queryKey: ["attendance_stats", "school", date],
        queryFn: async () => {
            const params = date ? { date } : {};
            const { data } = await backendApi.get<SchoolAttendanceStats>(`/attendance/stats/school`, { params });
            return data;
        },
        enabled: hasSchoolWideRole,
    });
}

export function useTeacherAttendanceStats(teacherId: string) {
    return useQuery({
        queryKey: ["attendance_stats", "teacher", teacherId],
        queryFn: async () => {
            if (!teacherId) return null;
            const { data } = await backendApi.get<TeacherAttendanceStats>(`/attendance/stats/teacher/${teacherId}`);
            return data;
        },
        enabled: !!teacherId,
    });
}

export interface TeacherAssessmentStats {
    totalAssessments: number;
    gradedSubmissions: number;
    ungradedSubmissions: number;
    pendingReview: number;
}

export function useTeacherAssessmentStats(teacherId: string) {
    return useQuery({
        queryKey: ["assessment_stats", "teacher", teacherId],
        queryFn: async () => {
            if (!teacherId) return null;
            const { data } = await backendApi.get<TeacherAssessmentStats>(`/grades/teacher/${teacherId}/assessment-stats`);
            return data;
        },
        enabled: !!teacherId,
    });
}

export interface ClassPerformanceData {
    class_name: string;
    course_name: string;
    average_grade: number;
    trend: 'up' | 'down' | 'stable';
    student_count: number;
}

export function useClassPerformanceOverview(teacherId: string) {
    return useQuery({
        queryKey: ["class_performance", "teacher", teacherId],
        queryFn: async () => {
            if (!teacherId) return [];
            const { data } = await backendApi.get<ClassPerformanceData[]>(`/grades/teacher/${teacherId}/class-performance`);
            return data;
        },
        enabled: !!teacherId,
    });
}

/**
 * Hook for fetching school-wide attendance trends
 * Used by AttendanceReports for 7-day trend visualization
 */
export function useAttendanceTrends(schoolId: string | undefined, days: number = 7) {
    // INV-TENANCY-020: the school trend line is leadership-only.
    const hasSchoolWideRole = useHasSchoolWideAttendanceRole();
    return useQuery({
        queryKey: ["attendance_trends", schoolId, days],
        queryFn: async () => {
            if (!schoolId) return [];
            // Import directly from API to avoid circular dependencies
            const { fetchAttendanceTrends } = await import("@/lib/api/attendance");
            return fetchAttendanceTrends(schoolId, days);
        },
        enabled: !!schoolId && hasSchoolWideRole,
        staleTime: 5 * 60 * 1000, // 5 minutes
    });
}
