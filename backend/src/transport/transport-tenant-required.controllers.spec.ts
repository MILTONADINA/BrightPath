import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { TransportAssignmentsController } from './transport-assignments.controller';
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

const cases: Array<[string, Record<string, unknown>, string[]]> = [
  [
    'TransportAssignmentsController',
    new TransportAssignmentsController(
      service as never,
      incidents as never,
    ) as never,
    ['assignDriverToVehicle', 'endDriverAssignment'],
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
          // Every argument position receives the request, so the tenant check
          // is reached whichever position the handler reads it from.
          await expect(
            (async () => handler.call(controller, req, req, req, req))(),
          ).rejects.toBeInstanceOf(ForbiddenException);
        }
      });
    }
  }
});
