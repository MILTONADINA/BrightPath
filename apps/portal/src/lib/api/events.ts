/**
 * Events & Calendar API Service
 *
 * Handles school events, academic calendar, and RSVP management.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import {
  fromCalendarEventResponse,
  toCreateEventBody,
  type CalendarEventResponse,
} from './events.mappers';

// ============================================================================
// TYPES
// ============================================================================

export interface Event {
  id: string;
  tenant_id?: string;
  organization_id?: string;
  title: string;
  description?: string | null;
  event_type:
    | 'academic'
    | 'sports'
    | 'cultural'
    | 'holiday'
    | 'exam'
    | 'meeting'
    | 'parent_teacher'
    | 'other';
  start_date: string;
  end_date: string;
  start_time?: string | null;
  end_time?: string | null;
  location?: string | null;
  is_recurring?: boolean;
  recurrence_pattern?: string | null;
  target_audience?: 'all' | 'students' | 'parents' | 'staff' | 'specific_grade' | 'specific_class';
  target_grade_id?: string | null;
  target_class_id?: string | null;
  organizer_id?: string;
  requires_rsvp?: boolean;
  max_attendees?: number | null;
  is_published?: boolean;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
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

// Attendee-view types, mappers, and the calendar-backed attendees/stats
// readers live in ./events.attendees to keep this client under its line
// limit. Re-exported here so existing import sites keep working.
export type {
  EventAttendeeView,
  EventStatistics,
} from './events.attendees';
export {
  fetchEventAttendees,
  getEventStatistics,
} from './events.attendees';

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

// ============================================================================
// EVENT CRUD
// ============================================================================

/**
 * Create event
 *
 * The snake_case CreateEventInput is mapped to the backend
 * CreateCalendarEventDto (camelCase startDate/endDate/type, whitelisted keys
 * only) via toCreateEventBody — see events.mappers.ts. Sending the raw input
 * would 400 under the global forbidNonWhitelisted ValidationPipe.
 */
export async function createEvent(
  input: CreateEventInput,
  _createdBy?: string
): Promise<Event> {
  const { data } = await backendApi.post<CalendarEventResponse>(
    '/calendar/events',
    toCreateEventBody(input)
  );
  return fromCalendarEventResponse(data);
}

/**
 * Update event
 */
export async function updateEvent(id: string, input: UpdateEventInput): Promise<Event> {
  const { data } = await backendApi.put<CalendarEventResponse>(`/calendar/events/${id}`, input);
  return fromCalendarEventResponse(data);
}

/**
 * Delete event
 */
export async function deleteEvent(id: string): Promise<void> {
  await backendApi.delete(`/calendar/events/${id}`);
}

/**
 * Fetch events with filters
 */
export async function fetchEvents(params: EventListParams = {}): Promise<Event[]> {
  const { data } = await backendApi.get<CalendarEventResponse[]>('/calendar/events', { params });
  return data.map(fromCalendarEventResponse);
}

/**
 * Fetch event by ID
 */
export async function fetchEventById(id: string): Promise<Event | null> {
  const { data } = await backendApi.get<CalendarEventResponse | null>(`/calendar/events/${id}`);
  return data ? fromCalendarEventResponse(data) : null;
}

// ============================================================================
// RSVP MANAGEMENT
// ============================================================================

/**
 * RSVP to event
 */
export async function rsvpToEvent(
  eventId: string,
  _userId: string,
  status: EventAttendee['rsvp_status']
): Promise<EventAttendee> {
  const { data } = await backendApi.post<EventAttendee>(`/events/${eventId}/rsvp`, {
    status,
  });
  return data;
}

/**
 * Mark attendance at event
 */
export async function markEventAttendance(
  attendeeId: string,
  attended: boolean
): Promise<void> {
  await backendApi.patch(`/events/attendees/${attendeeId}`, { attended });
}

// fetchEventAttendees + getEventStatistics live in ./events.attendees
// (re-exported at the top of this file).

// ============================================================================
// CALENDAR VIEWS
// ============================================================================

/**
 * Fetch upcoming events
 */
export async function fetchUpcomingEvents(
  limit = 10
): Promise<Event[]> {
  const { data } = await backendApi.get<CalendarEventResponse[]>('/calendar/events/upcoming', {
    params: { limit },
  });
  return data.map(fromCalendarEventResponse);
}

/**
 * Fetch events by month (calendar view)
 */
export async function fetchEventsByMonth(
  year: number,
  month: number
): Promise<Event[]> {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${String(month).padStart(2, '0')}-${String(
    lastDay
  ).padStart(2, '0')}`;
  const { data } = await backendApi.get<CalendarEventResponse[]>('/calendar/events', {
    params: { startDate, endDate },
  });
  return data.map(fromCalendarEventResponse);
}

/**
 * Fetch events for date range
 */
export async function fetchEventsForDateRange(
  startDate: string,
  endDate: string
): Promise<Event[]> {
  const { data } = await backendApi.get<CalendarEventResponse[]>('/calendar/events', {
    params: { startDate, endDate },
  });
  return data.map(fromCalendarEventResponse);
}

// ============================================================================
// EVENT REMINDERS
// ============================================================================

export interface EventReminder {
  id: string;
  event_id: string;
  remind_at: string;
  channel: 'email' | 'sms' | 'push';
  sent: boolean;
}

export async function setEventReminder(
  eventId: string,
  remindAt: string,
  channel: EventReminder['channel']
): Promise<EventReminder> {
  const { data } = await backendApi.post<EventReminder>(`/events/${eventId}/reminders`, {
    remindAt,
    channel,
  });
  return data;
}

export async function cancelEventReminder(reminderId: string): Promise<void> {
  await backendApi.delete(`/events/reminders/${reminderId}`);
}
