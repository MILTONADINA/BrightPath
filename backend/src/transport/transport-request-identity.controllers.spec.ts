import {
  ForbiddenException,
  Type,
  UnauthorizedException,
} from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { TransportAssignmentsController } from './transport-assignments.controller';
import { TransportCreationController } from './transport-creation.controller';
import { TransportDriversController } from './transport-drivers.controller';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportStudentAssignmentsController } from './transport-student-assignments.controller';
import { TransportController } from './transport.controller';

/**
 * Every handler below derives tenant and/or actor from the verified JWT. A
 * request lacking either must be refused at the boundary (403 / 401) and must
 * never reach a service: Prisma runs as service_role and bypasses RLS.
 */
type Row = readonly [method: string, needsTenant: boolean, needsActor: boolean];
const CONTROLLERS: ReadonlyArray<readonly [Type<object>, readonly Row[]]> = [
  [
    TransportAssignmentsController,
    [
      ['assignDriverToVehicle', true, true],
      ['endDriverAssignment', true, true],
    ],
  ],
  [
    TransportCreationController,
    [
      ['createVehicle', true, true],
      ['createRoute', true, true],
    ],
  ],
  [
    TransportDriversController,
    [
      ['createDriver', true, true],
      ['findAllDrivers', true, true],
      ['findDriver', true, true],
      ['updateDriver', true, true],
      ['deleteDriver', true, true],
    ],
  ],
  [
    TransportRouteStopsController,
    [
      ['addRouteStop', true, true],
      ['updateRouteStop', true, true],
      ['deleteRouteStop', true, true],
      ['reorderStops', true, true],
    ],
  ],
  [
    TransportRoutesController,
    [
      ['findAllRoutes', true, true],
      ['findRoute', true, true],
      ['updateRoute', true, true],
      ['deleteRoute', true, true],
    ],
  ],
  [
    TransportStudentAssignmentsController,
    [
      ['assignStudent', true, true],
      ['removeStudentAssignment', true, true],
      ['findAssignments', true, true],
      ['getStats', true, true],
    ],
  ],
  [
    TransportController,
    [
      ['findAllVehicles', true, true],
      ['findVehicle', true, true],
      ['updateVehicle', true, true],
      ['deleteVehicle', true, true],
    ],
  ],
];

// Any call into a dependency fails the test: nothing may be reached. Reading
// a method is allowed (argument expressions are evaluated after the lookup).
const untouchable = (): object =>
  new Proxy(
    {},
    {
      get: (_target, prop) => () => {
        throw new Error(`dependency called: ${String(prop)}`);
      },
    },
  );

// `cls.length` is the constructor arity (type metadata is not emitted under
// transpile-only ts-jest).
function build(cls: Type<object>) {
  return Reflect.construct(
    cls,
    Array.from({ length: cls.length }, () => untouchable()),
  );
}

// Resolves to whatever the handler threw (sync or async); undefined if it ran.
async function refusalOf(call: () => unknown): Promise<unknown> {
  try {
    await call();
  } catch (error) {
    return error;
  }
  return undefined;
}

// Places the request ONLY in the slot the @Req()/@Request() decorator fills.
// A custom param decorator (e.g. @CurrentUser) receives the request's user.
function argsFor(cls: Type<object>, method: string, req: { user: object }) {
  const meta: Record<string, unknown> =
    Reflect.getMetadata(ROUTE_ARGS_METADATA, cls, method) ?? {};
  const slots = Object.keys(meta).map((key) => {
    const [type, index] = key.split(':');
    return { type, index: Number(index) };
  });
  const args: unknown[] = Array.from(
    { length: Math.max(-1, ...slots.map((s) => s.index)) + 1 },
    () => ({}),
  );
  let injected = false;
  for (const { type, index } of slots) {
    if (type === String(RouteParamtypes.REQUEST)) {
      args[index] = req;
      injected = true;
    } else if (type.includes('__customRouteArgs__')) {
      args[index] = req.user;
      injected = true;
    }
  }
  expect(injected).toBe(true);
  return args;
}

const NO_IDENTITY = { user: {} };
const NO_TENANT = { user: { sub: 'actor-1' } };
const NO_ACTOR = { user: { tenant_id: 'tenant-1' } };

describe('transport request identity fails closed', () => {
  for (const [cls, rows] of CONTROLLERS) {
    describe(cls.name, () => {
      for (const [method, needsTenant, needsActor] of rows) {
        describe(method, () => {
          it('is a routed handler', () => {
            const handler = cls.prototype[method];
            expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBeDefined();
            expect(Reflect.getMetadata(PATH_METADATA, handler)).toBeDefined();
          });

          it('refuses a request with no identity', async () => {
            const controller = build(cls);
            const args = argsFor(cls, method, NO_IDENTITY);
            const refusal = await refusalOf(() => controller[method](...args));
            expect(
              refusal instanceof ForbiddenException ||
                refusal instanceof UnauthorizedException,
            ).toBe(true);
          });

          if (needsTenant) {
            it('answers 403 when the tenant is missing', async () => {
              const controller = build(cls);
              const args = argsFor(cls, method, NO_TENANT);
              const refusal = await refusalOf(() =>
                controller[method](...args),
              );
              expect(refusal).toBeInstanceOf(ForbiddenException);
            });
          }

          if (needsActor) {
            it('answers 401 when the actor is missing', async () => {
              const controller = build(cls);
              const args = argsFor(cls, method, NO_ACTOR);
              const refusal = await refusalOf(() =>
                controller[method](...args),
              );
              expect(refusal).toBeInstanceOf(UnauthorizedException);
            });
          }
        });
      }
    });
  }
});
