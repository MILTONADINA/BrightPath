import { METHOD_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ASSIGNMENT_MANAGER_ROLES } from './assignment-route-roles';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AssignmentListQueryDto } from './dto/assignment-list-query.dto';
import { AssignmentListResponseDto } from './dto/assignment-list-response.dto';
import { UploadedFileDto } from './dto/uploaded-file.dto';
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
    '%s is role-restricted and declares 403',
    (_label, handler) => {
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual(
        expect.any(Array),
      );
      expect(declared(handler)).toContain('403');
    },
  );

  it.each(
    routes
      .filter(({ label }) => /Reminders/.test(label))
      .map((r) => [r.label, r.handler] as const),
  )('%s declares 400', (_label, handler) => {
    expect(declared(handler)).toContain('400');
  });

  it.each([
    'AssignmentFileUploadsController.uploadAssignmentFile',
    'AssignmentFileUploadsController.uploadSubmissionFile',
  ])('%s declares a typed 201 and 404', (label) => {
    const route = routes.find((r) => r.label === label);
    expect(route).toBeDefined();
    const meta = Reflect.getMetadata(
      API_RESPONSE_KEY,
      (route as (typeof routes)[number]).handler,
    ) as Record<string, { type?: unknown }>;
    expect(meta['201'].type).toBe(UploadedFileDto);
    expect(Object.keys(meta)).toContain('404');
  });

  it.each([
    'AssignmentFileUploadsController.uploadAssignmentFile',
    'AssignmentFileUploadsController.uploadSubmissionFile',
  ])('%s declares the 500 for storage/database failure', (label) => {
    const route = routes.find((r) => r.label === label);
    expect(route).toBeDefined();
    expect(declared((route as (typeof routes)[number]).handler)).toContain(
      '500',
    );
  });

  it('GET /assignments publishes a typed 200 envelope with the page meta', () => {
    const route = routes.find(
      (r) => r.label === 'AssignmentsController.findAll',
    );
    expect(route).toBeDefined();
    const meta = Reflect.getMetadata(
      API_RESPONSE_KEY,
      (route as (typeof routes)[number]).handler,
    ) as Record<string, { type?: unknown }>;
    expect(meta['200'].type).toBe(AssignmentListResponseDto);
  });

  it('GET /assignments bounds the `after` cursor length', () => {
    const dto = plainToInstance(AssignmentListQueryDto, {
      after: 'x'.repeat(513),
    });
    expect(validateSync(dto).map(({ property }) => property)).toContain(
      'after',
    );
  });

  it.each([
    'AssignmentFileUploadsController.uploadAssignmentFile',
    'AssignmentFileUploadsController.uploadSubmissionFile',
  ])('%s declares the 413 multer enforces', (label) => {
    const route = routes.find((r) => r.label === label);
    expect(route).toBeDefined();
    expect(declared((route as (typeof routes)[number]).handler)).toContain(
      '413',
    );
  });

  it.each([
    'AssignmentSubmissionsController.submit',
    'AssignmentSubmissionsController.saveDraft',
    'AssignmentSubmissionsController.grade',
    'AssignmentSubmissionsController.returnSubmission',
    'AssignmentsAdminController.remove',
    'AssignmentRemindersController.createReminders',
  ])('%s declares the 409 its helper throws', (label) => {
    const route = routes.find((r) => r.label === label);
    expect(route).toBeDefined();
    expect(declared((route as (typeof routes)[number]).handler)).toContain(
      '409',
    );
  });
});

const STAFF4 = [
  UserRole.ADMIN,
  UserRole.TEACHER,
  UserRole.HOD,
  UserRole.PRINCIPAL,
];
const STAFF3 = [UserRole.TEACHER, UserRole.HOD, UserRole.ADMIN];
const SUBMITTER = [UserRole.STUDENT, UserRole.TEACHER, UserRole.ADMIN];
const READ_SUBMISSION = [
  UserRole.TEACHER,
  UserRole.HOD,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.STUDENT,
];
const MANAGER = [...ASSIGNMENT_MANAGER_ROLES];

/**
 * INV-VERIFY-003: the exact @Roles of every assignments route is pinned, so a
 * widened, narrowed or dropped @Roles fails here instead of being invisible.
 */
const EXPECTED_ROLES: Record<string, string[]> = {
  'AssignmentFilesController.removeAssignmentFile': STAFF4,
  'AssignmentFilesController.removeSubmissionFile': [
    ...STAFF4,
    UserRole.STUDENT,
  ],
  'AssignmentFilesController.removeReminder': STAFF4,
  'AssignmentFileUploadsController.uploadAssignmentFile': STAFF4,
  'AssignmentFileUploadsController.uploadSubmissionFile': [
    ...STAFF4,
    UserRole.STUDENT,
  ],
  'AssignmentRemindersController.listReminders': STAFF3,
  'AssignmentRemindersController.createReminders': STAFF3,
  'AssignmentRemindersController.updateReminder': STAFF3,
  'AssignmentSubmissionsController.submit': SUBMITTER,
  'AssignmentSubmissionsController.saveDraft': SUBMITTER,
  'AssignmentSubmissionsController.listForAssignment': MANAGER,
  'AssignmentSubmissionsController.grade': MANAGER,
  'AssignmentSubmissionsController.returnSubmission': MANAGER,
  'AssignmentSubmissionsController.getStudentSubmission': [UserRole.STUDENT],
  'AssignmentSubmissionsReadController.listForStudent': READ_SUBMISSION,
  'AssignmentSubmissionsReadController.getOne': READ_SUBMISSION,
  'AssignmentsController.findAll': [...STAFF4, UserRole.STUDENT],
  'AssignmentsController.findForChild': [UserRole.PARENT],
  'AssignmentsController.findOne': [...STAFF4, UserRole.STUDENT],
  'AssignmentsAdminController.create': MANAGER,
  'AssignmentsAdminController.update': MANAGER,
  'AssignmentsAdminController.publish': MANAGER,
  'AssignmentsAdminController.close': MANAGER,
  'AssignmentsAdminController.remove': MANAGER,
};

describe('assignments @Roles metadata (INV-VERIFY-003, INV-SEC-003)', () => {
  it('pins every discovered route and nothing else', () => {
    expect(routes.map((r) => r.label).sort()).toEqual(
      Object.keys(EXPECTED_ROLES).sort(),
    );
  });

  it.each(routes.map((r) => [r.label, r.handler] as const))(
    '%s carries exactly its pinned roles',
    (label, handler) => {
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual(
        EXPECTED_ROLES[label],
      );
    },
  );
});
