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
import { OnboardingInvitationsController } from './onboarding-invitations.controller';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Every handler below derives tenant and/or actor from the verified JWT. A
 * request lacking either must be refused at the boundary (403 / 401) and must
 * never reach a service: Prisma runs as service_role and bypasses RLS.
 */
type Row = readonly [method: string, needsTenant: boolean, needsActor: boolean];
const CONTROLLERS: ReadonlyArray<readonly [Type<object>, readonly Row[]]> = [];

/**
 * Feature 21 O-21-2 (DECIDED) / FR-005: the legacy plaintext-token invitation
 * issue is server-denied for EVERY caller, so it can no longer distinguish a
 * missing identity: it answers the one registered disabled-operation refusal
 * before reading any identity or touching any dependency.
 */
const DISABLED_HANDLERS: ReadonlyArray<readonly [Type<object>, string]> = [
  [OnboardingInvitationsController, 'createInvitation'],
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

describe('onboarding request identity fails closed', () => {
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

describe('onboarding legacy issue is denied for every identity (O-21-2)', () => {
  for (const [cls, method] of DISABLED_HANDLERS) {
    describe(`${cls.name}.${method}`, () => {
      it('is a routed handler', () => {
        const handler = (cls.prototype as Record<string, object>)[method];
        expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBeDefined();
        expect(Reflect.getMetadata(PATH_METADATA, handler)).toBeDefined();
      });

      for (const [label, req] of [
        ['no identity', NO_IDENTITY],
        ['no tenant', NO_TENANT],
        ['no actor', NO_ACTOR],
        [
          'a full identity',
          { user: { sub: 'actor-1', tenant_id: 'tenant-1' } },
        ],
      ] as const) {
        it(`answers RELEASE.OPERATION.DISABLED for ${label} and reaches nothing`, async () => {
          const controller = build(cls) as Record<
            string,
            (...a: unknown[]) => unknown
          >;
          const refusal = await refusalOf(() =>
            controller[method](req, req.user),
          );
          expect(refusal).toBeInstanceOf(DomainException);
          expect((refusal as DomainException).code).toBe(
            ErrorCode.RELEASE_OPERATION_DISABLED,
          );
          expect((refusal as DomainException).getStatus()).toBe(404);
        });
      }
    });
  }
});
