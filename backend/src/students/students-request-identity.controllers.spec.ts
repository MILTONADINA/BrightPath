import { StudentsBulkImportController } from './students-bulk-import.controller';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { StudentsByProfileController } from './students-by-profile.controller';
import { StudentsCreateWithProfileController } from './students-create-with-profile.controller';
import { StudentsImportRowController } from './students-import-row.controller';
import { StudentsProfileController } from './students-profile.controller';
import { StudentsRecordsController } from './students-records.controller';
import { StudentsProvisionedAccountController } from './students-provisioned-account.controller';

type ControllerClass = new (...args: never[]) => object;
interface IdentityCase {
  controller: ControllerClass;
  tenant: string[];
  actor: string[];
}

const CASES: IdentityCase[] = [
  {
    controller: StudentsByProfileController,
    tenant: [
      'getByProfile',
      'getByProfileWithEnrollments',
      'getStudentIdByProfile',
    ],
    actor: [
      'getByProfile',
      'getByProfileWithEnrollments',
      'getStudentIdByProfile',
    ],
  },
  {
    controller: StudentsCreateWithProfileController,
    tenant: [],
    actor: ['create'],
  },
  {
    controller: StudentsImportRowController,
    tenant: [],
    actor: ['create'],
  },
  {
    controller: StudentsProfileController,
    tenant: ['getCounselingSessions', 'getCoursesCount'],
    actor: ['createCounselingSession'],
  },
  {
    controller: StudentsRecordsController,
    tenant: ['getCertificates', 'getAchievements'],
    actor: [],
  },
  {
    controller: StudentsBulkImportController,
    tenant: ['bulkImportStudents'],
    actor: ['bulkImportStudents'],
  },
  {
    controller: StudentsProvisionedAccountController,
    tenant: [],
    actor: ['create'],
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
const actorRows = CASES.flatMap((c) =>
  c.actor.map((name) => [c.controller.name, name, c] as const),
);

describe('students request identity (fail closed)', () => {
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

  it.each(actorRows)(
    '%s.%s refuses a request without an actor (401) and never reaches a service',
    async (_label, name, c) => {
      await expect(
        invoke(c.controller, name, { tenant_id: 't-1' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    },
  );
});
