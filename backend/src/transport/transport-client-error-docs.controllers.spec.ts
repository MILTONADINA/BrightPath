import 'reflect-metadata';
import { TransportController } from './transport.controller';
import { TransportDriversController } from './transport-drivers.controller';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportAssignmentsController } from './transport-assignments.controller';
import { TransportStudentAssignmentsController } from './transport-student-assignments.controller';
import { TransportCreationController } from './transport-creation.controller';
import { TransportFuelController } from './transport-fuel.controller';

const API_RESPONSE = 'swagger/apiResponse';

type Handler = [object, string, string[]];

function documented(proto: object, name: string): string[] {
  const fn = (proto as Record<string, unknown>)[name];
  const meta = Reflect.getMetadata(API_RESPONSE, fn as object) as
    Record<string, unknown> | undefined;
  return Object.keys(meta ?? {});
}

// Every handler here reads one resource by id (404) and/or validates an id or
// body (400); the base documented neither.
const BY_ID: Handler[] = [
  [TransportController.prototype, 'findVehicle', ['400', '404']],
  [TransportController.prototype, 'updateVehicle', ['400', '404']],
  [TransportController.prototype, 'deleteVehicle', ['400', '404', '409']],
  [TransportDriversController.prototype, 'findDriver', ['400', '404']],
  [TransportDriversController.prototype, 'updateDriver', ['400', '404']],
  [TransportDriversController.prototype, 'deleteDriver', ['400', '404', '409']],
  [TransportRoutesController.prototype, 'findRoute', ['400', '404']],
  [TransportRoutesController.prototype, 'updateRoute', ['400', '404']],
  [TransportRoutesController.prototype, 'deleteRoute', ['400', '404', '409']],
  [TransportRouteStopsController.prototype, 'addRouteStop', ['400', '404']],
  [TransportRouteStopsController.prototype, 'updateRouteStop', ['400', '404']],
  [TransportRouteStopsController.prototype, 'deleteRouteStop', ['400', '404']],
  [TransportRouteStopsController.prototype, 'reorderStops', ['400', '404']],
  [
    TransportAssignmentsController.prototype,
    'assignDriverToVehicle',
    ['400', '403', '404'],
  ],
  [
    TransportAssignmentsController.prototype,
    'endDriverAssignment',
    ['400', '403', '404'],
  ],
  [
    TransportStudentAssignmentsController.prototype,
    'removeStudentAssignment',
    ['400', '404'],
  ],
  [TransportFuelController.prototype, 'create', ['400', '403', '404']],
  // No tenant lookup any more (tenant comes from the request): list has no 404.
  [TransportFuelController.prototype, 'list', ['400', '403']],
];

const BODY_ONLY: Handler[] = [
  [TransportDriversController.prototype, 'createDriver', ['400', '404']],
  [TransportDriversController.prototype, 'findAllDrivers', ['400']],
  [TransportController.prototype, 'findAllVehicles', ['400']],
  [TransportCreationController.prototype, 'createVehicle', ['400', '404']],
  [TransportCreationController.prototype, 'createRoute', ['400', '404']],
  [TransportStudentAssignmentsController.prototype, 'findAssignments', ['400']],
];

// Query-DTO list reads.
const LIST_QUERY: Handler[] = [
  [TransportRoutesController.prototype, 'findAllRoutes', ['400']],
  [
    TransportAssignmentsController.prototype,
    'listIncidents',
    ['400', '403', '503'],
  ],
];

describe('transport controllers document the client errors their handlers throw', () => {
  it.each(
    [...BY_ID, ...BODY_ONLY, ...LIST_QUERY].map(
      ([proto, name, statuses]) =>
        [proto.constructor.name, name, statuses, proto] as const,
    ),
  )('%s.%s documents %j', (_controller, name, statuses, proto) => {
    const codes = documented(proto, name);
    expect(Array.from(statuses).length).toBeGreaterThan(0);
    for (const status of statuses) expect(codes).toContain(status);
  });

  it.each([...BY_ID, ...BODY_ONLY, ...LIST_QUERY])(
    'keeps a 2xx response alongside the errors on %#',
    (proto, name) => {
      expect(documented(proto, name).some((c) => c.startsWith('2'))).toBe(true);
    },
  );

  it('documents the 404 on the route-by-id read (the case the review named)', () => {
    expect(documented(TransportController.prototype, 'findVehicle')).toContain(
      '404',
    );
  });
});
