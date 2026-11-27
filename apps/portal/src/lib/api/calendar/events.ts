/**
 * Calendar API - Types, Events CRUD & Duplication
 */

import { backendApi } from '../backendApi';
import { addDays, differenceInCalendarDays } from 'date-fns';
import {
    dbDateLabel,
    dbDateToLocalDate,
    localDateLabel,
} from '@/lib/db-calendar-date';

// ============================================
// Types
// ============================================

export interface CalendarEvent {
    id: string; tenant_id: string; organization_id?: string; title: string;
    description?: string | null; event_type: 'holiday' | 'exam' | 'sports' | 'academic' | 'meeting' | 'trip' | 'ceremony' | 'other';
    start_date: string; end_date: string; start_time?: string | null; end_time?: string | null;
    all_day: boolean; location?: string | null;
    target_audience: 'all' | 'students' | 'staff' | 'parents' | 'specific_grade' | 'specific_class';
    target_grade_id?: string | null; target_class_id?: string | null;
    is_recurring: boolean; recurrence_pattern?: Record<string, unknown> | null;
    color?: string | null; created_by: string; created_at: string; updated_at: string;
}

export interface CreateEventInput {
    title: string; description?: string; event_type: CalendarEvent['event_type'];
    start_date: string; end_date: string; start_time?: string; end_time?: string;
    all_day?: boolean; location?: string; target_audience?: CalendarEvent['target_audience'];
    target_class_ids?: string[]; color?: string;
}

// ============================================
// Fetch Functions
// ============================================

export async function fetchCalendarEvents(filters?: { startDate?: string; endDate?: string; eventType?: CalendarEvent['event_type']; targetAudience?: CalendarEvent['target_audience']; tenantId?: string }): Promise<CalendarEvent[]> {
    const { data } = await backendApi.get('/calendar/events', { params: { startDate: filters?.startDate, endDate: filters?.endDate, type: filters?.eventType } }); return data;
}

export async function fetchEventById(id: string): Promise<CalendarEvent> {
    // Dedicated by-id route; the list endpoint rejects an `eventId` query param
    // (forbidNonWhitelisted → 400).
    const { data } = await backendApi.get(`/calendar/events/${id}`);
    if (!data) throw new Error(`Event ${id} not found`); return data;
}

export async function fetchUpcomingEvents(_days = 7): Promise<CalendarEvent[]> {
    const { data } = await backendApi.get('/calendar/events/upcoming', { params: { limit: 10 } }); return data;
}

export async function fetchHolidays(academicYearStartDate: string, academicYearEndDate: string): Promise<CalendarEvent[]> {
    const { data } = await backendApi.get('/calendar/events', { params: { startDate: academicYearStartDate, endDate: academicYearEndDate, type: 'holiday' } }); return data;
}

// ============================================
// Mutation Functions
// ============================================

// NOTE: the backend CreateCalendarEventDto / UpdateCalendarEventDto whitelist
// ONLY { title, description, startDate, endDate, type, allDay, location,
// metadata }, and the global ValidationPipe runs with forbidNonWhitelisted.
// Sending start_time/end_time/target_audience/color here makes EVERY create
// (and any edit touching those fields) 400. Those columns are not yet plumbed
// through the controller/service, so the payload must match the contract.
export async function createCalendarEvent(eventData: CreateEventInput, _createdBy: string, _tenantId: string): Promise<CalendarEvent> {
    const { data } = await backendApi.post('/calendar/events', { title: eventData.title, description: eventData.description, type: eventData.event_type, startDate: eventData.start_date, endDate: eventData.end_date, allDay: eventData.all_day ?? false, location: eventData.location }); return data;
}

export async function updateCalendarEvent(id: string, eventData: Partial<CreateEventInput>): Promise<CalendarEvent> {
    const { data } = await backendApi.put(`/calendar/events/${id}`, { title: eventData.title, description: eventData.description, type: eventData.event_type, startDate: eventData.start_date, endDate: eventData.end_date, allDay: eventData.all_day, location: eventData.location }); return data;
}

export async function deleteCalendarEvent(id: string): Promise<void> { await backendApi.delete(`/calendar/events/${id}`); }

export async function duplicateEvent(id: string, newStartDate: string): Promise<CalendarEvent> {
    const original = await fetchEventById(id);
    const originalStart = dbDateToLocalDate(original.start_date);
    const newStart = dbDateToLocalDate(newStartDate);
    const newStartLabel = dbDateLabel(newStartDate);
    const originalEnd = dbDateToLocalDate(original.end_date);
    if (!originalStart || !newStart || !newStartLabel || !originalEnd) throw new Error('Calendar event dates are invalid');
    const daysDiff = differenceInCalendarDays(newStart, originalStart);
    const shiftedEnd = localDateLabel(addDays(originalEnd, daysDiff));
    if (!shiftedEnd) throw new Error('Calendar event end date is invalid');
    return createCalendarEvent({ title: original.title, description: original.description || undefined, event_type: original.event_type, start_date: newStartLabel, end_date: shiftedEnd, start_time: original.start_time || undefined, end_time: original.end_time || undefined, all_day: original.all_day, location: original.location || undefined, target_audience: original.target_audience, color: original.color || undefined }, original.created_by, original.tenant_id);
}

export async function getEventStats(month?: number, year?: number) {
    const targetYear = year || new Date().getFullYear();
    const startDate = month ? `${targetYear}-${String(month).padStart(2, '0')}-01` : `${targetYear}-01-01`;
    const endDate = month ? `${targetYear}-${String(month).padStart(2, '0')}-31` : `${targetYear}-12-31`;
    const { data } = await backendApi.get('/calendar/events', { params: { startDate, endDate } });
    const events = data as CalendarEvent[];
    const byType: Record<string, number> = {};
    events.forEach(event => { byType[event.event_type] = (byType[event.event_type] || 0) + 1; });
    return { total: events.length, byType };
}
