import 'reflect-metadata';
import {
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  type Type,
} from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { BillingBankTransfersController } from './billing-bank-transfers.controller';
import { BillingOwnerController } from './billing-owner.controller';
import { BillingPaymentMethodsController } from './billing-payment-methods.controller';
import { BillingSubjectEnrollmentController } from './billing-subject-enrollment.controller';
import { BillingUpgradeRequestsController } from './billing-upgrade-requests.controller';

/**
 * A request that carries no tenant or no actor must be refused at the
 * controller boundary (403 / 401) and must never reach a service as ''.
 * Every collaborator is a stub that throws ServiceCalled when touched.
 */
class ServiceCalled extends Error {}

function failingStub(): unknown {
  const fail = (): never => {
    throw new ServiceCalled('service must not be called');
  };
  const stub = (): unknown =>
    new Proxy(fail, {
      get: (_target, key) =>
        key === 'then' || typeof key === 'symbol' ? undefined : stub(),
      apply: fail,
    });
  return stub();
}

type Handler = (...args: unknown[]) => unknown;

/** Handlers that read neither tenant nor actor from the request. */
const NOT_IDENTITY_BEARING: ReadonlySet<string> = new Set([]);

/** Valid values for slots a handler validates before it reads identity. */
const SLOT_VALUES: Record<string, Record<number, unknown>> = {
  'BillingBankTransfersController.review': { 1: 'r1', 2: 'verify' },
};

/** Handlers whose existing guard answers 404 when the actor is absent. */
const ACTOR_NOT_FOUND: ReadonlySet<string> = new Set([]);

function requestSlot(ctor: Type<unknown>, name: string): number {
  const meta: Record<string, { index: number }> =
    Reflect.getMetadata(ROUTE_ARGS_METADATA, ctor, name) ?? {};
  const key = Object.keys(meta).find((k) =>
    k.startsWith(`${RouteParamtypes.REQUEST}:`),
  );
  return key === undefined ? -1 : meta[key].index;
}

function routeHandlers(ctor: Type<unknown>): string[] {
  return Object.getOwnPropertyNames(ctor.prototype).filter((name) => {
    const fn: unknown = ctor.prototype[name];
    return (
      typeof fn === 'function' &&
      Reflect.getMetadata(METHOD_METADATA, fn) !== undefined &&
      Reflect.getMetadata(PATH_METADATA, fn) !== undefined &&
      requestSlot(ctor, name) >= 0 &&
      !NOT_IDENTITY_BEARING.has(`${ctor.name}.${name}`)
    );
  });
}

function build(ctor: Type<unknown>): Record<string, Handler> {
  const deps: unknown[] = (
    Reflect.getMetadata('design:paramtypes', ctor) ?? []
  ).map(() => failingStub());
  return new ctor(...deps) as Record<string, Handler>;
}

/** Calls the handler with the request ONLY in the slot @Req() occupies. */
async function outcome(
  ctor: Type<unknown>,
  name: string,
  user: Record<string, string>,
): Promise<unknown> {
  const slot = requestSlot(ctor, name);
  const arity: unknown[] =
    Reflect.getMetadata('design:paramtypes', ctor.prototype, name) ?? [];
  const args: unknown[] = Array.from({ length: arity.length }, () => ({}));
  Object.assign(args, SLOT_VALUES[`${ctor.name}.${name}`]);
  args[slot] = {
    user,
    headers: {},
    organizationScope: { tenantWide: true, organizationIds: [] },
  };
  try {
    await (async () => build(ctor)[name](...args))();
    return undefined;
  } catch (err) {
    return err;
  }
}

const CONTROLLERS: Array<[string, Type<unknown>]> = [
  ['BillingBankTransfersController', BillingBankTransfersController],
  ['BillingOwnerController', BillingOwnerController],
  ['BillingPaymentMethodsController', BillingPaymentMethodsController],
  ['BillingSubjectEnrollmentController', BillingSubjectEnrollmentController],
  ['BillingUpgradeRequestsController', BillingUpgradeRequestsController],
];

describe.each(CONTROLLERS)('billing request identity: %s', (_label, ctor) => {
  const handlers = routeHandlers(ctor);

  it('enumerates route handlers that take the request', () => {
    expect(handlers.length).toBeGreaterThan(0);
  });

  it.each(handlers)(
    '%s refuses a request with neither tenant nor actor',
    async (name) => {
      const err = await outcome(ctor, name, {});
      expect(err).not.toBeInstanceOf(ServiceCalled);
      const actorError = ACTOR_NOT_FOUND.has(`${ctor.name}.${name}`)
        ? NotFoundException
        : UnauthorizedException;
      expect([ForbiddenException, actorError]).toContainEqual(
        (err as object | undefined)?.constructor,
      );
    },
  );

  it.each(handlers)(
    '%s answers 403 without a tenant or 401 without an actor, never forwarding an empty id',
    async (name) => {
      const noTenant = await outcome(ctor, name, { sub: 'actor-1' });
      if (!(noTenant instanceof ServiceCalled)) {
        expect(noTenant).toBeInstanceOf(ForbiddenException);
        return;
      }
      const noActor = await outcome(ctor, name, { tenant_id: 'tenant-1' });
      expect(noActor).toBeInstanceOf(UnauthorizedException);
    },
  );
});
