import { TRANSPORT_REFUSALS } from '../common/graph-transport-policy-helper';
import { TransportAssignmentsController } from './transport-assignments.controller';
import { TransportDriversController } from './transport-drivers.controller';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportStudentAssignmentsController } from './transport-student-assignments.controller';
import { TransportTripsController } from './transport-trips.controller';
import { TransportController } from './transport.controller';

/** The metadata key @nestjs/swagger stores ApiResponse decorators under. */
const API_RESPONSE = 'swagger/apiResponse';

type Responses = Record<string, { description?: string }>;

const conflictOf = (
  controller: { prototype: object },
  method: string,
): string | undefined => {
  const handler = (controller.prototype as Record<string, unknown>)[method];
  const responses: Responses | undefined = Reflect.getMetadata(
    API_RESPONSE,
    handler as object,
  );
  return responses?.['409']?.description;
};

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
      ['TRANSPORT.CUSTODY.NOT_BOARDED', 'TRANSPORT.HANDOVER.UNCERTAIN_OPEN'],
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
      'DELETE stops/:id',
      TransportRouteStopsController,
      'deleteRouteStop',
      ['boarding point'],
    ],
    ['DELETE routes/:id', TransportRoutesController, 'deleteRoute', ['route']],
    ['DELETE vehicles/:id', TransportController, 'deleteVehicle', ['vehicle']],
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
