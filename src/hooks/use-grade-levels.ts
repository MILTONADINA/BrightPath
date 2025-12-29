import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { toast } from "sonner";

export interface GradeLevel {
    id: string;
    name: string;
    code: string;
    level: number;
    education_level: string;
    tenant_id: string;
    organization_id?: string;
    created_at: string;
    updated_at: string;
}

export interface CreateGradeLevelInput {
    name: string;
    code: string;
    level: number;
    education_level: string;
    organization_id?: string;
}

export type UpdateGradeLevelInput = Partial<CreateGradeLevelInput>;

export function useGradeLevels() {
    const queryClient = useQueryClient();

    // Fetch all grade levels
    const query = useQuery({
        queryKey: ['grade-levels'],
        queryFn: async () => {
            const response = await backendApi.get<GradeLevel[]>('/academic/grade-levels');
            return response.data;
        },
    });

    // Fetch single grade level
    const useGradeLevel = (id: string) => {
        return useQuery({
            queryKey: ['grade-levels', id],
            queryFn: async () => {
                const response = await backendApi.get<GradeLevel>(`/academic/grade-levels/${id}`);
                return response.data;
            },
            enabled: !!id,
        });
    };

    // Create grade level
    const createMutation = useMutation({
        mutationFn: async (data: CreateGradeLevelInput) => {
            const response = await backendApi.post<GradeLevel>('/academic/grade-levels', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['grade-levels'] });
            toast.success('Grade level created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create grade level: ${error.message}`);
        },
    });

    // Update grade level
    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateGradeLevelInput }) => {
            const response = await backendApi.patch<GradeLevel>(`/academic/grade-levels/${id}`, data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['grade-levels'] });
            toast.success('Grade level updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update grade level: ${error.message}`);
        },
    });

    // Delete grade level
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            await backendApi.delete(`/academic/grade-levels/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['grade-levels'] });
            toast.success('Grade level deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete grade level: ${error.message}`);
        },
    });

    return {
        gradeLevels: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        error: query.error,
        useGradeLevel,
        createGradeLevel: createMutation.mutate,
        updateGradeLevel: updateMutation.mutate,
        deleteGradeLevel: deleteMutation.mutate,
        isCreating: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}
