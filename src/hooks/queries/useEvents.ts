/**
 * React Query Hooks for Events & Calendar
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
    createEvent,
    updateEvent,
    deleteEvent,
    fetchEvents,
    fetchEventById,
    rsvpToEvent,
    markEventAttendance,
    fetchEventAttendees,
    getEventStatistics,
    fetchUpcomingEvents,
    fetchEventsByMonth,
    type CreateEventInput,
    type UpdateEventInput,
    type EventListParams,
} from '@/lib/api/events';

type RSVPStatus = 'attending' | 'maybe' | 'declined';

// Query Keys
export const eventKeys = {
    all: ['events'] as const,
    lists: () => [...eventKeys.all, 'list'] as const,
    list: (params: EventListParams) => [...eventKeys.lists(), params] as const,
    details: () => [...eventKeys.all, 'detail'] as const,
    detail: (id: string) => [...eventKeys.details(), id] as const,
    upcoming: (orgId?: string, limit?: number) =>
        [...eventKeys.all, 'upcoming', orgId, limit] as const,
    byMonth: (year: number, month: number, orgId?: string) =>
        [...eventKeys.all, 'month', year, month, orgId] as const,
    attendees: (eventId: string) => [...eventKeys.all, 'attendees', eventId] as const,
    stats: (eventId: string) => [...eventKeys.all, 'stats', eventId] as const,
};

/**
 * Fetch events
 */
export function useEvents(params: EventListParams = {}) {
    return useQuery({
        queryKey: eventKeys.list(params),
        queryFn: () => fetchEvents(params),
    });
}

/**
 * Fetch single event
 */
export function useEvent(id: string | undefined, enabled = true) {
    return useQuery({
        queryKey: eventKeys.detail(id!),
        queryFn: () => fetchEventById(id!),
        enabled: !!id && enabled,
    });
}

/**
 * Fetch upcoming events
 */
export function useUpcomingEvents(organizationId?: string, limit = 10) {
    return useQuery({
        queryKey: eventKeys.upcoming(organizationId, limit),
        queryFn: () => fetchUpcomingEvents(organizationId, limit),
    });
}

/**
 * Fetch events by month (calendar view)
 */
export function useEventsByMonth(year: number, month: number, organizationId?: string) {
    return useQuery({
        queryKey: eventKeys.byMonth(year, month, organizationId),
        queryFn: () => fetchEventsByMonth(year, month, organizationId),
    });
}

/**
 * Create event
 */
export function useCreateEvent() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (input: CreateEventInput) => createEvent(input, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: eventKeys.lists() });
            queryClient.invalidateQueries({ queryKey: eventKeys.upcoming() });
            queryClient.invalidateQueries({ queryKey: eventKeys.all });
        },
    });
}

/**
 * Update event
 */
export function useUpdateEvent() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: UpdateEventInput }) =>
            updateEvent(id, data),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: eventKeys.detail(variables.id) });
            queryClient.invalidateQueries({ queryKey: eventKeys.lists() });
        },
    });
}

/**
 * Delete event
 */
export function useDeleteEvent() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteEvent,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: eventKeys.all });
        },
    });
}

/**
 * RSVP to event
 */
export function useRSVPToEvent() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: ({ eventId, status }: { eventId: string; status: RSVPStatus }) =>
            rsvpToEvent(eventId, user?.id || '', status),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: eventKeys.detail(variables.eventId) });
            queryClient.invalidateQueries({ queryKey: eventKeys.attendees(variables.eventId) });
            queryClient.invalidateQueries({ queryKey: eventKeys.stats(variables.eventId) });
        },
    });
}

/**
 * Mark event attendance
 */
export function useMarkEventAttendance() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ attendeeId, attended }: { attendeeId: string; attended: boolean }) =>
            markEventAttendance(attendeeId, attended),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: eventKeys.all });
        },
    });
}

/**
 * Fetch event attendees
 */
export function useEventAttendees(eventId: string) {
    return useQuery({
        queryKey: eventKeys.attendees(eventId),
        queryFn: () => fetchEventAttendees(eventId),
        enabled: !!eventId,
    });
}

/**
 * Fetch event statistics
 */
export function useEventStatistics(eventId: string) {
    return useQuery({
        queryKey: eventKeys.stats(eventId),
        queryFn: () => getEventStatistics(eventId),
        enabled: !!eventId,
    });
}
