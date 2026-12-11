import { ForbiddenException } from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { EnrollmentsBulkController } from './enrollments-bulk.controller';
import { EnrollmentsBatchWithdrawController } from './enrollments-batch-withdraw.controller';
import { EnrollmentsClassQueriesController } from './enrollments-class-queries.controller';
import { EnrollmentsMutationsController } from './enrollments-mutations.controller';
import { EnrollmentCreateController } from './enrollment-create.controller';
import { EnrolmentExitController } from './enrolment-exit.controller';
import { EnrollmentsController } from './enrollments.controller';
import { StudentEnrollmentsCompatController } from './student-enrollments-compat.controller';

type ControllerClass = new (...args: never[]) => object;
interface IdentityCase {
  controller: ControllerClass;
  tenant: string[];
  actor: string[];
}

const CASES: IdentityCase[] = [
  {
    controller: EnrollmentsBulkController,
    tenant: ['bulkEnroll', 'bulkEnrollStudents', 'promote', 'batchPromote'],
    actor: [],
  },
  {
    // Feature 14: batch withdraw is disabled for every caller (see below).
    controller: EnrollmentsBatchWithdrawController,
    tenant: [],
    actor: [],
  },
  {
    // Feature 14: withdraw moved here (same path/operation id) + exit read.
    controller: EnrolmentExitController,
    tenant: ['withdraw', 'read'],
    actor: [],
  },
  {
    controller: EnrollmentsClassQueriesController,
    tenant: [
      'findByClass',
      'findByClassDetailed',
      'getClassStats',
      'getActiveCount',
      'findOne',
    ],
    actor: [],
  },
  {
    controller: EnrollmentsMutationsController,
    tenant: ['update', 'transfer', 'complete', 'delete'],
    actor: [],
  },
  {
    controller: EnrollmentCreateController,
    tenant: ['create'],
    actor: [],
  },
  {
    controller: EnrollmentsController,
    tenant: [
      'findAll',
      'getStats',
      'checkExisting',
      'findByStudent',
      'findByStudentDetailed',
    ],
    actor: [],
  },
  {
    controller: StudentEnrollmentsCompatController,
    tenant: ['list'],
    actor: [],
  },
];

/**
 * A dependency that fails the test the moment any business method on it is
 * called. `log` (audit trail) is tolerated: some handlers write an audit row
 * before resolving the actor and that is not a business effect.
 */
const unreachableDependency = (): object =>
  new Proxy(
    {},
    {
      get: (_target, property) => {
        if (property === 'then') return undefined;
        if (property === 'log') return () => undefined;
        return () => {
          throw new Error(`service reached: ${String(property)}`);
        };
      },
    },
  );

const routedHandlers = (controller: ControllerClass): string[] =>
  Object.getOwnPropertyNames(controller.prototype).filter((name) => {
    const handler: unknown = Reflect.getOwnPropertyDescriptor(
      controller.prototype,
      name,
    )?.value;
    return (
      typeof handler === 'function' &&
      Reflect.hasMetadata(PATH_METADATA, handler) &&
      Reflect.hasMetadata(METHOD_METADATA, handler)
    );
  });

/** Places the request only in the slot @Req()/@Request()/@CurrentUser() fills. */
const buildArgs = (
  controller: ControllerClass,
  name: string,
  request: { user: Record<string, unknown> },
): unknown[] => {
  const meta: Record<string, unknown> =
    Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, name) ?? {};
  const slots = Object.keys(meta).map((key) => ({
    index: Number(key.split(':')[1]),
    isRequest: key.startsWith('0:'),
    isUser: key.includes('__customRouteArgs__'),
  }));
  const args: unknown[] = Array.from(
    { length: Math.max(-1, ...slots.map((s) => s.index)) + 1 },
    () => ({}),
  );
  for (const slot of slots) {
    if (slot.isRequest) args[slot.index] = request;
    if (slot.isUser) args[slot.index] = request.user;
  }
  return args;
};

const invoke = (
  controller: ControllerClass,
  name: string,
  user: Record<string, unknown>,
): Promise<unknown> => {
  const instance = Reflect.construct(
    controller,
    Array.from({ length: 12 }, unreachableDependency),
  );
  const request = {
    user,
    userRoles: ['admin'],
    authorizedRoles: ['admin'],
    authorizedRoleRows: [{ role: 'admin', organization_id: 'org-1' }],
    organizationScope: { tenantWide: true, organizationIds: [] },
    headers: {},
  };
  return (async () =>
    instance[name](...buildArgs(controller, name, request)))();
};

const tenantRows = CASES.flatMap((c) =>
  c.tenant.map((name) => [c.controller.name, name, c] as const),
);

describe('enrollments request identity (fail closed)', () => {
  it.each(CASES.map((c) => [c.controller.name, c] as const))(
    '%s lists only routed handlers',
    (_label, c) => {
      const routed = routedHandlers(c.controller);
      for (const name of [...c.tenant, ...c.actor]) {
        expect(routed).toContain(name);
      }
    },
  );

  it.each(tenantRows)(
    '%s.%s refuses a request without a tenant (403) and never reaches a service',
    async (_label, name, c) => {
      await expect(
        invoke(c.controller, name, { sub: 'u-1', userId: 'u-1' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    },
  );

  it.each([
    ['without a tenant', { sub: 'u-1', userId: 'u-1' }],
    ['with a tenant', { sub: 'u-1', userId: 'u-1', tenantId: 't-1' }],
  ])(
    'EnrollmentsBatchWithdrawController.batchWithdraw is disabled %s (404) and never reaches a service',
    async (_label, user) => {
      expect(routedHandlers(EnrollmentsBatchWithdrawController)).toContain(
        'batchWithdraw',
      );
      await expect(
        invoke(EnrollmentsBatchWithdrawController, 'batchWithdraw', user),
      ).rejects.toMatchObject({
        status: 404,
        code: 'RELEASE.OPERATION.DISABLED',
      });
    },
  );
});
