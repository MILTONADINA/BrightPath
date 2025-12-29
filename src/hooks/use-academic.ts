import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { toast } from 'sonner';

export interface AcademicYear {
    id: string;
    name: string;
    start_date: string;
    end_date: string;
    is_current: boolean;
    created_at: string;
    updated_at: string;
}

export interface Term {
    id: string;
    name: string;
    academic_year_id: string;
    start_date: string;
    end_date: string;
    is_current: boolean;
    created_at: string;
    updated_at: string;
}

export interface CreateAcademicYearInput {
    name: string;
    start_date: string;
    end_date: string;
    is_current?: boolean;
}

export interface CreateTermInput {
    name: string;
    academic_year_id: string;
    start_date: string;
    end_date: string;
    is_current?: boolean;
}

// Academic Years Hook
export function useAcademicYears() {
    const queryClient = useQueryClient();

    const query = useQuery({
        queryKey: ['academic-years'],
        queryFn: async () => {
            const response = await backendApi.get<AcademicYear[]>('/academic/years');
            return response.data;
        },
    });

    const createMutation = useMutation({
        mutationFn: async (data: CreateAcademicYearInput) => {
            const response = await backendApi.post<AcademicYear>('/academic/years', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['academic-years'] });
            toast.success('Academic year created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create academic year: ${error.message}`);
        },
    });

    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<CreateAcademicYearInput> }) => {
            const response = await backendApi.patch<AcademicYear>(`/academic/years/${id}`, data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['academic-years'] });
            toast.success('Academic year updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update academic year: ${error.message}`);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            await backendApi.delete(`/academic/years/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['academic-years'] });
            toast.success('Academic year deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete academic year: ${error.message}`);
        },
    });

    return {
        academicYears: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        createAcademicYear: createMutation.mutate,
        updateAcademicYear: updateMutation.mutate,
        deleteAcademicYear: deleteMutation.mutate,
        isCreating: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}

// Terms Hook
export function useTerms() {
    const queryClient = useQueryClient();

    const query = useQuery({
        queryKey: ['terms'],
        queryFn: async () => {
            const response = await backendApi.get<Term[]>('/academic/terms');
            return response.data;
        },
    });

    const createMutation = useMutation({
        mutationFn: async (data: CreateTermInput) => {
            const response = await backendApi.post<Term>('/academic/terms', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['terms'] });
            toast.success('Term created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create term: ${error.message}`);
        },
    });

    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<CreateTermInput> }) => {
            const response = await backendApi.patch<Term>(`/academic/terms/${id}`, data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['terms'] });
            toast.success('Term updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update term: ${error.message}`);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            await backendApi.delete(`/academic/terms/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['terms'] });
            toast.success('Term deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete term: ${error.message}`);
        },
    });

    return {
        terms: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        createTerm: createMutation.mutate,
        updateTerm: updateMutation.mutate,
        deleteTerm: deleteMutation.mutate,
        isCreating: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}
