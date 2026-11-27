import { METHOD_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { TransportController } from './transport.controller';
import { TransportCreationController } from './transport-creation.controller';
import { TransportVehicleRecordsController } from './transport-vehicle-records.controller';
import { TransportDriversController } from './transport-drivers.controller';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportAssignmentsController } from './transport-assignments.controller';
import { TransportStudentAssignmentsController } from './transport-student-assignments.controller';
import { TransportOfficerStatsController } from './transport-officer-stats.controller';
import { TransportTripsController } from './transport-trips.controller';
import { TransportFuelController } from './transport-fuel.controller';

const API_RESPONSE = 'swagger/apiResponse';
const HTTP_CODE = '__httpCode__';

const CONTROLLERS = [
  TransportController,
  TransportCreationController,
  TransportVehicleRecordsController,
  TransportDriversController,
  TransportRoutesController,
  TransportRouteStopsController,
  TransportAssignmentsController,
  TransportStudentAssignmentsController,
  TransportOfficerStatsController,
  TransportTripsController,
  TransportFuelController,
];

/** Nest answers 201 to a POST unless @HttpCode says otherwise. */
const actualStatus = (handler: object, method: RequestMethod): number => {
  const explicit = Reflect.getMetadata(HTTP_CODE, handler) as
    number | undefined;
  if (explicit !== undefined) return explicit;
  return method === RequestMethod.POST ? 201 : 200;
};

const handlers = CONTROLLERS.flatMap((controller) =>
  Object.getOwnPropertyNames(controller.prototype).flatMap((name) => {
    const handler = (controller.prototype as Record<string, unknown>)[name];
    if (typeof handler !== 'function') return [];
    const method = Reflect.getMetadata(METHOD_METADATA, handler) as
      RequestMethod | undefined;
    if (method === undefined) return [];
    return [{ label: `${controller.name}.${name}`, handler, method }];
  }),
);

describe('transport handlers answer the success status they document', () => {
  it('finds the handlers', () => {
    expect(handlers.length).toBeGreaterThan(40);
  });

  it.each(handlers.map((h) => [h.label, h] as const))('%s', (_label, h) => {
    const documented = Reflect.getMetadata(API_RESPONSE, h.handler) as
      Record<string, unknown> | undefined;
    const success = Object.keys(documented ?? {}).filter((s) =>
      s.startsWith('2'),
    );
    expect(success).toEqual([String(actualStatus(h.handler, h.method))]);
  });
});
