/**
 * React Query Hooks for Events & Calendar - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { createEvent, updateEvent, deleteEvent, fetchEvents, fetchEventById, rsvpToEvent, markEventAttendance, fetchEventAttendees, getEventStatistics, fetchUpcomingEvents, fetchEventsByMonth, type CreateEventInput, type UpdateEventInput, type EventListParams } from '@/lib/api/events';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

type RSVPStatus = 'attending' | 'maybe' | 'declined';

export const eventKeys = {
  all: ['events'] as const,
  lists: () => [...eventKeys.all, 'list'] as const,
  list: (params: EventListParams) => [...eventKeys.lists(), params] as const,
  details: () => [...eventKeys.all, 'detail'] as const,
  detail: (id: string) => [...eventKeys.details(), id] as const,
  upcoming: (orgId?: string, limit?: number) => [...eventKeys.all, 'upcoming', orgId, limit] as const,
  byMonth: (year: number, month: number, orgId?: string) => [...eventKeys.all, 'month', year, month, orgId] as const,
  attendees: (eventId: string) => [...eventKeys.all, 'attendees', eventId] as const,
  stats: (eventId: string) => [...eventKeys.all, 'stats', eventId] as const,
};

// Queries
export function useEvents(params: EventListParams = {}) { return useQuery({ queryKey: eventKeys.list(params), queryFn: () => fetchEvents(params) }); }
export function useEvent(id: string | undefined, enabled = true) { return useQuery({ queryKey: eventKeys.detail(id!), queryFn: () => fetchEventById(id!), enabled: !!id && enabled }); }
export function useUpcomingEvents(organizationId?: string, limit = 10) { return useQuery({ queryKey: eventKeys.upcoming(organizationId, limit), queryFn: () => fetchUpcomingEvents(organizationId, limit) }); }
export function useEventsByMonth(year: number, month: number, organizationId?: string) { return useQuery({ queryKey: eventKeys.byMonth(year, month, organizationId), queryFn: () => fetchEventsByMonth(year, month, organizationId) }); }
export function useEventAttendees(eventId: string) { return useQuery({ queryKey: eventKeys.attendees(eventId), queryFn: () => fetchEventAttendees(eventId), enabled: !!eventId }); }
export function useEventStatistics(eventId: string) { return useQuery({ queryKey: eventKeys.stats(eventId), queryFn: () => getEventStatistics(eventId), enabled: !!eventId }); }

// Mutations
export function useCreateEvent() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (input: CreateEventInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "events");
      const result = await createEvent(input, user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "event.created", entityType: "event", entityId: result?.id, details: { title: input.title } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: eventKeys.lists() }); queryClient.invalidateQueries({ queryKey: eventKeys.upcoming() }); queryClient.invalidateQueries({ queryKey: eventKeys.all }); },
  });
}

export function useUpdateEvent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateEventInput }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "events", id);
      const result = await updateEvent(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "event.updated", entityType: "event", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: (_, variables) => { queryClient.invalidateQueries({ queryKey: eventKeys.detail(variables.id) }); queryClient.invalidateQueries({ queryKey: eventKeys.lists() }); },
  });
}

export function useDeleteEvent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "events", id);
      const result = await deleteEvent(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "event.deleted", entityType: "event", entityId: id, details: { deleted: true } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: eventKeys.all }); },
  });
}

export function useRSVPToEvent() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async ({ eventId, status }: { eventId: string; status: RSVPStatus }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "event_rsvps");
      const result = await rsvpToEvent(eventId, user?.id || '', status);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "event.rsvp", entityType: "event_rsvp", details: { eventId, status } });
      return result;
    },
    onSuccess: (_, variables) => { queryClient.invalidateQueries({ queryKey: eventKeys.detail(variables.eventId) }); queryClient.invalidateQueries({ queryKey: eventKeys.attendees(variables.eventId) }); queryClient.invalidateQueries({ queryKey: eventKeys.stats(variables.eventId) }); },
  });
}

export function useMarkEventAttendance() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ attendeeId, attended }: { attendeeId: string; attended: boolean }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "event_attendance");
      const result = await markEventAttendance(attendeeId, attended);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "event.attendance_marked", entityType: "event_attendance", entityId: attendeeId, details: { attended } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: eventKeys.all }); },
  });
}
