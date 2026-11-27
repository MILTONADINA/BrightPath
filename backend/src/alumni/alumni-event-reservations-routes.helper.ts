import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  alumniEventContext,
  type AlumniEventDeps,
} from './alumni-event-model.helper';
import {
  cancelGuest,
  cancelReservation,
  listEventReservations,
  listReservationTransitions,
  requestReservation,
} from './alumni-reservation-transition.helper';
import type {
  AlumniEventIntentDto,
  AlumniEventModelPageQueryDto,
  AlumniEventReservationCreateDto,
} from './dto/alumni-event-model.dto';

/** Bodies of the AlumniEventReservationsController routes, kept out of the capped controller. */

export function requestReservationRoute(
  deps: AlumniEventDeps,
  id: string,
  body: AlumniEventReservationCreateDto,
  req: RoleScopedRequest,
) {
  return requestReservation(deps, alumniEventContext(req), id, body);
}

export function cancelReservationRoute(
  deps: AlumniEventDeps,
  id: string,
  body: AlumniEventIntentDto,
  req: RoleScopedRequest,
) {
  return cancelReservation(deps, alumniEventContext(req), id, body.intent_id);
}

export function cancelGuestRoute(
  deps: AlumniEventDeps,
  id: string,
  guestId: string,
  body: AlumniEventIntentDto,
  req: RoleScopedRequest,
) {
  return cancelGuest(
    deps,
    alumniEventContext(req),
    id,
    guestId,
    body.intent_id,
  );
}

export function listReservationsRoute(
  deps: AlumniEventDeps,
  id: string,
  query: AlumniEventModelPageQueryDto,
  req: RoleScopedRequest,
) {
  return listEventReservations(deps, alumniEventContext(req), id, query);
}

export function listTransitionsRoute(
  deps: AlumniEventDeps,
  id: string,
  req: RoleScopedRequest,
) {
  return listReservationTransitions(deps, alumniEventContext(req), id);
}
