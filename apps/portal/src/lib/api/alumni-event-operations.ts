/**
 * BPB-ALUMNI-EVENT-MODEL (feature 46) staff operations client.
 *
 * Mirrors backend/src/alumni/dto/alumni-event-model.dto.ts and the response
 * views of alumni-reservation-transition.helper.ts, alumni-checkin.helper.ts
 * and alumni-event-projection.helper.ts exactly. Every effectful call carries
 * the `Idempotency-Key` header AND the body `intent_id` with the SAME value;
 * the caller owns that value and reuses it on a retry so a lost response
 * replays the original receipt instead of creating a second effect.
 *
 * Reads are keyset pages (limit <= 100, default 25). Nothing here calls
 * Supabase: backendApi is the `@brightpath/shared/api` authenticated client.
 */
import { isAxiosError } from 'axios';
import { backendApi } from './backendApi';

export const ALUMNI_EVENT_PAGE_DEFAULT = 25;
export const ALUMNI_EVENT_PAGE_MAX = 100;

export type AlumniReservationState =
  | 'requested' | 'capacity_held' | 'registered' | 'waitlisted'
  | 'cancelled' | 'expired' | 'corrected';

/** Guest rows carry `reserved` where the reservation itself is `registered`. */
export type AlumniGuestState = AlumniReservationState | 'reserved';

export interface AlumniEventSummary {
  event_id: string;
  organization_id: string | null;
  state: string | null;
  current_version: number | null;
  published_version: number | null;
  version: Record<string, unknown> | null;
}

export interface AlumniReservationReceipt {
  reservation_id: string;
  receipt_id: string;
  intent_id: string;
  state: AlumniReservationState;
  event_id: string;
  event_version: number;
  received_at_utc: string;
  received_local: string;
  timezone_calendar_version: string;
  source: string;
  guest_ids: string[];
}

export interface AlumniReservationGuest {
  id: string;
  display_name: string;
  state: AlumniGuestState;
}

export interface AlumniReservationListItem extends AlumniReservationReceipt {
  alumni_id: string;
  guests: AlumniReservationGuest[];
}

export interface AlumniKeysetPage<T> {
  items: T[];
  next_cursor: string | null;
}

export interface AlumniReservationTransition {
  transition_id: string;
  receipt_id: string;
  reservation_id: string;
  guest_id: string | null;
  from_state: AlumniGuestState | null;
  to_state: AlumniGuestState;
  kind: string;
  event_version: number;
  occurred_at: string;
  occurred_local: string;
  intent_id: string;
}

export interface AlumniCheckIn {
  check_in_id: string;
  event_id: string;
  event_version: number;
  reservation_id: string;
  guest_id: string | null;
  kind: 'EVIDENCE' | 'CORRECTION';
  corrects_id: string | null;
  actor_id: string | null;
  device_ref: string | null;
  occurred_at: string;
  occurred_local: string;
}

export type AlumniAttendanceDecisionValue = 'ATTENDED' | 'NO_SHOW';

/** The stored decision row (only the fields the portal reads are typed). */
export interface AlumniAttendanceDecision {
  id: string;
  event_id: string;
  event_version: number;
  reservation_id: string;
  guest_id: string | null;
  decision: AlumniAttendanceDecisionValue;
  reason: string;
  evidence_check_in_id: string | null;
  version: number;
  decided_at: string;
}

export interface AlumniAccommodationProjection {
  id: string;
  reservation_id: string;
  operational_adjustment: string;
}

export type AlumniFeeClearance = 'CLEARED' | 'NOT_CLEARED' | 'UNKNOWN' | 'NOT_APPLICABLE';

export interface AlumniOperationsViewItem {
  reservation_id: string;
  state: AlumniReservationState;
  event_version: number;
  guest_count: number;
  accommodations: AlumniAccommodationProjection[];
  /** Absent when the caller lacks the finance read capability. */
  fee_clearance?: AlumniFeeClearance;
}

export interface AlumniOperationsView extends AlumniKeysetPage<AlumniOperationsViewItem> {
  capacity: number | null;
  consumed_units: number;
  over_capacity: boolean;
}

export interface AlumniAccommodationBasis {
  reservation_id: string;
  items: Array<{ id: string; basis: string; created_at: string }>;
}

export interface AlumniPageQuery {
  limit?: number;
  cursor?: string | null;
}

// ---- request bodies (exact DTO mirrors; intent_id is added by postWithIntent) ----

export interface AlumniEventGuestInput {
  display_name: string;
  adult_attested: boolean;
  consent_ref: string;
  safeguarding_ref?: string;
}

export interface AlumniReservationRequestInput {
  alumni_id: string;
  guests?: AlumniEventGuestInput[];
}

export interface AlumniCheckInInput {
  event_version: number;
  reservation_id: string;
  guest_id?: string;
  device_ref?: string;
}

export interface AlumniCheckInCorrectionInput {
  reason: string;
}

export interface AlumniAttendanceDecisionInput {
  reservation_id: string;
  guest_id?: string;
  decision: AlumniAttendanceDecisionValue;
  reason: string;
  evidence_check_in_id?: string;
  expected_version: number;
}

export interface AlumniAccommodationInput {
  operational_adjustment: string;
  protected_basis?: string;
}

function pageParams(query: AlumniPageQuery = {}): Record<string, string | number> {
  const limit = Math.min(Math.max(query.limit ?? ALUMNI_EVENT_PAGE_DEFAULT, 1), ALUMNI_EVENT_PAGE_MAX);
  return query.cursor ? { limit, cursor: query.cursor } : { limit };
}

/** Drop undefined/empty optionals so `forbidNonWhitelisted` DTOs see only real fields. */
function compact<T extends object>(body: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(body).filter(([, value]) => value !== undefined && value !== ''),
  ) as Partial<T>;
}

async function postWithIntent<T>(path: string, body: object, intentId: string): Promise<T> {
  const { data } = await backendApi.post<T>(
    path,
    { ...compact(body), intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return data;
}

async function getJson<T>(path: string, query?: AlumniPageQuery): Promise<T> {
  const { data } = await backendApi.get<T>(path, query ? { params: pageParams(query) } : undefined);
  return data;
}

const seg = (value: string) => encodeURIComponent(value);

export const fetchAlumniEventSummary = (eventId: string) =>
  getJson<AlumniEventSummary>(`/alumni/events/${seg(eventId)}`);

/** US-46.4 / US-46.6: request a place; each guest is an individual record. */
export const requestAlumniReservation = (
  eventId: string, input: AlumniReservationRequestInput, intentId: string,
) => postWithIntent<AlumniReservationReceipt>(`/alumni/events/${seg(eventId)}/reservations`, input, intentId);

/** US-46.4: cancellation appends a transition; history is retained. */
export const cancelAlumniReservation = (reservationId: string, intentId: string) =>
  postWithIntent<AlumniReservationTransition>(`/alumni/reservations/${seg(reservationId)}/cancel`, {}, intentId);

/** US-46.6: cancel exactly one guest; releases one capacity unit. */
export const cancelAlumniGuest = (reservationId: string, guestId: string, intentId: string) =>
  postWithIntent<AlumniReservationTransition>(
    `/alumni/reservations/${seg(reservationId)}/guests/${seg(guestId)}/cancel`, {}, intentId,
  );

export const listAlumniEventReservations = (eventId: string, query: AlumniPageQuery = {}) =>
  getJson<AlumniKeysetPage<AlumniReservationListItem>>(`/alumni/events/${seg(eventId)}/reservations`, query);

export const listAlumniReservationTransitions = (reservationId: string) =>
  getJson<{ items: AlumniReservationTransition[] }>(`/alumni/reservations/${seg(reservationId)}/transitions`);

/** US-46.5: check-in evidence for the exact published event version. */
export const recordAlumniCheckIn = (eventId: string, input: AlumniCheckInInput, intentId: string) =>
  postWithIntent<AlumniCheckIn>(`/alumni/events/${seg(eventId)}/check-ins`, input, intentId);

/** US-46.5: append a correction; the original evidence is retained. */
export const correctAlumniCheckIn = (checkInId: string, input: AlumniCheckInCorrectionInput, intentId: string) =>
  postWithIntent<AlumniCheckIn>(`/alumni/check-ins/${seg(checkInId)}/corrections`, input, intentId);

/** US-46.5: a reasoned, versioned (CAS) attendance decision; never from a registration. */
export const decideAlumniAttendance = (eventId: string, input: AlumniAttendanceDecisionInput, intentId: string) =>
  postWithIntent<AlumniAttendanceDecision>(`/alumni/events/${seg(eventId)}/attendance-decisions`, input, intentId);

/** US-46.7: minimum operator projection (counts, fee clearance, operational text). */
export const fetchAlumniOperationsView = (eventId: string, query: AlumniPageQuery = {}) =>
  getJson<AlumniOperationsView>(`/alumni/events/${seg(eventId)}/operations-view`, query);

export const recordAlumniAccommodation = (reservationId: string, input: AlumniAccommodationInput, intentId: string) =>
  postWithIntent<AlumniAccommodationProjection>(`/alumni/reservations/${seg(reservationId)}/accommodation`, input, intentId);

/**
 * Restricted partition read. The backend answers 404 both when nothing exists
 * and when the caller lacks the restricted capability; both render as absent.
 */
export async function fetchAlumniAccommodationBasis(reservationId: string): Promise<AlumniAccommodationBasis | null> {
  try {
    return await getJson<AlumniAccommodationBasis>(`/alumni/reservations/${seg(reservationId)}/accommodation-basis`);
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}
