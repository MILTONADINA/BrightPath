import { METHOD_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY } from '../auth/roles.decorator';
import { AssignmentFilesController } from './assignment-files.controller';
import { AssignmentFileUploadsController } from './assignment-file-uploads.controller';
import { AssignmentRemindersController } from './assignment-reminders.controller';
import { AssignmentSubmissionsController } from './assignment-submissions.controller';
import { AssignmentSubmissionsReadController } from './assignment-submissions-read.controller';
import { AssignmentsAdminController } from './assignments-admin.controller';
import { AssignmentsController } from './assignments.controller';

/** @nestjs/swagger API_RESPONSE_KEY (not exported from the package root). */
const API_RESPONSE_KEY = 'swagger/apiResponse';

type Handler = (...args: never[]) => unknown;

const controllers = [
  AssignmentFilesController,
  AssignmentFileUploadsController,
  AssignmentRemindersController,
  AssignmentSubmissionsController,
  AssignmentSubmissionsReadController,
  AssignmentsAdminController,
  AssignmentsController,
];

const routes = controllers.flatMap((controller) =>
  Object.getOwnPropertyNames(controller.prototype)
    .map((name) => ({
      label: `${controller.name}.${name}`,
      handler: controller.prototype[name] as Handler,
    }))
    .filter(
      ({ handler }) =>
        typeof handler === 'function' &&
        Reflect.hasMetadata(METHOD_METADATA, handler),
    ),
);

const declared = (handler: Handler): string[] =>
  Object.keys(Reflect.getMetadata(API_RESPONSE_KEY, handler) ?? {});

/** Every guarded route throws 401/403 from SupabaseGuard/RolesGuard or the principal check, so OpenAPI must say so. */
describe('assignments OpenAPI error contract', () => {
  it('discovers the routes under test', () => {
    expect(routes.length).toBeGreaterThanOrEqual(24);
  });

  it.each(routes.map((r) => [r.label, r.handler] as const))(
    '%s declares 401',
    (_label, handler) => {
      expect(declared(handler)).toContain('401');
    },
  );

  it.each(routes.map((r) => [r.label, r.handler] as const))(
    '%s declares 403 when role-restricted',
    (_label, handler) => {
      if (Reflect.getMetadata(ROLES_KEY, handler)) {
        expect(declared(handler)).toContain('403');
      }
    },
  );

  it.each(
    routes
      .filter(({ label }) => /Reminders/.test(label))
      .map((r) => [r.label, r.handler] as const),
  )('%s declares 400', (_label, handler) => {
    expect(declared(handler)).toContain('400');
  });
});
