import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/api/backend-client";

export interface AttendanceStats {
    present: number;
    absent: number;
    late: number;
    excused: number;
    total: number;
    attendanceRate: number;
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
    return useQuery({
        queryKey: ["attendance_stats", "school", date],
        queryFn: async () => {
            const params = date ? { date } : {};
            const { data } = await backendApi.get<AttendanceStats>(`/attendance/stats/school`, { params });
            return data;
        },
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
