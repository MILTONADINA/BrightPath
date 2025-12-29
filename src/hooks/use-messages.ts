import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { toast } from 'sonner';

export interface Message {
    id: string;
    subject: string;
    body: string;
    recipients: string; // Keeping for backward compat if needed, but really we use message_recipients
    recipient_type: 'individual' | 'role' | 'class' | 'all';
    status?: 'draft' | 'sent' | 'read' | 'pending';
    priority?: 'low' | 'normal' | 'high' | 'urgent';
    sent_at?: string;
    created_at: string;
    updated_at: string;
    sender_id?: string;
    users?: {
        first_name: string | null;
        last_name: string | null;
    };
    message_recipients?: {
        status: string;
        sent_at?: string;
        read_at?: string | null;
        users?: {
            first_name: string | null;
            last_name: string | null;
            phone?: string | null;
            email?: string | null;
        };
    }[];
}

export interface CreateMessageInput {
    subject: string;
    body: string;
    recipients: string[]; // Changed to array to match backend DTO
    recipient_type: 'individual' | 'role' | 'class' | 'all';
    priority?: 'low' | 'normal' | 'high' | 'urgent';
    status?: 'draft' | 'sent';
}

export type UpdateMessageInput = Partial<CreateMessageInput>;

export function useMessages(params?: { type?: 'inbox' | 'sent', search?: string }) {
    const queryClient = useQueryClient();

    // Fetch messages
    const query = useQuery({
        queryKey: ['messages', params],
        queryFn: async () => {
            const queryParams = new URLSearchParams();
            if (params?.type) queryParams.append('type', params.type);
            if (params?.search) queryParams.append('search', params.search);

            // If no params, fetching all (or default behavior)
            const queryString = queryParams.toString();
            const url = queryString ? `/communication/messages?${queryString}` : '/communication/messages';

            const response = await backendApi.get<Message[]>(url);
            return response.data;
        },
    });

    // Create message
    const createMutation = useMutation({
        mutationFn: async (data: CreateMessageInput) => {
            const response = await backendApi.post<Message>('/communication/messages', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['messages'] });
            toast.success('Message sent successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to send message: ${error.message}`);
        },
    });

    // Update message
    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateMessageInput }) => {
            const response = await backendApi.patch<Message>(`/communication/messages/${id}`, data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['messages'] });
            toast.success('Message updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update message: ${error.message}`);
        },
    });

    // Delete message
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            await backendApi.delete(`/communication/messages/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['messages'] });
            toast.success('Message deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete message: ${error.message}`);
        },
    });

    return {
        messages: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        error: query.error,
        sendMessage: createMutation.mutate,
        updateMessage: updateMutation.mutate,
        deleteMessage: deleteMutation.mutate,
        isSending: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}

export function useMessage(id?: string) {
    return useQuery({
        queryKey: ['message', id],
        queryFn: async () => {
            if (!id) return null;
            const response = await backendApi.get<Message>(`/communication/messages/${id}`);
            return response.data;
        },
        enabled: !!id
    });
}
