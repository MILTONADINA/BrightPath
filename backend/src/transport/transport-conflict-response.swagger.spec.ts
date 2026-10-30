import { TRANSPORT_REFUSALS } from '../common/graph-transport-policy-helper';
import { TransportAssignmentsController } from './transport-assignments.controller';
import { TransportCreationController } from './transport-creation.controller';
import { TransportDriversController } from './transport-drivers.controller';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportStudentAssignmentsController } from './transport-student-assignments.controller';
import { TransportTripsController } from './transport-trips.controller';
import { TransportController } from './transport.controller';

/** The metadata key @nestjs/swagger stores ApiResponse decorators under. */
const API_RESPONSE = 'swagger/apiResponse';

type Responses = Record<string, { description?: string }>;

const responseOf = (
  controller: { prototype: object },
  method: string,
  status: string,
): string | undefined => {
  const handler = (controller.prototype as Record<string, unknown>)[method];
  const responses: Responses | undefined = Reflect.getMetadata(
    API_RESPONSE,
    handler as object,
  );
  return responses?.[status]?.description;
};

const conflictOf = (controller: { prototype: object }, method: string) =>
  responseOf(controller, method, '409');

describe('transport handlers document the 401 an absent actor gets', () => {
  it.each([
    ['assignStudent', TransportStudentAssignmentsController],
    ['endTripAssignment', TransportStudentAssignmentsController],
  ])('%s', (method, controller) => {
    const responses: Responses = Reflect.getMetadata(API_RESPONSE, controller);
    expect(responses['401']?.description).toContain(
      'Authenticated actor required',
    );
    expect(responseOf(controller, method, '403')).not.toContain(
      'Authenticated user required',
    );
  });
});

describe('transport handlers document every 409 they can answer', () => {
  const cases: Array<[string, { prototype: object }, string, string[]]> = [
    [
      'POST assignments',
      TransportStudentAssignmentsController,
      'assignStudent',
      [
        'TRANSPORT.INTENT.CONFLICT',
        'TRANSPORT.CAPACITY.EXCEEDED',
        'TRANSPORT.VEHICLE.RECORDS_INCOMPLETE',
        'TRANSPORT.ROUTE.NOT_PUBLISHED',
        'concurrent',
      ],
    ],
    [
      'POST trip-assignments/:id/end',
      TransportStudentAssignmentsController,
      'endTripAssignment',
      ['TRANSPORT.CUSTODY.OPEN'],
    ],
    [
      'POST vehicles',
      TransportCreationController,
      'createVehicle',
      ['intent_id was already used for another request', 'already exists'],
    ],
    [
      'PATCH vehicles/:id',
      TransportController,
      'updateVehicle',
      ['intent_id was already used for another request', 'already exists'],
    ],
    [
      'POST trips',
      TransportTripsController,
      'create',
      ['TRANSPORT.INTENT.CONFLICT', 'not schedulable'],
    ],
    [
      'PATCH trips/:id',
      TransportTripsController,
      'update',
      ['changed during this update', 'TRANSPORT.TRIP.ROUTE_VERSION_PINNED'],
    ],
    [
      'POST boardings',
      TransportTripsController,
      'board',
      ['TRANSPORT.TRIP.WRONG', 'TRANSPORT.AUTHORITY.STALE'],
    ],
    [
      'POST alightings',
      TransportTripsController,
      'alight',
      [
        'TRANSPORT.CUSTODY.NOT_BOARDED',
        'TRANSPORT.HANDOVER.UNCERTAIN_OPEN',
        'different recipient',
      ],
    ],
    [
      'POST resolutions',
      TransportTripsController,
      'resolveHandover',
      ['TRANSPORT.HANDOVER.NOT_OPEN'],
    ],
    [
      'POST incidents',
      TransportAssignmentsController,
      'recordIncident',
      ['TRANSPORT.INTENT.CONFLICT'],
    ],
    [
      'POST escalations',
      TransportAssignmentsController,
      'escalateIncident',
      ['TRANSPORT.INTENT.CONFLICT'],
    ],
    [
      'POST drivers/:id/assign-vehicle',
      TransportAssignmentsController,
      'assignDriverToVehicle',
      ['concurrent'],
    ],
    [
      'POST routes/:id/publish',
      TransportRouteStopsController,
      'publishRoute',
      ['TRANSPORT.INTENT.CONFLICT', 'concurrent'],
    ],
    [
      'POST routes/:routeId/stops',
      TransportRouteStopsController,
      'addRouteStop',
      ['stop_order'],
    ],
    [
      'PATCH stops/:id',
      TransportRouteStopsController,
      'updateRouteStop',
      ['stop_order'],
    ],
    [
      'DELETE stops/:id',
      TransportRouteStopsController,
      'deleteRouteStop',
      ['boarding point'],
    ],
    ['DELETE routes/:id', TransportRoutesController, 'deleteRoute', ['route']],
    [
      'DELETE vehicles/:id',
      TransportController,
      'deleteVehicle',
      ['fuel logs', 'trips', 'safety evidence', 'vehicle write records'],
    ],
    [
      'DELETE drivers/:id',
      TransportDriversController,
      'deleteDriver',
      ['driver'],
    ],
  ];

  it.each(cases)('%s', (_route, controller, method, parts) => {
    const description = conflictOf(controller, method);
    expect(description).toBeDefined();
    for (const part of parts) expect(description).toContain(part);
  });

  it('only names refusal codes that really answer 409', () => {
    const codes = Object.values(TRANSPORT_REFUSALS)
      .filter((refusal) => refusal.status === 409)
      .map((refusal) => refusal.code);
    for (const code of [
      'TRANSPORT.CAPACITY.EXCEEDED',
      'TRANSPORT.CUSTODY.OPEN',
      'TRANSPORT.TRIP.WRONG',
      'TRANSPORT.AUTHORITY.STALE',
      'TRANSPORT.VEHICLE.RECORDS_INCOMPLETE',
      'TRANSPORT.CUSTODY.NOT_BOARDED',
      'TRANSPORT.HANDOVER.UNCERTAIN_OPEN',
      'TRANSPORT.HANDOVER.NOT_OPEN',
      'TRANSPORT.ROUTE.NOT_PUBLISHED',
    ]) {
      expect(codes).toContain(code);
    }
  });
});

describe('transport handlers document their 403, 503 and route-full 400', () => {
  const T = TransportTripsController;
  const A = TransportAssignmentsController;
  const S = TransportStudentAssignmentsController;
  const cases: Array<
    [string, { prototype: object }, string, string, string[]]
  > = [
    [
      'assign 403',
      S,
      'assignStudent',
      '403',
      ['TRANSPORT.CONSENT.REQUIRED', 'TRANSPORT.ACTOR.NOT_AUTHORIZED'],
    ],
    [
      'assign 503',
      S,
      'assignStudent',
      '503',
      ['TRANSPORT.OUTAGE.MANUAL_PROCEDURE'],
    ],
    ['assign 400', S, 'assignStudent', '400', ['route', 'full capacity']],
    ['end seat 503', S, 'endTripAssignment', '503', ['TRANSPORT.OUTAGE']],
    ['trip create 503', T, 'create', '503', ['TRANSPORT.OUTAGE']],
    ['board 503', T, 'board', '503', ['TRANSPORT.OUTAGE']],
    ['alight 403', T, 'alight', '403', ['TRANSPORT.HANDOVER.UNVERIFIED']],
    ['alight 503', T, 'alight', '503', ['TRANSPORT.OUTAGE']],
    [
      'resolve 403',
      T,
      'resolveHandover',
      '403',
      ['TRANSPORT.ACTOR.NOT_AUTHORIZED', 'TRANSPORT.HANDOVER.UNVERIFIED'],
    ],
    ['resolve 503', T, 'resolveHandover', '503', ['TRANSPORT.OUTAGE']],
    ['incident 503', A, 'recordIncident', '503', ['TRANSPORT.OUTAGE']],
    [
      'escalation 403',
      A,
      'escalateIncident',
      '403',
      ['TRANSPORT.ACTOR.NOT_AUTHORIZED'],
    ],
    ['escalation 503', A, 'escalateIncident', '503', ['TRANSPORT.OUTAGE']],
  ];

  it.each(cases)('%s', (_name, controller, method, status, parts) => {
    const description = responseOf(controller, method, status);
    expect(description).toBeDefined();
    for (const part of parts) expect(description).toContain(part);
  });
});
