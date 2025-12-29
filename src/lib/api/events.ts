/**
 * Events & Calendar API Service
 * 
 * Handles school events, academic calendar, and RSVP management
 */

import { supabase } from '@/integrations/supabase/client';

export interface Event {
    id: string;
    tenant_id: string;
    organization_id: string;
    title: string;
    description?: string | null;
    event_type: 'academic' | 'sports' | 'cultural' | 'holiday' | 'exam' | 'meeting' | 'parent_teacher' | 'other';
    start_date: string;
    end_date: string;
    start_time?: string | null;
    end_time?: string | null;
    location?: string | null;
    is_recurring: boolean;
    recurrence_pattern?: string | null; // RRULE format
    target_audience: 'all' | 'staff' | 'students' | 'parents' | 'specific_grade' | 'specific_class';
    target_grade_id?: string | null;
    target_class_id?: string | null;
    organizer_id: string;
    requires_rsvp: boolean;
    max_attendees?: number | null;
    is_published: boolean;
    created_by: string;
    created_at: string;
    updated_at: string;
}

export interface EventAttendee {
    id: string;
    event_id: string;
    user_id: string;
    rsvp_status: 'going' | 'not_going' | 'maybe' | 'pending';
    attended: boolean;
    rsvp_at?: string | null;
    created_at: string;
}

export interface CreateEventInput {
    organization_id: string;
    title: string;
    description?: string;
    event_type: Event['event_type'];
    start_date: string;
    end_date: string;
    start_time?: string;
    end_time?: string;
    location?: string;
    is_recurring?: boolean;
    recurrence_pattern?: string;
    target_audience?: Event['target_audience'];
    target_grade_id?: string;
    target_class_id?: string;
    requires_rsvp?: boolean;
    max_attendees?: number;
    is_published?: boolean;
}

export type UpdateEventInput = Partial<CreateEventInput>;

export interface EventListParams {
    organizationId?: string;
    eventType?: Event['event_type'];
    startDate?: string;
    endDate?: string;
    targetAudience?: Event['target_audience'];
    isPublished?: boolean;
    limit?: number;
}

/**
 * Create event
 */
export async function createEvent(input: CreateEventInput, createdBy: string) {
    const { data, error } = await supabase
        .from('events')
        .insert({
            ...input,
            created_by: createdBy,
            organizer_id: createdBy,
            is_recurring: input.is_recurring || false,
            requires_rsvp: input.requires_rsvp || false,
            is_published: input.is_published !== undefined ? input.is_published : true,
            target_audience: input.target_audience || 'all',
        })
        .select()
        .single();

    if (error) throw error;
    return data as Event;
}

/**
 * Update event
 */
export async function updateEvent(id: string, input: UpdateEventInput) {
    const { data, error } = await supabase
        .from('events')
        .update(input)
        .eq('id', id)
        .select()
        .single();

    if (error) throw error;
    return data as Event;
}

/**
 * Delete event
 */
export async function deleteEvent(id: string) {
    const { error } = await supabase
        .from('events')
        .delete()
        .eq('id', id);

    if (error) throw error;
}

/**
 * Fetch events with filters
 */
export async function fetchEvents(params: EventListParams = {}) {
    let query = supabase
        .from('events')
        .select(`
      *,
      organizer:users!events_organizer_id_fkey (
        id,
        email,
        profiles (
          full_name
        )
      )
    `)
        .order('start_date', { ascending: true });

    if (params.organizationId) {
        query = query.eq('organization_id', params.organizationId);
    }

    if (params.eventType) {
        query = query.eq('event_type', params.eventType);
    }

    if (params.startDate) {
        query = query.gte('start_date', params.startDate);
    }

    if (params.endDate) {
        query = query.lte('end_date', params.endDate);
    }

    if (params.targetAudience) {
        query = query.eq('target_audience', params.targetAudience);
    }

    if (params.isPublished !== undefined) {
        query = query.eq('is_published', params.isPublished);
    }

    if (params.limit) {
        query = query.limit(params.limit);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data as Event[];
}

/**
 * Fetch event by ID
 */
export async function fetchEventById(id: string) {
    const { data, error } = await supabase
        .from('events')
        .select(`
      *,
      organizer:users!events_organizer_id_fkey (
        id,
        email,
        profiles (
          full_name
        )
      ),
      event_attendees (
        *,
        user:users (
          id,
          email,
          profiles (
            full_name
          )
        )
      )
    `)
        .eq('id', id)
        .single();

    if (error) throw error;
    return data;
}

/**
 * RSVP to event
 */
export async function rsvpToEvent(eventId: string, userId: string, status: EventAttendee['rsvp_status']) {
    const { data, error } = await supabase
        .from('event_attendees')
        .upsert({
            event_id: eventId,
            user_id: userId,
            rsvp_status: status,
            rsvp_at: new Date().toISOString(),
            attended: false,
        })
        .select()
        .single();

    if (error) throw error;
    return data as EventAttendee;
}

/**
 * Mark attendance at event
 */
export async function markEventAttendance(attendeeId: string, attended: boolean) {
    const { data, error } = await supabase
        .from('event_attendees')
        .update({ attended })
        .eq('id', attendeeId)
        .select()
        .single();

    if (error) throw error;
    return data as EventAttendee;
}

/**
 * Fetch event attendees
 */
export async function fetchEventAttendees(eventId: string) {
    const { data, error } = await supabase
        .from('event_attendees')
        .select(`
      *,
      user:users (
        id,
        email,
        profiles (
          full_name,
          avatar_url
        )
      )
    `)
        .eq('event_id', eventId)
        .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
}

/**
 * Get event statistics
 */
export async function getEventStatistics(eventId: string) {
    const { data, error } = await supabase
        .from('event_attendees')
        .select('rsvp_status, attended')
        .eq('event_id', eventId);

    if (error) throw error;

    const stats = {
        total: data?.length || 0,
        going: data?.filter(a => a.rsvp_status === 'going').length || 0,
        notGoing: data?.filter(a => a.rsvp_status === 'not_going').length || 0,
        maybe: data?.filter(a => a.rsvp_status === 'maybe').length || 0,
        pending: data?.filter(a => a.rsvp_status === 'pending').length || 0,
        attended: data?.filter(a => a.attended).length || 0,
    };

    return stats;
}

/**
 * Fetch upcoming events
 */
export async function fetchUpcomingEvents(organizationId?: string, limit = 10) {
    const today = new Date().toISOString().split('T')[0];

    let query = supabase
        .from('events')
        .select('*')
        .eq('is_published', true)
        .gte('start_date', today)
        .order('start_date', { ascending: true })
        .limit(limit);

    if (organizationId) {
        query = query.eq('organization_id', organizationId);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data as Event[];
}

/**
 * Fetch events by month (calendar view)
 */
export async function fetchEventsByMonth(year: number, month: number, organizationId?: string) {
    // Month is 1-indexed (1 = January)
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().split('T')[0]; // Last day of month

    let query = supabase
        .from('events')
        .select('*')
        .eq('is_published', true)
        .gte('start_date', startDate)
        .lte('start_date', endDate)
        .order('start_date', { ascending: true });

    if (organizationId) {
        query = query.eq('organization_id', organizationId);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data as Event[];
}
