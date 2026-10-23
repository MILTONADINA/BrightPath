import { ForbiddenException } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import type { PrismaService } from '../prisma/prisma.service';
import { TransportAssignmentsController } from './transport-assignments.controller';
import { TransportFuelController } from './transport-fuel.controller';
import { TransportOfficerStatsController } from './transport-officer-stats.controller';
import { TransportTripsController } from './transport-trips.controller';
import { TransportCreationController } from './transport-creation.controller';
import { TransportDriversController } from './transport-drivers.controller';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportStudentAssignmentsController } from './transport-student-assignments.controller';
import { TransportController } from './transport.controller';

/**
 * A caller without a tenant must be refused (403) before any service or
 * database work: a missing tenant is never coerced to '' (Prisma runs as
 * service_role, so '' would silently become an unscoped-looking predicate).
 */
const service = {};
const prisma = {};
const incidents = {};

type Handler = (...args: unknown[]) => unknown;
type ParamMetadata = Record<string, { index: number }>;

const UUID = '00000000-0000-4000-8000-000000000001';

/**
 * The argument list of a handler, read from Nest's own parameter metadata: the
 * request goes ONLY in the slot decorated with @Req(); every other slot gets
 * a valid value of its kind. A handler that reads the tenant from any other
 * slot therefore sees no tenant (or a body/param, never the request).
 */
function argsFor(
  controller: object,
  method: string,
  req: Record<string, unknown>,
): unknown[] {
  const metadata: ParamMetadata =
    Reflect.getMetadata(ROUTE_ARGS_METADATA, controller.constructor, method) ??
    {};
  const slots = Object.entries(metadata).map(([key, { index }]) => ({
    index,
    type: Number(key.split(':')[0]),
  }));
  const args: unknown[] = Array.from({ length: slots.length }, () => undefined);
  for (const { index, type } of slots) {
    if (type === RouteParamtypes.REQUEST) args[index] = req;
    else if (type === RouteParamtypes.PARAM) args[index] = UUID;
    else args[index] = {};
  }
  return args;
}

const cases: Array<[string, Record<string, unknown> & object, string[]]> = [
  [
    'TransportAssignmentsController',
    new TransportAssignmentsController(
      service as never,
      incidents as never,
    ) as never,
    [
      'assignDriverToVehicle',
      'endDriverAssignment',
      'recordIncident',
      'listIncidents',
      'escalateIncident',
    ],
  ],
  [
    'TransportTripsController',
    new TransportTripsController(service as never) as never,
    [
      'list',
      'today',
      'create',
      'update',
      'board',
      'alight',
      'manifest',
      'resolveHandover',
    ],
  ],
  [
    'TransportFuelController',
    new TransportFuelController(service as never) as never,
    ['list', 'create'],
  ],
  [
    'TransportOfficerStatsController',
    new TransportOfficerStatsController(service as never) as never,
    ['officerStats'],
  ],
  [
    'TransportCreationController',
    new TransportCreationController(
      service as never,
      prisma as PrismaService,
    ) as never,
    ['createVehicle', 'createRoute'],
  ],
  [
    'TransportDriversController',
    new TransportDriversController(service as never) as never,
    [
      'createDriver',
      'findAllDrivers',
      'findDriver',
      'updateDriver',
      'deleteDriver',
    ],
  ],
  [
    'TransportRouteStopsController',
    new TransportRouteStopsController(service as never) as never,
    ['addRouteStop', 'updateRouteStop', 'deleteRouteStop', 'reorderStops'],
  ],
  [
    'TransportRoutesController',
    new TransportRoutesController(
      service as never,
      prisma as PrismaService,
    ) as never,
    ['findAllRoutes', 'findRoute', 'updateRoute', 'deleteRoute'],
  ],
  [
    'TransportStudentAssignmentsController',
    new TransportStudentAssignmentsController(service as never) as never,
    ['removeStudentAssignment', 'getStats'],
  ],
  [
    'TransportController',
    new TransportController(service as never, prisma as PrismaService) as never,
    ['findAllVehicles', 'findVehicle', 'updateVehicle', 'deleteVehicle'],
  ],
];

describe('transport controllers: a missing tenant is a 403', () => {
  const noTenant = [
    { user: { sub: 'user-1' }, authorizedRoles: [] },
    { user: { sub: 'user-1', tenant_id: '' }, authorizedRoles: [] },
    { user: { sub: 'user-1', tenant_id: null }, authorizedRoles: [] },
  ];

  for (const [name, controller, methods] of cases) {
    for (const method of methods) {
      it(`${name}.${method} refuses a caller with no tenant`, async () => {
        const handler = controller[method] as Handler;
        for (const req of noTenant) {
          const args = argsFor(controller, method, req);
          expect(args).toContain(req);
          expect(args.filter((arg) => arg === req)).toHaveLength(1);
          await expect(
            (async () => handler.apply(controller, args))(),
          ).rejects.toBeInstanceOf(ForbiddenException);
        }
      });
    }
  }
});
