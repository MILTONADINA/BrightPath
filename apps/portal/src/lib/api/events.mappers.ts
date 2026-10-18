/**
 * Request body mappers for the calendar/events API.
 *
 * The portal's snake_case CreateEventInput would be rejected wholesale by the
 * backend's global forbidNonWhitelisted ValidationPipe (unknown keys 400) and
 * is missing the required camelCase startDate/endDate the
 * CreateCalendarEventDto (backend/src/calendar/dto/calendar.dto.ts) demands.
 * These helpers map the portal input onto the exact DTO contract, emitting ONLY
 * whitelisted keys and preserving portal-only context under metadata.
 */

import type { CreateEventInput, Event } from './events';

export type CalendarEventDtoType =
  | 'academic'
  | 'holiday'
  | 'exam'
  | 'event'
  | 'meeting'
  | 'term_start'
  | 'term_end'
  | 'sports'
  | 'cultural'
  | 'custom'
  | 'assembly';

export interface CreateCalendarEventBody {
  title: string;
  description?: string;
  startDate: string;
  endDate: string;
  type?: CalendarEventDtoType;
  allDay?: boolean;
  location?: string;
  metadata?: Record<string, unknown>;
}

export interface CalendarEventResponse {
  id: string;
  tenantId?: string;
  title: string;
  description?: string;
  startDate: string;
  endDate: string;
  type: string;
  allDay?: boolean;
  location?: string;
  recurrence?: unknown;
  metadata?: Record<string, unknown>;
}

/** Decode CalendarEventsService.rowToEvent into the portal event view. */
export function fromCalendarEventResponse(row: CalendarEventResponse): Event {
  const metadata = row.metadata ?? {};
  const eventType: Event['event_type'] =
    row.type === 'event' || row.type === 'custom'
      ? 'other'
      : row.type === 'assembly'
        ? 'meeting'
        : row.type === 'term_start' || row.type === 'term_end'
          ? 'academic'
          : row.type as Event['event_type'];
  return {
    id: row.id,
    ...(row.tenantId ? { tenant_id: row.tenantId } : {}),
    ...(typeof metadata.organization_id === 'string'
      ? { organization_id: metadata.organization_id }
      : {}),
    title: row.title,
    description: row.description ?? null,
    event_type: eventType,
    start_date: row.startDate.slice(0, 10),
    end_date: row.endDate.slice(0, 10),
    location: row.location ?? null,
    is_recurring: row.recurrence != null,
  };
}

/**
 * Map the portal event_type onto the backend allowlist. Types the DTO does not
 * recognize (parent_teacher, other) fall through to the generic 'event'.
 */
export function toDtoEventType(
  eventType: Event['event_type']
): CalendarEventDtoType {
  switch (eventType) {
    case 'academic':
    case 'sports':
    case 'cultural':
    case 'holiday':
    case 'exam':
    case 'meeting':
      return eventType;
    case 'parent_teacher':
      return 'meeting';
    default:
      return 'event';
  }
}

/**
 * Map a portal CreateEventInput onto the backend CreateCalendarEventDto. Only
 * whitelisted DTO keys are emitted; portal-only fields (start/end time,
 * audience, RSVP, recurrence, organization) are preserved under metadata so the
 * server keeps the context without tripping the ValidationPipe whitelist.
 */
export function toCreateEventBody(
  input: CreateEventInput
): CreateCalendarEventBody {
  const {
    title,
    description,
    event_type,
    start_date,
    end_date,
    location,
    organization_id,
    start_time,
    end_time,
    is_recurring,
    recurrence_pattern,
    target_audience,
    target_grade_id,
    target_class_id,
    requires_rsvp,
    max_attendees,
    is_published,
  } = input;

  const metadata: Record<string, unknown> = {};
  if (organization_id !== undefined) metadata.organization_id = organization_id;
  if (start_time !== undefined) metadata.start_time = start_time;
  if (end_time !== undefined) metadata.end_time = end_time;
  if (is_recurring !== undefined) metadata.is_recurring = is_recurring;
  if (recurrence_pattern !== undefined)
    metadata.recurrence_pattern = recurrence_pattern;
  if (target_audience !== undefined) metadata.target_audience = target_audience;
  if (target_grade_id !== undefined) metadata.target_grade_id = target_grade_id;
  if (target_class_id !== undefined) metadata.target_class_id = target_class_id;
  if (requires_rsvp !== undefined) metadata.requires_rsvp = requires_rsvp;
  if (max_attendees !== undefined) metadata.max_attendees = max_attendees;
  if (is_published !== undefined) metadata.is_published = is_published;

  const body: CreateCalendarEventBody = {
    title,
    startDate: start_date,
    endDate: end_date,
    type: toDtoEventType(event_type),
  };
  if (description !== undefined) body.description = description;
  if (location !== undefined) body.location = location;
  if (Object.keys(metadata).length > 0) body.metadata = metadata;
  return body;
}
