import {
  ForbiddenException,
  RequestMethod,
  Type,
  UnauthorizedException,
} from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { BoardingAllocationsController } from './boarding-allocations.controller';
import { BoardingCateringController } from './boarding-catering.controller';
import { BoardingExeatMessController } from './boarding-exeat-mess.controller';
import { BoardingHostelsController } from './boarding-hostels.controller';
import { BoardingMessController } from './boarding-mess.controller';
import { BoardingRoomsController } from './boarding-rooms.controller';
import { BoardingWardenController } from './boarding-warden.controller';
import { BoardingController } from './boarding.controller';

/**
 * Every routed handler of the boarding controllers must refuse a request that
 * carries no tenant (403) or, where it records an actor, no actor (401) before
 * any service is reached. Handlers are enumerated from Nest route metadata and
 * the request is placed ONLY in the slot the @Req() decorator occupies.
 */
const CONTROLLERS: Type<object>[] = [
  BoardingAllocationsController,
  BoardingCateringController,
  BoardingExeatMessController,
  BoardingHostelsController,
  BoardingMessController,
  BoardingRoomsController,
  BoardingWardenController,
  BoardingController,
];

// Every dependency is a tripwire: reaching a service fails the assertion.
const tripwire = (): object =>
  new Proxy(
    {},
    {
      get: (_target, prop) =>
        typeof prop === 'symbol' || prop === 'then'
          ? undefined
          : () => {
              throw new Error(`service reached: ${String(prop)}`);
            },
    },
  );

type Handler = (...args: unknown[]) => unknown;
interface Case {
  label: string;
  call: (req: object) => unknown;
  needsActor: boolean;
}

// Source markers of handlers that record an actor (inline or via audit helper).
const ACTOR_MARKERS: string[] = ['requireActorId'];

// Whole-object @Body()/@Query() get {} so handlers can read a field; named
// params and everything else stay undefined, never a stand-in identity.
const filler = (type: number, data?: string): unknown =>
  data === undefined &&
  (type === RouteParamtypes.BODY || type === RouteParamtypes.QUERY)
    ? {}
    : undefined;

function casesFor(controller: Type<object>): Case[] {
  const deps: unknown[] = (
    (Reflect.getMetadata('design:paramtypes', controller) as unknown[]) ?? []
  ).map(() => tripwire());
  const instance = new controller(...deps);
  const cases: Case[] = [];
  for (const name of Object.getOwnPropertyNames(controller.prototype)) {
    const fn: Handler = Reflect.get(controller.prototype, name);
    if (name === 'constructor' || typeof fn !== 'function') continue;
    const method = Reflect.getMetadata(METHOD_METADATA, fn);
    if (method === undefined) continue;
    const path = Reflect.getMetadata(PATH_METADATA, fn);
    const args = (Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, name) ??
      {}) as Record<string, { index: number; data?: string }>;
    const reqKey = Object.keys(args).find((k) =>
      k.startsWith(`${RouteParamtypes.REQUEST}:`),
    );
    if (reqKey === undefined) continue;
    const slot = args[reqKey].index;
    const fillers = Object.entries(args).map(([key, meta]) => ({
      index: meta.index,
      value: filler(Number(key.split(':')[0]), meta.data),
    }));
    cases.push({
      label: `${controller.name}.${name} [${RequestMethod[method as RequestMethod]} ${String(path)}]`,
      call: (req) => {
        const argv: unknown[] = [];
        for (const f of fillers) argv[f.index] = f.value;
        argv[slot] = req;
        return fn.apply(instance, argv);
      },
      needsActor: ACTOR_MARKERS.some((marker) =>
        fn.toString().includes(marker),
      ),
    });
  }
  return cases;
}

const ALL = CONTROLLERS.flatMap(casesFor);
const SCOPE = { tenantWide: true, organizationIds: [] };
const NO_TENANT = {
  user: { sub: 'actor-1' },
  organizationScope: SCOPE,
  headers: {},
  query: {},
};
const NO_ACTOR = {
  user: { tenant_id: 'tenant-1' },
  organizationScope: SCOPE,
  headers: {},
  query: {},
};

describe('boarding request identity (fail closed)', () => {
  it('enumerates the routed handlers', () => {
    expect(ALL.length).toBeGreaterThan(0);
  });

  it.each(ALL.map((c) => [c.label, c] as const))(
    '%s refuses a request without a tenant with 403',
    async (_label, c) => {
      await expect((async () => c.call(NO_TENANT))()).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    },
  );

  it.each(ALL.filter((c) => c.needsActor).map((c) => [c.label, c] as const))(
    '%s refuses a request without an actor with 401',
    async (_label, c) => {
      await expect((async () => c.call(NO_ACTOR))()).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    },
  );
});
