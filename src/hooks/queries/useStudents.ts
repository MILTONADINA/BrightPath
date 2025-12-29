/**
 * React Query Hooks for Students
 * 
 * Provides data fetching and mutation hooks for student management
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
    fetchStudents,
    fetchStudentById,
    createStudent,
    updateStudent,
    deleteStudent,
    getStudentStats,
    bulkImportStudents,
    type StudentsListParams,
    type CreateStudentInput,
    type UpdateStudentInput,
} from '@/lib/api/students';

// Query Keys
export const studentKeys = {
    all: ['students'] as const,
    lists: () => [...studentKeys.all, 'list'] as const,
    list: (params: StudentsListParams) => [...studentKeys.lists(), params] as const,
    details: () => [...studentKeys.all, 'detail'] as const,
    detail: (id: string) => [...studentKeys.details(), id] as const,
    stats: (orgId?: string) => [...studentKeys.all, 'stats', orgId] as const,
};

/**
 * Fetch list of students with filters
 */
export function useStudents(params: StudentsListParams = {}) {
    return useQuery({
        queryKey: studentKeys.list(params),
        queryFn: () => fetchStudents(params),
        staleTime: 5 * 60 * 1000, // 5 minutes
    });
}

/**
 * Fetch single student by ID
 */
export function useStudent(id: string | undefined, enabled = true) {
    return useQuery({
        queryKey: studentKeys.detail(id!),
        queryFn: () => fetchStudentById(id!),
        enabled: !!id && enabled,
    });
}

/**
 * Fetch student statistics
 */
export function useStudentStats(organizationId?: string) {
    return useQuery({
        queryKey: studentKeys.stats(organizationId),
        queryFn: () => getStudentStats(organizationId),
        staleTime: 10 * 60 * 1000, // 10 minutes
    });
}

/**
 * Create new student
 */
export function useCreateStudent() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: createStudent,
        onSuccess: () => {
            // Invalidate student lists to refresh data
            queryClient.invalidateQueries({ queryKey: studentKeys.lists() });
            queryClient.invalidateQueries({ queryKey: studentKeys.all });
        },
    });
}

/**
 * Update existing student
 */
export function useUpdateStudent() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: UpdateStudentInput }) =>
            updateStudent(id, data),
        onSuccess: (_, variables) => {
            // Invalidate specific student and lists
            queryClient.invalidateQueries({ queryKey: studentKeys.detail(variables.id) });
            queryClient.invalidateQueries({ queryKey: studentKeys.lists() });
        },
    });
}

/**
 * Delete student (soft delete)
 */
export function useDeleteStudent() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteStudent,
        onSuccess: () => {
            // Invalidate all student queries
            queryClient.invalidateQueries({ queryKey: studentKeys.all });
        },
    });
}

/**
 * Bulk import students
 */
export function useBulkImportStudents() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: bulkImportStudents,
        onSuccess: () => {
            // Invalidate all student queries
            queryClient.invalidateQueries({ queryKey: studentKeys.all });
        },
    });
}

/**
 * Prefetch student details
 * Useful for hover cards or predictive loading
 */
export function usePrefetchStudent() {
    const queryClient = useQueryClient();

    return (id: string) => {
        queryClient.prefetchQuery({
            queryKey: studentKeys.detail(id),
            queryFn: () => fetchStudentById(id),
            staleTime: 5 * 60 * 1000,
        });
    };
}
