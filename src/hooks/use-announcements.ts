import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { toast } from 'sonner';

interface ApiError {
    message?: string;
    response?: { data?: { message?: string } };
}

export interface Announcement {
    id: string;
    title: string;
    message: string;
    type?: 'info' | 'warning' | 'error' | 'success';
    priority?: 'low' | 'medium' | 'high';
    target_audience?: string;
    start_date?: string;
    end_date?: string;
    is_published?: boolean;
    is_active?: boolean;
    created_at: string;
    updated_at: string;
    author_id?: string;
    users?: {
        first_name: string | null;
        last_name: string | null;
    };
}

export interface CreateAnnouncementInput {
    title: string;
    message: string;
    type?: string;
    priority?: string;
    target_audience?: string;
    start_date?: string;
    end_date?: string;
    is_published?: boolean;
}

export type UpdateAnnouncementInput = Partial<CreateAnnouncementInput>;

export function useAnnouncements(targetAudience?: string) {
    const queryClient = useQueryClient();

    // Fetch announcements
    const query = useQuery({
        queryKey: ['announcements', targetAudience],
        queryFn: async () => {
            const params = targetAudience ? `?target_audience=${targetAudience}` : '';
            const response = await backendApi.get<Announcement[]>(`/communication/announcements${params}`);
            return response.data;
        },
    });

    // Create announcement
    const createMutation = useMutation({
        mutationFn: async (data: CreateAnnouncementInput) => {
            const response = await backendApi.post<Announcement>('/communication/announcements', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['announcements'] });
            toast.success('Announcement created successfully');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(`Failed to create announcement: ${err.response?.data?.message || err.message}`);
        },
    });

    // Update announcement
    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateAnnouncementInput }) => {
            const response = await backendApi.patch<Announcement>(`/communication/announcements/${id}`, data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['announcements'] });
            toast.success('Announcement updated successfully');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(`Failed to update announcement: ${err.response?.data?.message || err.message}`);
        },
    });

    // Delete announcement
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            await backendApi.delete(`/communication/announcements/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['announcements'] });
            toast.success('Announcement deleted successfully');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(`Failed to delete announcement: ${err.response?.data?.message || err.message}`);
        },
    });

    return {
        announcements: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        error: query.error,
        createAnnouncement: createMutation.mutate,
        updateAnnouncement: updateMutation.mutate,
        deleteAnnouncement: deleteMutation.mutate,
        isCreating: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}
