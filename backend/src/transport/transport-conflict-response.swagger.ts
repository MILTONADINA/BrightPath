import { TransportErrorResponseDto } from './dto/transport-error-response.dto';
import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';
import {
  TRANSPORT_OUTAGE,
  TRANSPORT_REFUSALS,
} from '../common/graph-transport-policy-helper';
import { TransportDeleteResultDto } from './dto/transport-delete-response.dto';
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

/** The refusals that answer 403 (a typed reason, never a bare Forbidden). */
export type TransportForbiddenRefusal =
  'consent_required' | 'handover_unverified' | 'actor_not_authorized';

/** Conflicts that carry no refusal code (a bare 409 or a typed non-refusal). */
export const TRANSPORT_CONFLICTS = {
  intent:
    'TRANSPORT.INTENT.CONFLICT: this request id was already used for a different request',
  vehicleIntent:
    'intent_id was already used for another request (a vehicle write replays only the identical request)',
  concurrentWrite:
    'a concurrent change won the race and bounded retries ran out; nothing was written, retry the request',
  releaseRecipient:
    'TRANSPORT.INTENT.CONFLICT: a new request id asked to release a learner already released to a different recipient; the recorded handover is unchanged',
  tripChanged: 'the trip changed during this update; reload and retry',
  tripRoutePinned:
    'TRANSPORT.TRIP.ROUTE_VERSION_PINNED: the trip was scheduled on a published route version, so its route cannot change',
  vehicleDuplicate:
    'a vehicle with this registration already exists in the tenant, or the request repeats an evidence kind for one vehicle (CONFLICT: A record with these details already exists.)',
  referenceChanged:
    'a row this write references (school, staff member, vehicle or driver) was removed or changed while it ran (the global foreign-key conflict, CONFLICT: A record with these details already exists.); reload and retry',
  vehicleNotSchedulable: 'the vehicle status is not schedulable',
  vehicleHasHistory:
    'fuel logs, trips, safety evidence or vehicle write records still reference the vehicle; retire it instead',
  routeHasAssignments:
    'student transport assignments still reference the route; reassign or remove them first',
  routeHasVersions:
    'the route has published versions, which are immutable history; trips and riders may reference them, so it cannot be deleted',
  stopOrderTaken:
    'stop_order is already used by another stop on this route (unique per route)',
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
    type: TransportErrorResponseDto,
    description: reasons.map(describeConflict).join('; '),
  });
}

/** 200 with the `{ count }` delete result, plus the 409 a delete refuses with while history still references the row. */
export function TransportDeleteResponse(
  description: string,
  ...blockers: TransportConflictReason[]
): MethodDecorator {
  return applyDecorators(
    ApiOkResponse({ description, type: TransportDeleteResultDto }),
    TransportConflictResponse(...blockers),
  );
}

/** The 403 `requireTenantId` throws when the caller's token carries no tenant. */
export const TRANSPORT_TENANT_REQUIRED =
  'Tenant context required: the caller carries no tenant, so nothing was read or written';

/** 403 with one line per typed refusal code the handler can answer. */
export function TransportForbiddenResponse(
  ...reasons: Array<TransportForbiddenRefusal | 'tenant_required'>
): MethodDecorator {
  return ApiForbiddenResponse({
    type: TransportErrorResponseDto,
    description: reasons
      .map((r) =>
        r === 'tenant_required'
          ? TRANSPORT_TENANT_REQUIRED
          : `${TRANSPORT_REFUSALS[r].code}: ${REFUSAL_MESSAGES[r]}`,
      )
      .join('; '),
  });
}

/** 503 for a write the server could not confirm, or whose migration is not applied; nothing is recorded. */
export function TransportUnavailableResponse(): MethodDecorator {
  return ApiServiceUnavailableResponse({
    type: TransportErrorResponseDto,
    description: `${TRANSPORT_OUTAGE.code}: the write could not be confirmed, so nothing was recorded; follow the manual procedure and retry. Also answered while the transport database migration is not applied`,
  });
}

/** 400 when a route-path assignment finds the route full (the trip path answers 409). */
export function TransportRouteFullResponse(): MethodDecorator {
  return ApiBadRequestResponse({
    type: TransportErrorResponseDto,
    description:
      'Transport route is at full capacity (route path; the trip path answers 409 TRANSPORT.CAPACITY.EXCEEDED), or the request failed validation',
  });
}
