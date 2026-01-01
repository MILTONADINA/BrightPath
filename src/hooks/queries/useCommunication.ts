/**
 * React Query Hooks for Communication
 * 
 * Messaging, announcements, and notifications
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
    sendMessage,
    fetchInbox,
    fetchSentMessages,
    markMessageRead,
    deleteMessage,
    createAnnouncement,
    fetchAnnouncements,
    updateAnnouncement,
    deleteAnnouncement,
    fetchNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    getUnreadNotificationCount,
    type SendMessageInput,
    type CreateAnnouncementInput,
} from '@/lib/api/communication';

type AnnouncementParams = {
    targetAudience?: string[];
    isPublished?: boolean;
    limit?: number;
};

// Query Keys
export const communicationKeys = {
    all: ['communication'] as const,
    inbox: (userId: string) => [...communicationKeys.all, 'inbox', userId] as const,
    sent: (userId: string) => [...communicationKeys.all, 'sent', userId] as const,
    announcements: (params?: AnnouncementParams) => [...communicationKeys.all, 'announcements', params] as const,
    notifications: (userId: string) => [...communicationKeys.all, 'notifications', userId] as const,
    unreadCount: (userId: string) => [...communicationKeys.all, 'unread', userId] as const,
};

/**
 * Fetch inbox messages
 */
export function useInbox(limit = 50) {
    const { user } = useAuth();

    return useQuery({
        queryKey: communicationKeys.inbox(user?.id || ''),
        queryFn: () => fetchInbox(user?.id || '', limit),
        enabled: !!user?.id,
    });
}

/**
 * Fetch sent messages
 */
export function useSentMessages(limit = 50) {
    const { user } = useAuth();

    return useQuery({
        queryKey: communicationKeys.sent(user?.id || ''),
        queryFn: () => fetchSentMessages(user?.id || '', limit),
        enabled: !!user?.id,
    });
}

/**
 * Send message
 */
export function useSendMessage() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (input: SendMessageInput) => sendMessage(input, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: communicationKeys.sent(user?.id || '') });
        },
    });
}

/**
 * Mark message as read
 */
export function useMarkMessageRead() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: markMessageRead,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: communicationKeys.inbox(user?.id || '') });
        },
    });
}

/**
 * Delete message
 */
export function useDeleteMessage() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: deleteMessage,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: communicationKeys.inbox(user?.id || '') });
        },
    });
}

/**
 * Fetch announcements
 */
export function useAnnouncements(params?: {
    targetAudience?: string[];
    isPublished?: boolean;
    limit?: number;
}) {
    return useQuery({
        queryKey: communicationKeys.announcements(params),
        queryFn: () => fetchAnnouncements(params),
    });
}

/**
 * Create announcement
 */
export function useCreateAnnouncement() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (input: CreateAnnouncementInput) => createAnnouncement(input, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: communicationKeys.all });
        },
    });
}

/**
 * Update announcement
 */
export function useUpdateAnnouncement() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<CreateAnnouncementInput> }) =>
            updateAnnouncement(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: communicationKeys.all });
        },
    });
}

/**
 * Delete announcement
 */
export function useDeleteAnnouncement() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteAnnouncement,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: communicationKeys.all });
        },
    });
}

/**
 * Fetch notifications
 */
export function useNotifications(limit = 50) {
    const { user } = useAuth();

    return useQuery({
        queryKey: communicationKeys.notifications(user?.id || ''),
        queryFn: () => fetchNotifications(user?.id || '', limit),
        enabled: !!user?.id,
        refetchInterval: 30000, // Refetch every 30 seconds for real-time feel
    });
}

/**
 * Get unread notification count
 */
export function useUnreadNotificationCount() {
    const { user } = useAuth();

    return useQuery({
        queryKey: communicationKeys.unreadCount(user?.id || ''),
        queryFn: () => getUnreadNotificationCount(user?.id || ''),
        enabled: !!user?.id,
        refetchInterval: 30000, // Refetch every 30 seconds
    });
}

/**
 * Mark notification as read
 */
export function useMarkNotificationRead() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: markNotificationRead,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: communicationKeys.notifications(user?.id || '') });
            queryClient.invalidateQueries({ queryKey: communicationKeys.unreadCount(user?.id || '') });
        },
    });
}

/**
 * Mark all notifications as read
 */
export function useMarkAllNotificationsRead() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: () => markAllNotificationsRead(user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: communicationKeys.notifications(user?.id || '') });
            queryClient.invalidateQueries({ queryKey: communicationKeys.unreadCount(user?.id || '') });
        },
    });
}
