import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { toast } from 'sonner';

export interface Staff {
    id: string;
    employee_number: string;
    first_name: string;
    last_name: string;
    email: string;
    phone?: string;
    role?: 'teacher' | 'admin' | 'support';
    department?: string;
    hire_date?: string;
    status?: 'active' | 'inactive' | 'on_leave';
    created_at: string;
    updated_at: string;
}

export interface CreateStaffInput {
    employee_number: string;
    first_name: string;
    last_name: string;
    email: string;
    phone?: string;
    role?: 'teacher' | 'admin' | 'support';
    department?: string;
    hire_date?: string;
    status?: 'active' | 'inactive' | 'on_leave';
    user_id?: string;
    designation?: string;
    department_id?: string | null;
}

export type UpdateStaffInput = Partial<CreateStaffInput>;

export function useStaff() {
    const queryClient = useQueryClient();

    // Fetch all staff
    const query = useQuery({
        queryKey: ['staff'],
        queryFn: async () => {
            const response = await backendApi.get<Staff[]>('/staff');
            return response.data;
        },
    });

    // Fetch single staff member
    const useStaffMember = (id: string) => {
        return useQuery({
            queryKey: ['staff', id],
            queryFn: async () => {
                const response = await backendApi.get<Staff>(`/staff/${id}`);
                return response.data;
            },
            enabled: !!id,
        });
    };

    // Create staff
    const createMutation = useMutation({
        mutationFn: async (data: CreateStaffInput) => {
            const response = await backendApi.post<Staff>('/staff', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['staff'] });
            toast.success('Staff member created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create staff member: ${error.message}`);
        },
    });

    // Update staff
    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateStaffInput }) => {
            const response = await backendApi.patch<Staff>(`/staff/${id}`, data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['staff'] });
            toast.success('Staff member updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update staff member: ${error.message}`);
        },
    });

    // Delete staff
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            await backendApi.delete(`/staff/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['staff'] });
            toast.success('Staff member deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete staff member: ${error.message}`);
        },
    });

    return {
        staff: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        error: query.error,
        useStaffMember,
        createStaff: createMutation.mutate,
        updateStaff: updateMutation.mutate,
        deleteStaff: deleteMutation.mutate,
        isCreating: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}
