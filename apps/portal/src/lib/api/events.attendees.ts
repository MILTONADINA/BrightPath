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
interface RawEventAttendee {
  id: string;
  event_id: string;
  user_id: string | null;
  attendee_type: string;
  response_status: string | null;
  attended: boolean;
  created_at: string;
}

/** Shape the Event Attendees page renders for each attendee. */
export interface EventAttendeeView {
  id: string;
  event_id: string;
  user_id: string | null;
  name: string;
  email: string;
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
 * Map a raw `event_attendees` row to the page view shape. The backend row
 * carries no joined profile, so name falls back to the user id / type rather
 * than rendering a blank cell.
 */
function mapAttendee(row: RawEventAttendee): EventAttendeeView {
  return {
    id: row.id,
    event_id: row.event_id,
    user_id: row.user_id,
    name: row.user_id ?? row.attendee_type ?? 'Unknown',
    email: '',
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
  const { data } = await backendApi.get<RawEventAttendee[]>(
    `/calendar/events/${eventId}/attendees`
  );
  return (data ?? []).map(mapAttendee);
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
  const attendees = await fetchEventAttendees(eventId);
  return {
    totalInvited: attendees.length,
    attending: attendees.filter((a) => a.rsvp_status === 'attending').length,
    declined: attendees.filter((a) => a.rsvp_status === 'declined').length,
    checkedIn: attendees.filter((a) => a.attended).length,
  };
}
