import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  correctCheckIn,
  decideAttendance,
  recordCheckIn,
} from './alumni-checkin.helper';
import { alumniEventContext, type AlumniEventDeps } from './alumni-event-model.helper';
import {
  eventOperationsView,
  readAccommodationBasis,
  recordAccommodation,
} from './alumni-event-projection.helper';
import type {
  AlumniEventAccommodationDto,
  AlumniEventAttendanceDecisionDto,
  AlumniEventCheckInCorrectionDto,
  AlumniEventCheckInDto,
  AlumniEventModelPageQueryDto,
} from './dto/alumni-event-model.dto';

/** Bodies of the AlumniEventOperationsController routes, kept out of the capped controller. */

export function recordCheckInRoute(
  deps: AlumniEventDeps,
  id: string,
  body: AlumniEventCheckInDto,
  req: RoleScopedRequest,
) {
    return recordCheckIn(deps, alumniEventContext(req), id, body);
}

export function correctCheckInRoute(
  deps: AlumniEventDeps,
  id: string,
  body: AlumniEventCheckInCorrectionDto,
  req: RoleScopedRequest,
) {
    return correctCheckIn(deps, alumniEventContext(req), id, body);
}

export function decideAttendanceRoute(
  deps: AlumniEventDeps,
  id: string,
  body: AlumniEventAttendanceDecisionDto,
  req: RoleScopedRequest,
) {
    return decideAttendance(deps, alumniEventContext(req), id, body);
}

export function operationsViewRoute(
  deps: AlumniEventDeps,
  id: string,
  query: AlumniEventModelPageQueryDto,
  req: RoleScopedRequest,
) {
    return eventOperationsView(deps, alumniEventContext(req), id, query);
}

export function recordAccommodationRoute(
  deps: AlumniEventDeps,
  id: string,
  body: AlumniEventAccommodationDto,
  req: RoleScopedRequest,
) {
    return recordAccommodation(deps, alumniEventContext(req), id, body);
}

export function readAccommodationBasisRoute(
  deps: AlumniEventDeps,
  id: string,
  req: RoleScopedRequest,
) {
    return readAccommodationBasis(deps, alumniEventContext(req), id);
}
