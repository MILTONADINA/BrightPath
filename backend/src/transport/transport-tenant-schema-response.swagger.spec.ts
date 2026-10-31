import { TransportAssignmentsController } from './transport-assignments.controller';
import { TransportCreationController } from './transport-creation.controller';
import { TransportDriversController } from './transport-drivers.controller';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportStudentAssignmentsController } from './transport-student-assignments.controller';
import { TransportTripsController } from './transport-trips.controller';
import { TransportVehicleRecordsController } from './transport-vehicle-records.controller';
import { TransportController } from './transport.controller';

const API_RESPONSE = 'swagger/apiResponse';
const PATH = 'path';
const TENANT = 'Tenant context required';
const OUTAGE = 'TRANSPORT.OUTAGE.MANUAL_PROCEDURE';

type Controller = { name: string; prototype: object };
type Responses = Record<string, { description?: string }>;

const handlers = (controller: Controller): string[] =>
  Object.getOwnPropertyNames(controller.prototype).filter(
    (name) =>
      name !== 'constructor' &&
      Reflect.hasMetadata(
        PATH,
        (controller.prototype as Record<string, object>)[name],
      ),
  );

const classResponse = (controller: Controller, status: string) =>
  (Reflect.getMetadata(API_RESPONSE, controller) as Responses | undefined)?.[
    status
  ]?.description;

const methodResponse = (controller: Controller, name: string, status: string) =>
  (
    Reflect.getMetadata(
      API_RESPONSE,
      (controller.prototype as Record<string, object>)[name],
    ) as Responses | undefined
  )?.[status]?.description;

/** What a handler documents: its own entry wins over the class-level one. */
const documented = (controller: Controller, name: string, status: string) =>
  methodResponse(controller, name, status) ?? classResponse(controller, status);

describe('requireTenantId handlers document the missing-tenant 403', () => {
  const controllers: Controller[] = [
    TransportCreationController,
    TransportDriversController,
    TransportRouteStopsController,
    TransportRoutesController,
    TransportStudentAssignmentsController,
    TransportVehicleRecordsController,
    TransportController,
  ];

  it.each(controllers.map((c) => [c.name, c] as const))(
    '%s: every handler',
    (_name, controller) => {
      const names = handlers(controller);
      expect(names.length).toBeGreaterThan(0);
      for (const name of names) {
        expect([name, documented(controller, name, '403')]).toEqual([
          name,
          expect.stringContaining(TENANT),
        ]);
      }
    },
  );

  it.each([['assignDriverToVehicle'], ['endDriverAssignment']])(
    'assignments controller %s',
    (name) => {
      expect(documented(TransportAssignmentsController, name, '403')).toContain(
        TENANT,
      );
    },
  );
});

describe('handlers behind requireAppliedSchema document the 503', () => {
  const cases: Array<[string, Controller, string]> = [
    ['PATCH trips/:id', TransportTripsController, 'update'],
    ['GET trips/:id/manifest', TransportTripsController, 'manifest'],
    ['POST routes/:id/publish', TransportRouteStopsController, 'publishRoute'],
    [
      'GET routes/:id/versions',
      TransportRouteStopsController,
      'listRouteVersions',
    ],
    ['GET routes/:id', TransportRoutesController, 'findRoute'],
    ['PATCH routes/:id', TransportRoutesController, 'updateRoute'],
    ['DELETE routes/:id', TransportRoutesController, 'deleteRoute'],
    ['POST vehicles', TransportCreationController, 'createVehicle'],
    ['PATCH vehicles/:id', TransportController, 'updateVehicle'],
    ['GET vehicles/:id/records', TransportVehicleRecordsController, 'records'],
    ['GET incidents', TransportAssignmentsController, 'listIncidents'],
  ];

  it.each(cases)('%s', (_route, controller, name) => {
    expect(methodResponse(controller, name, '503')).toContain(OUTAGE);
  });
});

describe('trips document runtime client errors', () => {
  it.each(handlers(TransportTripsController))(
    '%s documents validation, authorization and scoped not-found errors',
    (name) => {
      for (const status of ['400', '403', '404']) {
        expect(documented(TransportTripsController, name, status)).toEqual(
          expect.any(String),
        );
      }
    },
  );
  it('documents the complete-manifest size refusal', () => {
    expect(documented(TransportTripsController, 'manifest', '413')).toContain(
      'complete trip manifest',
    );
  });
});

describe('handlers that look a resource up document 400, 403 and 404', () => {
  const cases: Array<[string, Controller, string]> = [
    ['POST incidents', TransportAssignmentsController, 'recordIncident'],
    [
      'POST incidents/:id/escalations',
      TransportAssignmentsController,
      'escalateIncident',
    ],
    [
      'POST assignments',
      TransportStudentAssignmentsController,
      'assignStudent',
    ],
    [
      'POST trip-assignments/:id/end',
      TransportStudentAssignmentsController,
      'endTripAssignment',
    ],
    ['POST routes/:id/publish', TransportRouteStopsController, 'publishRoute'],
    [
      'GET routes/:id/versions',
      TransportRouteStopsController,
      'listRouteVersions',
    ],
    ['GET vehicles/:id/records', TransportVehicleRecordsController, 'records'],
  ];

  it.each(cases)('%s', (_route, controller, name) => {
    for (const status of ['400', '403', '404']) {
      expect([status, documented(controller, name, status)]).toEqual([
        status,
        expect.any(String),
      ]);
    }
  });
});
