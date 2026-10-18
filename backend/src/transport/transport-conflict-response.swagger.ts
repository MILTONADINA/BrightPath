import { applyDecorators } from '@nestjs/common';
import { ApiConflictResponse, ApiOkResponse } from '@nestjs/swagger';
import { TRANSPORT_REFUSALS } from '../common/graph-transport-policy-helper';
import { REFUSAL_MESSAGES } from './transport-core.helper';

/** The refusals that answer 409 (the 403/404 ones are not conflicts). */
export type TransportConflictRefusal =
  | 'capacity_exceeded'
  | 'wrong_trip'
  | 'stale_authority'
  | 'vehicle_records_incomplete'
  | 'not_boarded'
  | 'handover_uncertain_open'
  | 'handover_not_open'
  | 'route_not_published'
  | 'custody_open';

/** Conflicts that carry no refusal code (a bare 409 or a typed non-refusal). */
export const TRANSPORT_CONFLICTS = {
  intent:
    'TRANSPORT.INTENT.CONFLICT: this request id was already used for a different request',
  concurrentWrite:
    'a concurrent change won the race and bounded retries ran out; nothing was written, retry the request',
  tripChanged: 'the trip changed during this update; reload and retry',
  tripRoutePinned:
    'TRANSPORT.TRIP.ROUTE_VERSION_PINNED: the trip was scheduled on a published route version, so its route cannot change',
  vehicleNotSchedulable: 'the vehicle status is not schedulable',
  vehicleHasHistory:
    'fuel logs or trips still reference the vehicle; retire it instead',
  routeHasAssignments:
    'student transport assignments still reference the route; reassign or remove them first',
  stopHasAssignments:
    'student transport assignments still use the stop as their boarding point',
  driverHasHistory:
    'trips or vehicle assignments still reference the driver; mark them inactive instead',
} as const;

export type TransportConflictReason =
  keyof typeof TRANSPORT_CONFLICTS | TransportConflictRefusal;

function describeConflict(reason: TransportConflictReason): string {
  if (reason in TRANSPORT_CONFLICTS) {
    return TRANSPORT_CONFLICTS[reason as keyof typeof TRANSPORT_CONFLICTS];
  }
  const refusal = reason as TransportConflictRefusal;
  return `${TRANSPORT_REFUSALS[refusal].code}: ${REFUSAL_MESSAGES[refusal]}`;
}

/** 409 with one line per distinct reason (a status carries one response entry). */
export function TransportConflictResponse(
  ...reasons: TransportConflictReason[]
): MethodDecorator {
  return ApiConflictResponse({
    description: reasons.map(describeConflict).join('; '),
  });
}

/** 200 with a description, plus the 409 a delete refuses with while history still references the row. */
export function TransportDeleteResponse(
  description: string,
  blocker: TransportConflictReason,
): MethodDecorator {
  return applyDecorators(
    ApiOkResponse({ description }),
    TransportConflictResponse(blocker),
  );
}
