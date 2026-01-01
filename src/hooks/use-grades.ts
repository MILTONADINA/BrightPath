import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { toast } from 'sonner';

export interface Grade {
    id: string;
    tenant_id: string;
    student_id: string;
    subject_id: string;
    class_id?: string;
    academic_year_id?: string;
    term_id?: string;
    assessment_type: 'homework' | 'quiz' | 'test' | 'exam' | 'project' | 'participation' | 'midterm' | 'final';
    assessment_name: string;
    score: number;
    max_score: number;
    weight: number;
    grade_letter?: string;
    remarks?: string;
    status: 'draft' | 'published' | 'verified';
    entered_by?: string;
    verified_by?: string;
    date_assessed?: string;
    created_at: string;
    updated_at: string;
}

export interface CreateGradeInput {
    student_id: string;
    subject_id: string;
    class_id?: string;
    academic_year_id?: string;
    term_id?: string;
    assessment_type: Grade['assessment_type'];
    assessment_name: string;
    score: number;
    max_score?: number;
    weight?: number;
    grade_letter?: string;
    remarks?: string;
    date_assessed?: string;
}

export interface StudentAverage {
    average: number;
    totalWeight: number;
    letterGrade: string;
}

export function useGrades(filters?: {
    studentId?: string;
    subjectId?: string;
    classId?: string;
    academicYearId?: string;
    termId?: string;
}) {
    const params = new URLSearchParams();
    if (filters?.studentId) params.append('studentId', filters.studentId);
    if (filters?.subjectId) params.append('subjectId', filters.subjectId);
    if (filters?.classId) params.append('classId', filters.classId);
    if (filters?.academicYearId) params.append('academicYearId', filters.academicYearId);
    if (filters?.termId) params.append('termId', filters.termId);

    return useQuery({
        queryKey: ['grades', filters],
        queryFn: async () => {
            const response = await api.get<Grade[]>(`/grades?${params.toString()}`);
            return response.data;
        },
    });
}

export function useGradesByStudent(studentId: string, termId?: string) {
    return useQuery({
        queryKey: ['grades', 'student', studentId, termId],
        queryFn: async () => {
            const params = termId ? `?termId=${termId}` : '';
            const response = await api.get<Grade[]>(`/grades/student/${studentId}${params}`);
            return response.data;
        },
        enabled: !!studentId,
    });
}

export function useStudentAverage(studentId: string, subjectId: string, termId: string) {
    return useQuery({
        queryKey: ['grades', 'average', studentId, subjectId, termId],
        queryFn: async () => {
            const response = await api.get<StudentAverage>(
                `/grades/average/${studentId}/${subjectId}/${termId}`
            );
            return response.data;
        },
        enabled: !!studentId && !!subjectId && !!termId,
    });
}

export function useCreateGrade() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: CreateGradeInput) => {
            const response = await api.post<Grade>('/grades', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['grades'] });
            toast.success('Grade created successfully');
        },
        onError: (error: unknown) => {
            const err = error as { response?: { data?: { message?: string } } };
            toast.error(err.response?.data?.message || 'Failed to create grade');
        },
    });
}

export function useCreateBulkGrades() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (grades: CreateGradeInput[]) => {
            const response = await api.post('/grades/bulk', grades);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['grades'] });
            toast.success('Grades imported successfully');
        },
        onError: (error: unknown) => {
            const err = error as { response?: { data?: { message?: string } } };
            toast.error(err.response?.data?.message || 'Failed to import grades');
        },
    });
}

export function useUpdateGrade() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<CreateGradeInput> }) => {
            const response = await api.patch<Grade>(`/grades/${id}`, data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['grades'] });
            toast.success('Grade updated successfully');
        },
        onError: (error: unknown) => {
            const err = error as { response?: { data?: { message?: string } } };
            toast.error(err.response?.data?.message || 'Failed to update grade');
        },
    });
}

export function usePublishGrade() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string) => {
            const response = await api.post<Grade>(`/grades/${id}/publish`);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['grades'] });
            toast.success('Grade published successfully');
        },
        onError: (error: unknown) => {
            const err = error as { response?: { data?: { message?: string } } };
            toast.error(err.response?.data?.message || 'Failed to publish grade');
        },
    });
}

export function usePublishBulkGrades() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (ids: string[]) => {
            const response = await api.post('/grades/publish-bulk', ids);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['grades'] });
            toast.success('Grades published successfully');
        },
        onError: (error: unknown) => {
            const err = error as { response?: { data?: { message?: string } } };
            toast.error(err.response?.data?.message || 'Failed to publish grades');
        },
    });
}

export function useDeleteGrade() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string) => {
            await api.delete(`/grades/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['grades'] });
            toast.success('Grade deleted successfully');
        },
        onError: (error: unknown) => {
            const err = error as { response?: { data?: { message?: string } } };
            toast.error(err.response?.data?.message || 'Failed to delete grade');
        },
    });
}
