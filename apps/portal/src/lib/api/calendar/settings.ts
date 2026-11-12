/**
 * Calendar API - Settings, Student Events, Attendees, Academic Year & Conflicts
 */

import { backendApi } from '../backendApi';
import { fetchAllRawEventAttendees, type RawEventAttendee } from '../events.attendees';
import type { CalendarEvent } from './events';

// ============================================
// Calendar Settings
// ============================================

export interface CalendarSettings {
    id: string; tenant_id: string; country_code: string; weekend_days: number[];
    work_week_start: number; academic_year_start_month: number; created_at: string; updated_at: string;
}

export async function fetchCalendarSettings(_tenantId?: string): Promise<CalendarSettings | null> {
  // INV-TRUTH-001: only a successful null body means "not configured"; an
  // outage must reach the calendar instead of manufacturing default weekends.
  const { data } = await backendApi.get<CalendarSettings | null>('/calendar/settings');
  return data ?? null;
}

export async function saveCalendarSettings(_tenantId: string, settings: { weekend_days: number[]; work_week_start: number; academic_year_start_month: number }): Promise<void> {
  await backendApi.patch('/calendar/settings', settings);
}

// ============================================
// Student Events
// ============================================

export async function fetchStudentUpcomingEvents(_studentId: string, _tenantId: string, limit: number = 10): Promise<CalendarEvent[]> {
    const { data } = await backendApi.get('/calendar/events/upcoming', { params: { limit } }); return data;
}

// ============================================
// Event Attendees
// ============================================

export interface EventAttendee {
    id: string; event_id: string; tenant_id: string; user_id: string | null;
    attendee_type: string; response_status: string | null; responded_at: string | null;
    created_at: string; updated_at: string;
}

/** The attendees route serves raw `event_attendees` rows (no tenant or update stamps). */
export async function fetchEventAttendees(eventId: string, _tenantId?: string): Promise<RawEventAttendee[]> {
  return fetchAllRawEventAttendees(eventId);
}

export async function addEventAttendees(eventId: string, _tenantId: string, attendees: Omit<EventAttendee, 'id' | 'event_id' | 'tenant_id' | 'created_at' | 'updated_at'>[]): Promise<EventAttendee[]> {
  const { data } = await backendApi.post<EventAttendee[]>(`/calendar/events/${eventId}/attendees`, { attendees }); return data;
}

// ============================================
// Academic Year Calendar
// ============================================

export async function createAcademicYearCalendar(academicYear: { name: string; startDate: string; endDate: string; terms?: Array<{ name: string; startDate: string; endDate: string }> }): Promise<void> {
    await backendApi.post('/calendar/academic-year', academicYear);
}

// ============================================
// Conflict Checking
// ============================================

export async function checkCalendarConflicts(startDate: string, endDate: string, attendees: string[]) {
    const { data } = await backendApi.post('/calendar/conflicts/check', { startDate, endDate, attendees }); return data;
}

// ============================================
// iCal Export
// ============================================

export async function exportCalendarToICal(startDate: string, endDate: string): Promise<Blob> {
    const response = await backendApi.get('/calendar/export/ical', { params: { startDate, endDate }, responseType: 'blob' }); return response.data;
}
