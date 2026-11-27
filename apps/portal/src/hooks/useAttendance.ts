import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { trackEvent } from '@/lib/posthog';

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
    classes?: {
        id: string;
        name: string;
    };
    attendance_entries?: AttendanceEntry[];
    created_at: string;
    updated_at: string;
}

export interface CreateAttendanceInput {
    class_id: string;
    date: string;
    entries?: AttendanceEntryInput[];
}

export interface AttendanceEntryInput {
    student_id: string;
    status: 'present' | 'absent' | 'late' | 'excused';
    notes?: string;
    arrival_time?: string;
    attendance_record_id?: string;
}

export type UpdateAttendanceInput = Partial<CreateAttendanceInput>;

export interface AttendancePagination {
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
}

export interface AttendanceSendOptions {
    idempotencyKey?: string;
}

/** Posts an attendance write, sending the register idempotency key when given. */
function postAttendance<T>(url: string, body: unknown, idempotencyKey?: string) {
    return idempotencyKey
        ? backendApi.post<T>(url, body, { headers: { 'idempotency-key': idempotencyKey } })
        : backendApi.post<T>(url, body);
}

export function useAttendance(
    filters?: { classId?: string; date?: string; startDate?: string; endDate?: string; page?: number; limit?: number },
    options?: { enabled?: boolean },
) {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const query = useQuery({
        queryKey: ['attendance', filters],
        queryFn: async () => {
            const params = new URLSearchParams();
            // class_id is @IsUUID() on the backend — only send a valid UUID to avoid a 400.
            if (filters?.classId && UUID_RE.test(filters.classId)) params.append('class_id', filters.classId);
            if (filters?.date) params.append('date', filters.date);
            if (filters?.startDate) params.append('startDate', filters.startDate);
            if (filters?.endDate) params.append('endDate', filters.endDate);
            if (filters?.page) params.append('page', String(filters.page));
            if (filters?.limit) params.append('limit', String(filters.limit));
            const response = await backendApi.get<AttendanceRecord[] | { data: AttendanceRecord[]; meta?: AttendancePagination }>(`/attendance/records?${params.toString()}`);
            // Endpoint is paginated → backendApi unwraps {success,data}; the inner data is {data,meta}.
            const body = response.data as AttendanceRecord[] | { data?: AttendanceRecord[]; meta?: AttendancePagination };
            const records = Array.isArray(body) ? body : (body?.data ?? []);
            return {
                records,
                // FR-005: only a real rows array proves the page; a drifted
                // envelope is not an empty page.
                complete: Array.isArray(body) || Array.isArray(body?.data),
                pagination: Array.isArray(body) || !body?.meta
                    ? { total: records.length, page: filters?.page ?? 1, limit: filters?.limit ?? 25, hasMore: false }
                    : body.meta,
            };
        },
        enabled: options?.enabled ?? true,
    });

    const createMutation = useMutation({
        mutationFn: async ({ data, idempotencyKey }: { data: CreateAttendanceInput; idempotencyKey?: string }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "attendance_records");

            // The backend CreateAttendanceRecordDto only whitelists record-level fields
            // (class_id, date, term_id, subject_id, notes). The global ValidationPipe runs
            // with forbidNonWhitelisted, so forwarding `entries` would 400 the whole save.
            // Entries are persisted separately via bulkUpsertAttendance → /attendance/entries/bulk.
            const { entries: _entries, ...recordBody } = data;
            const response = await postAttendance<AttendanceRecord>('/attendance/records', recordBody, idempotencyKey);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "attendance.created",
                entityType: "attendance_record",
                entityId: response.data.id,
                details: { classId: data.class_id, date: data.date },
            });

            return response.data;
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['attendance'] });
            toast.success('Attendance session created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create attendance session: ${error.message}`);
        },
    });

    const bulkUpsertMutation = useMutation({
        mutationFn: async ({ data, idempotencyKey }: { data: AttendanceEntryInput[]; idempotencyKey?: string }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "attendance_entries");

            const response = await postAttendance<AttendanceEntry[]>('/attendance/entries/bulk', data, idempotencyKey);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "attendance.bulk_upsert",
                entityType: "attendance_entries",
                details: { count: data.length },
            });

            return response.data;
        },
        onSuccess: (_result, { data }) => {
            void queryClient.invalidateQueries({ queryKey: ['attendance'] });
            // SG-8 product funnel: attendance was marked (bulk entry path).
            trackEvent('attendance_marked', {
                class_id: data[0]?.attendance_record_id ?? null,
                student_count: data.length,
                status: 'bulk',
            });
        },
        onError: (error: Error) => {
            toast.error(`Failed to save attendance entries: ${error.message}`);
        }
    });

    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateAttendanceInput }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "attendance_records", id);

            const response = await backendApi.patch<AttendanceRecord>(`/attendance/records/${id}`, data);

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
            void queryClient.invalidateQueries({ queryKey: ['attendance'] });
            toast.success('Attendance updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update attendance: ${error.message}`);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "attendance_records", id);

            await backendApi.delete(`/attendance/records/${id}`);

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
            void queryClient.invalidateQueries({ queryKey: ['attendance'] });
            toast.success('Attendance session deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete attendance session: ${error.message}`);
        },
    });

    // Public signatures stay flat; the optional idempotency key rides alongside.
    const createAttendance = (data: CreateAttendanceInput, options?: AttendanceSendOptions) =>
        createMutation.mutateAsync({ data, idempotencyKey: options?.idempotencyKey });
    const bulkUpsertEntries = (data: AttendanceEntryInput[], options?: AttendanceSendOptions) =>
        bulkUpsertMutation.mutateAsync({ data, idempotencyKey: options?.idempotencyKey });

    return {
        attendanceRecords: query.data?.records ?? [],
        pagination: query.data?.pagination ?? { total: 0, page: filters?.page ?? 1, limit: filters?.limit ?? 25, hasMore: false },
        isLoading: query.isLoading,
        isPending: query.isPending,
        listComplete: query.data?.complete ?? null,
        error: query.error,
        refetch: query.refetch,
        markAttendance: createAttendance,
        createAttendanceSession: createAttendance,
        updateAttendance: updateMutation.mutate,
        deleteAttendance: deleteMutation.mutateAsync,
        bulkUpsertAttendance: bulkUpsertEntries,
        isMarking: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}
