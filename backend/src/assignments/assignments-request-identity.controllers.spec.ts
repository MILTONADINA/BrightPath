import 'reflect-metadata';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { AssignmentFileUploadsController } from './assignment-file-uploads.controller';
import { AssignmentFilesController } from './assignment-files.controller';
import { AssignmentRemindersController } from './assignment-reminders.controller';
import { AssignmentSubmissionsReadController } from './assignment-submissions-read.controller';
import { AssignmentSubmissionsController } from './assignment-submissions.controller';
import { AssignmentsAdminController } from './assignments-admin.controller';
import { AssignmentsController } from './assignments.controller';

/**
 * Fail-closed request identity for the assignments controllers: a request without a
 * tenant must be refused with 403, and one without an actor with 401, before
 * any service (Prisma runs as service_role and bypasses RLS) is touched.
 */
type Ctor = new (...deps: unknown[]) => object;
type Case = [ctrl: Ctor, handler: string];

/** Every property access yields another stub; any call fails the test. */
function strictStub(): unknown {
  const fail = (): never => {
    throw new Error('service must not be called without request identity');
  };
  return new Proxy(fail, { get: () => strictStub(), apply: fail });
}

function build(ctrl: Ctor): object {
  const deps = (Reflect.getMetadata('design:paramtypes', ctrl) ??
    []) as unknown[];
  return new ctrl(...deps.map(() => strictStub()));
}

/** Arguments with `request` ONLY in the @Req()/@Request() slot. */
function argsWith(ctrl: Ctor, handler: string, request: object): unknown[] {
  const meta = Reflect.getMetadata(ROUTE_ARGS_METADATA, ctrl, handler) as
    Record<string, { index: number }> | undefined;
  const key = Object.keys(meta ?? {}).find((k) =>
    k.startsWith(`${RouteParamtypes.REQUEST}:`),
  );
  if (!meta || !key) throw new Error(`${handler} has no @Req() slot`);
  const size = Math.max(...Object.values(meta).map((m) => m.index)) + 1;
  const args: unknown[] = Array.from({ length: size }, () => undefined);
  for (const [k, { index }] of Object.entries(meta)) {
    if (k.startsWith(`${RouteParamtypes.BODY}:`)) args[index] = {};
  }
  args[meta[key].index] = request;
  return args;
}

function invoke(ctrl: Ctor, handler: string, request: object) {
  const fn = (ctrl.prototype as Record<string, unknown>)[handler] as (
    ...a: unknown[]
  ) => unknown;
  return Promise.resolve().then(() =>
    Reflect.apply(fn, build(ctrl), argsWith(ctrl, handler, request)),
  );
}

const label = ([ctrl, handler]: Case) => `${ctrl.name}.${handler}`;

/** Handlers that read the tenant: refuse with 403 when absent. */
const TENANT_CASES: Case[] = [
  [AssignmentSubmissionsController, 'submit'],
  [AssignmentSubmissionsController, 'saveDraft'],
  [AssignmentSubmissionsController, 'listForAssignment'],
  [AssignmentSubmissionsController, 'grade'],
  [AssignmentSubmissionsController, 'returnSubmission'],
  [AssignmentSubmissionsController, 'getStudentSubmission'],
  [AssignmentsAdminController, 'create'],
  [AssignmentsAdminController, 'update'],
  [AssignmentsAdminController, 'publish'],
  [AssignmentsAdminController, 'close'],
  [AssignmentsAdminController, 'remove'],
  [AssignmentsController, 'findAll'],
  [AssignmentsController, 'findForChild'],
  [AssignmentsController, 'findOne'],
];

/** Handlers that read the actor: refuse with 401 when absent. */
const ACTOR_CASES: Case[] = [
  [AssignmentFileUploadsController, 'uploadAssignmentFile'],
  [AssignmentFileUploadsController, 'uploadSubmissionFile'],
  [AssignmentFilesController, 'removeAssignmentFile'],
  [AssignmentFilesController, 'removeSubmissionFile'],
  [AssignmentFilesController, 'removeReminder'],
  [AssignmentRemindersController, 'listReminders'],
  [AssignmentRemindersController, 'createReminders'],
  [AssignmentRemindersController, 'updateReminder'],
  [AssignmentSubmissionsReadController, 'listForStudent'],
  [AssignmentSubmissionsReadController, 'getOne'],
  [AssignmentsAdminController, 'create'],
];

describe('assignments request identity (controllers)', () => {
  it.each([...TENANT_CASES, ...ACTOR_CASES])(
    '%s is a routed handler',
    (...c) => {
      const fn = (c[0].prototype as Record<string, unknown>)[c[1]] as object;
      expect(Reflect.getMetadata(PATH_METADATA, fn)).toBeDefined();
      expect(Reflect.getMetadata(METHOD_METADATA, fn)).toBeDefined();
    },
  );

  it.each(TENANT_CASES.map((c) => [label(c), ...c] as const))(
    '%s refuses a request without a tenant with 403',
    async (_name, ctrl, handler) => {
      await expect(
        invoke(ctrl, handler, {
          organizationScope: { tenantWide: true },
          user: { sub: 'actor-1' },
        }),
      ).rejects.toMatchObject({
        status: 403,
        message: 'Tenant context required',
      });
    },
  );

  it.each(ACTOR_CASES.map((c) => [label(c), ...c] as const))(
    '%s refuses a request without an actor with 401',
    async (_name, ctrl, handler) => {
      await expect(
        invoke(ctrl, handler, {
          organizationScope: { tenantWide: true },
          user: { tenant_id: 'tenant-1' },
        }),
      ).rejects.toMatchObject({
        status: 401,
        message: 'Authenticated actor required',
      });
    },
  );
});
