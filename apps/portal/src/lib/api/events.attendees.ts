/**
 * Event Attendees API helpers
 *
 * Backed by the calendar attendees route — there is NO `/events/:id/attendees`
 * or `/events/:id/statistics` route on the backend. The real attendees route is
 * GET /calendar/events/:eventId/attendees (MiscCalendarAttendeesController,
 * @Controller('calendar/events')). Event statistics are derived client-side from
 * the attendees list because the backend exposes no event-statistics endpoint.
 */

import { backendApi } from './backendApi';

/** Raw `event_attendees` row from GET /calendar/events/:eventId/attendees. */
export interface RawEventAttendee {
  id: string;
  event_id: string;
  user_id: string | null;
  attendee_type: string;
  response_status: string | null;
  attended: boolean;
  created_at: string;
  profile?: { full_name?: string | null; email?: string | null } | null;
}

/** Shape the Event Attendees page renders for each attendee. */
export interface EventAttendeeView {
  id: string;
  event_id: string;
  user_id: string | null;
  name: string | null;
  email: string | null;
  rsvp_status: 'attending' | 'declined' | 'maybe' | 'pending';
  attended: boolean;
  created_at: string;
}

/** Stats the page reads — derived client-side (no backend stats route). */
export interface EventStatistics {
  totalInvited: number;
  attending: number;
  declined: number;
  checkedIn: number;
}

interface EventAttendeePage {
  data: RawEventAttendee[];
  meta: { page: number; limit: number; total: number; hasMore: boolean };
  statistics: EventStatistics;
}

const MAX_EVENT_ATTENDEES = 10_000;

async function fetchEventAttendeePage(
  eventId: string,
  page: number,
  limit: number,
): Promise<EventAttendeePage> {
  const { data } = await backendApi.get<EventAttendeePage>(
    `/calendar/events/${eventId}/attendees`,
    { params: { page, limit } },
  );
  if (!data?.meta || !Array.isArray(data.data) || !data.statistics) {
    throw new Error('Event attendee page contract is unavailable');
  }
  return data;
}

export async function fetchAllRawEventAttendees(eventId: string): Promise<RawEventAttendee[]> {
  const rows: RawEventAttendee[] = [];
  let page = 1;
  while (rows.length < MAX_EVENT_ATTENDEES) {
    const envelope = await fetchEventAttendeePage(eventId, page, 100);
    if (envelope.meta.total > MAX_EVENT_ATTENDEES) {
      throw new Error('Event attendee roster exceeds the safe materialisation limit');
    }
    rows.push(...envelope.data);
    if (!envelope.meta.hasMore) {
      if (rows.length !== envelope.meta.total) throw new Error('Event attendee roster is incomplete');
      return rows;
    }
    if (envelope.data.length === 0) throw new Error('Event attendee pagination did not advance');
    page += 1;
  }
  throw new Error('Event attendee roster exceeds the safe materialisation limit');
}

/** Normalize the backend `response_status` enum to the page vocabulary. */
function normalizeRsvpStatus(
  status: string | null | undefined
): EventAttendeeView['rsvp_status'] {
  if (status === 'going' || status === 'attending') return 'attending';
  if (status === 'not_going' || status === 'declined') return 'declined';
  if (status === 'maybe') return 'maybe';
  return 'pending';
}

/**
 * Map canonical profile identity without presenting a UUID as a person's name.
 */
function mapAttendee(row: RawEventAttendee): EventAttendeeView {
  return {
    id: row.id,
    event_id: row.event_id,
    user_id: row.user_id,
    name: row.profile?.full_name?.trim() || null,
    email: row.profile?.email?.trim() || null,
    rsvp_status: normalizeRsvpStatus(row.response_status),
    attended: row.attended ?? false,
    created_at: row.created_at,
  };
}

/**
 * Fetch event attendees from the real calendar route.
 */
export async function fetchEventAttendees(
  eventId: string
): Promise<EventAttendeeView[]> {
  return (await fetchAllRawEventAttendees(eventId)).map(mapAttendee);
}

/**
 * Derive event statistics from the attendees list.
 *
 * The backend has no event-statistics endpoint, so we compute the counts the
 * page needs (total / attending / declined / checked-in) from the attendee
 * rows instead of hitting a dead `/events/:id/statistics` route.
 */
export async function getEventStatistics(
  eventId: string
): Promise<EventStatistics> {
  return (await fetchEventAttendeePage(eventId, 1, 1)).statistics;
}
