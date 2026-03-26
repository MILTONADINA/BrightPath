/**
 * Calendar Events API Service
 * 
 * Handles school calendar and events via NestJS backend
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface CalendarEvent {
    id: string;
    tenant_id: string;
    organization_id?: string;
    title: string;
    description?: string | null;
    event_type: 'holiday' | 'exam' | 'sports' | 'academic' | 'meeting' | 'trip' | 'ceremony' | 'other';
    start_date: string;
    end_date: string;
    start_time?: string | null;
    end_time?: string | null;
    all_day: boolean;
    location?: string | null;
    target_audience: 'all' | 'students' | 'staff' | 'parents' | 'specific_grade' | 'specific_class';
    target_grade_id?: string | null;
    target_class_id?: string | null;
    is_recurring: boolean;
    recurrence_pattern?: Record<string, unknown> | null;
    color?: string | null;
    created_by: string;
    created_at: string;
    updated_at: string;
}

export interface CreateEventInput {
    title: string;
    description?: string;
    event_type: CalendarEvent['event_type'];
    start_date: string;
    end_date: string;
    start_time?: string;
    end_time?: string;
    all_day?: boolean;
    location?: string;
    target_audience?: CalendarEvent['target_audience'];
    target_class_ids?: string[];
    color?: string;
}

// ============================================
// Fetch Functions
// ============================================

export async function fetchCalendarEvents(filters?: {
    startDate?: string;
    endDate?: string;
    eventType?: CalendarEvent['event_type'];
    targetAudience?: CalendarEvent['target_audience'];
    tenantId?: string;
}): Promise<CalendarEvent[]> {
    const { data } = await backendApi.get('/calendar/events', {
        params: {
            startDate: filters?.startDate,
            endDate: filters?.endDate,
            type: filters?.eventType,
        }
    });
    return data;
}

export async function fetchEventById(id: string): Promise<CalendarEvent> {
    // Fetch single event - may need to filter from events list
    const { data } = await backendApi.get('/calendar/events', {
        params: { eventId: id }
    });
    const events = Array.isArray(data) ? data : [data];
    const event = events.find((e: CalendarEvent) => e.id === id);
    if (!event) throw new Error(`Event ${id} not found`);
    return event;
}

export async function fetchUpcomingEvents(_days = 7): Promise<CalendarEvent[]> {
    const { data } = await backendApi.get('/calendar/events/upcoming', {
        params: { limit: 10 }
    });
    return data;
}

export async function fetchHolidays(
    academicYearStartDate: string, 
    academicYearEndDate: string
): Promise<CalendarEvent[]> {
    const { data } = await backendApi.get('/calendar/events', {
        params: {
            startDate: academicYearStartDate,
            endDate: academicYearEndDate,
            type: 'holiday'
        }
    });
    return data;
}

// ============================================
// Mutation Functions
// ============================================

export async function createCalendarEvent(
    eventData: CreateEventInput, 
    _createdBy: string, 
    _tenantId: string
): Promise<CalendarEvent> {
    const { data } = await backendApi.post('/calendar/events', {
        title: eventData.title,
        description: eventData.description,
        type: eventData.event_type,
        startDate: eventData.start_date,
        endDate: eventData.end_date,
        startTime: eventData.start_time,
        endTime: eventData.end_time,
        allDay: eventData.all_day ?? false,
        location: eventData.location,
        targetAudience: eventData.target_audience ?? 'all',
        color: eventData.color,
    });
    return data;
}

export async function updateCalendarEvent(
    id: string, 
    eventData: Partial<CreateEventInput>
): Promise<CalendarEvent> {
    const { data } = await backendApi.put(`/calendar/events/${id}`, {
        title: eventData.title,
        description: eventData.description,
        type: eventData.event_type,
        startDate: eventData.start_date,
        endDate: eventData.end_date,
        startTime: eventData.start_time,
        endTime: eventData.end_time,
        allDay: eventData.all_day,
        location: eventData.location,
        targetAudience: eventData.target_audience,
        color: eventData.color,
    });
    return data;
}

export async function deleteCalendarEvent(id: string): Promise<void> {
    await backendApi.delete(`/calendar/events/${id}`);
}

export async function duplicateEvent(id: string, newStartDate: string): Promise<CalendarEvent> {
    const original = await fetchEventById(id);
    
    // Calculate date difference
    const originalStart = new Date(original.start_date);
    const newStart = new Date(newStartDate);
    const daysDiff = Math.round((newStart.getTime() - originalStart.getTime()) / (1000 * 60 * 60 * 24));
    
    // Calculate new end date
    const originalEnd = new Date(original.end_date);
    originalEnd.setDate(originalEnd.getDate() + daysDiff);
    
    return createCalendarEvent({
        title: original.title,
        description: original.description || undefined,
        event_type: original.event_type,
        start_date: newStartDate,
        end_date: originalEnd.toISOString().split('T')[0],
        start_time: original.start_time || undefined,
        end_time: original.end_time || undefined,
        all_day: original.all_day,
        location: original.location || undefined,
        target_audience: original.target_audience,
        color: original.color || undefined,
    }, original.created_by, original.tenant_id);
}

export async function getEventStats(month?: number, year?: number) {
    const targetYear = year || new Date().getFullYear();
    const startDate = month 
        ? `${targetYear}-${String(month).padStart(2, '0')}-01`
        : `${targetYear}-01-01`;
    const endDate = month
        ? `${targetYear}-${String(month).padStart(2, '0')}-31`
        : `${targetYear}-12-31`;

    const { data } = await backendApi.get('/calendar/events', {
        params: { startDate, endDate }
    });

    const events = data as CalendarEvent[];
    const byType: Record<string, number> = {};
    events.forEach(event => {
        byType[event.event_type] = (byType[event.event_type] || 0) + 1;
    });

    return {
        total: events.length,
        byType,
    };
}

// ============================================
// Calendar Settings
// ============================================

export interface CalendarSettings {
    id: string;
    tenant_id: string;
    country_code: string;
    weekend_days: number[];
    work_week_start: number;
    academic_year_start_month: number;
    created_at: string;
    updated_at: string;
}

export async function fetchCalendarSettings(_tenantId?: string): Promise<CalendarSettings | null> {
  try {
    const { data } = await backendApi.get<CalendarSettings>('/calendar/settings');
    return data;
  } catch {
    return null;
  }
}

export async function saveCalendarSettings(
  _tenantId: string,
  settings: {
    weekend_days: number[];
    work_week_start: number;
    academic_year_start_month: number;
  }
): Promise<void> {
  await backendApi.patch('/calendar/settings', settings);
}

// ============================================
// Student Events
// ============================================

export async function fetchStudentUpcomingEvents(
    _studentId: string,
    _tenantId: string,
    limit: number = 10
): Promise<CalendarEvent[]> {
    // Use upcoming events endpoint - filtering by student may need backend enhancement
    const { data } = await backendApi.get('/calendar/events/upcoming', {
        params: { limit }
    });
    return data;
}

// ============================================
// Event Attendees
// ============================================

export interface EventAttendee {
    id: string;
    event_id: string;
    tenant_id: string;
    user_id: string | null;
    attendee_type: string;
    response_status: string | null;
    responded_at: string | null;
    created_at: string;
    updated_at: string;
}

export async function fetchEventAttendees(
  eventId: string,
  _tenantId?: string
): Promise<EventAttendee[]> {
  const { data } = await backendApi.get<EventAttendee[]>(
    `/calendar/events/${eventId}/attendees`
  );
  return data;
}

export async function addEventAttendees(
  eventId: string,
  _tenantId: string,
  attendees: Omit<EventAttendee, 'id' | 'event_id' | 'tenant_id' | 'created_at' | 'updated_at'>[]
): Promise<EventAttendee[]> {
  const { data } = await backendApi.post<EventAttendee[]>(
    `/calendar/events/${eventId}/attendees`,
    { attendees }
  );
  return data;
}

// ============================================
// Academic Year Calendar
// ============================================

export async function createAcademicYearCalendar(academicYear: {
    name: string;
    startDate: string;
    endDate: string;
    terms?: Array<{ name: string; startDate: string; endDate: string }>;
}): Promise<void> {
    await backendApi.post('/calendar/academic-year', academicYear);
}

// ============================================
// Conflict Checking
// ============================================

export async function checkCalendarConflicts(
    startDate: string,
    endDate: string,
    attendees: string[]
) {
    const { data } = await backendApi.post('/calendar/conflicts/check', {
        startDate,
        endDate,
        attendees
    });
    return data;
}

// ============================================
// iCal Export
// ============================================

export async function exportCalendarToICal(startDate: string, endDate: string): Promise<Blob> {
    const response = await backendApi.get('/calendar/export/ical', {
        params: { startDate, endDate },
        responseType: 'blob'
    });
    return response.data;
}
