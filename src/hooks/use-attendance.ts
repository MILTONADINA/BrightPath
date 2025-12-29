import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { toast } from 'sonner';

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

export function useAttendance(filters?: { classId?: string; date?: string }) {
    const queryClient = useQueryClient();

    // Fetch attendance records
    const query = useQuery({
        queryKey: ['attendance', filters],
        queryFn: async () => {
            const params = new URLSearchParams();
            if (filters?.classId) params.append('class_id', filters.classId);
            if (filters?.date) params.append('date', filters.date);
            const response = await backendApi.get<AttendanceRecord[]>(`/attendance/records?${params.toString()}`);
            return response.data;
        },
    });

    // Create attendance record (session)
    const createMutation = useMutation({
        mutationFn: async (data: CreateAttendanceInput) => {
            const response = await backendApi.post<AttendanceRecord>('/attendance/records', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['attendance'] });
            toast.success('Attendance session created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create attendance session: ${error.message}`);
        },
    });

    // Bulk Upsert Entries
    const bulkUpsertMutation = useMutation({
        mutationFn: async (data: AttendanceEntryInput[]) => {
            const response = await backendApi.post<AttendanceEntry[]>('/attendance/entries/bulk', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['attendance'] });
        },
        onError: (error: Error) => {
            toast.error(`Failed to save attendance entries: ${error.message}`);
        }
    });

    // Update attendance record
    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateAttendanceInput }) => {
            const response = await backendApi.patch<AttendanceRecord>(`/attendance/records/${id}`, data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['attendance'] });
            toast.success('Attendance updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update attendance: ${error.message}`);
        },
    });

    // Delete attendance record
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            await backendApi.delete(`/attendance/records/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['attendance'] });
            toast.success('Attendance session deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete attendance session: ${error.message}`);
        },
    });

    return {
        attendanceRecords: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        error: query.error,
        markAttendance: createMutation.mutateAsync,
        createAttendanceSession: createMutation.mutateAsync,
        updateAttendance: updateMutation.mutate,
        deleteAttendance: deleteMutation.mutateAsync,
        bulkUpsertAttendance: bulkUpsertMutation.mutateAsync,
        isMarking: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}
