/**
 * React Query Hooks for Attendance Management
 *
 * Uses backend API for data operations (consistent with use-attendance.ts pattern)
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useHasSchoolWideAttendanceRole } from '@/hooks/useSchoolWideAttendanceAccess';
import { backendApi } from '@/lib/backend-api';
import { fetchAllNumberedRows } from '@/lib/api/pagination';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

// ============================================================================
// TYPES
// ============================================================================

export interface AttendanceEntry {
    id: string;
    student_id: string;
    attendance_record_id: string;
    status: 'present' | 'absent' | 'late' | 'excused';
    notes?: string;
    arrival_time?: string;
}

export interface AttendanceRecord {
    id: string;
    class_id: string;
    date: string;
    classes?: { id: string; name: string };
    attendance_entries?: AttendanceEntry[];
    created_at: string;
    updated_at: string;
}

export interface MarkAttendanceInput {
    class_id: string;
    date: string;
    entries: {
        student_id: string;
        status: 'present' | 'absent' | 'late' | 'excused';
        notes?: string;
        arrival_time?: string;
    }[];
}

export interface AttendanceStats {
    present: number;
    absent: number;
    late: number;
    excused: number;
    total: number;
    attendanceRate: number;
}

// Query Keys
export const attendanceKeys = {
    all: ['attendance'] as const,
    records: (filters?: { classId?: string; date?: string }) =>
        [...attendanceKeys.all, 'records', filters] as const,
    stats: () => [...attendanceKeys.all, 'stats'] as const,
    studentStats: (studentId: string) =>
        [...attendanceKeys.stats(), 'student', studentId] as const,
    classStats: (classId: string, date?: string) =>
        [...attendanceKeys.stats(), 'class', classId, date] as const,
    schoolStats: (date?: string) =>
        [...attendanceKeys.stats(), 'school', date] as const,
};

// ============================================================================
// QUERIES
// ============================================================================

export function useAttendanceRecords(filters?: { classId?: string; date?: string }) {
    return useQuery({
        queryKey: attendanceKeys.records(filters),
        queryFn: async () => {
            return fetchAttendanceRecordRows(filters);
        },
    });
}

export function fetchAttendanceRecordRows(
    filters?: { classId?: string; date?: string }
): Promise<AttendanceRecord[]> {
    return fetchAllNumberedRows<AttendanceRecord>(
        (page) => backendApi.get<AttendanceRecord[]>('/attendance/records', {
            params: {
                ...(filters?.classId ? { class_id: filters.classId } : {}),
                ...(filters?.date ? { date: filters.date } : {}),
                page,
                limit: 100,
            },
        }),
        { maxRows: 10_000, resource: 'Attendance records' }
    );
}

export function useStudentAttendanceStats(studentId: string) {
    return useQuery({
        queryKey: attendanceKeys.studentStats(studentId),
        queryFn: async () => {
            const { data } = await backendApi.get<AttendanceStats>(
                `/attendance/stats/student/${studentId}`
            );
            return data;
        },
        enabled: !!studentId,
    });
}

export function useClassAttendanceStats(classId: string, date?: string) {
    return useQuery({
        queryKey: attendanceKeys.classStats(classId, date),
        queryFn: async () => {
            const params = date ? { date } : {};
            const { data } = await backendApi.get<AttendanceStats>(
                `/attendance/stats/class/${classId}`,
                { params }
            );
            return data;
        },
        enabled: !!classId,
    });
}

export function useSchoolAttendanceStats(date?: string) {
    // INV-TENANCY-020: the school total is leadership-only; other roles never issue the read.
    const hasSchoolWideRole = useHasSchoolWideAttendanceRole();
    return useQuery({
        queryKey: attendanceKeys.schoolStats(date),
        queryFn: async () => {
            const params = date ? { date } : {};
            const { data } = await backendApi.get<Omit<AttendanceStats, 'attendanceRate'> & { attendanceRate: number | null }>(
                `/attendance/stats/school`,
                { params }
            );
            return data;
        },
        enabled: hasSchoolWideRole,
    });
}

// ============================================================================
// MUTATIONS
// ============================================================================

export function useCreateAttendance() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: MarkAttendanceInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            // Authorization check
            await requirePermission(profile.id, "create", "attendance");

            const response = await backendApi.post<AttendanceRecord>(
                '/attendance/records',
                input
            );

            // Audit log
            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "attendance.marked",
                entityType: "attendance_record",
                entityId: response.data?.id,
                details: { classId: input.class_id, date: input.date, entriesCount: input.entries.length },
            });

            return response.data;
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: attendanceKeys.all });
            toast.success('Attendance marked successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to mark attendance: ${error.message}`);
        },
    });
}

export function useBulkUpsertAttendance() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (entries: Omit<AttendanceEntry, 'id'>[]) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            // Authorization check
            await requirePermission(profile.id, "update", "attendance");

            const response = await backendApi.post<AttendanceEntry[]>(
                '/attendance/entries/bulk',
                entries
            );

            // Audit log
            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "attendance.bulk_updated",
                entityType: "attendance_entry",
                details: { entriesCount: entries.length },
            });

            return response.data;
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: attendanceKeys.all });
            toast.success('Attendance entries saved');
        },
        onError: (error: Error) => {
            toast.error(`Failed to save attendance: ${error.message}`);
        },
    });
}

export function useUpdateAttendance() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<AttendanceRecord> }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            // Authorization check
            await requirePermission(profile.id, "update", "attendance", id);

            const response = await backendApi.patch<AttendanceRecord>(
                `/attendance/records/${id}`,
                data
            );

            // Audit log
            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "attendance.updated",
                entityType: "attendance_record",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return response.data;
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: attendanceKeys.all });
            toast.success('Attendance updated');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update attendance: ${error.message}`);
        },
    });
}

export function useDeleteAttendance() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            // Authorization check
            await requirePermission(profile.id, "delete", "attendance", id);

            await backendApi.delete(`/attendance/records/${id}`);

            // Audit log
            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "attendance.deleted",
                entityType: "attendance_record",
                entityId: id,
                details: { deleted: true },
            });
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: attendanceKeys.all });
            toast.success('Attendance deleted');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete attendance: ${error.message}`);
        },
    });
}
